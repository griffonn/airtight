/** The room pictures of design/rooms: loading them, and putting a station together from them. */
import { PICTURE_CELL, pictureOf } from './choose.ts';

const names = (files: Record<string, string>) =>
  new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')), url]));
const COLOUR = names(import.meta.glob<string>('../../../design/rooms/sprites/*.webp', { eager: true, query: '?url', import: 'default' }));
/** Only the triangles, which are still rendered from an angle; the painted rooms are seen from straight above. */
const DEPTH = names(import.meta.glob<string>('../../../design/rooms/sprites/depth/*.png', { eager: true, query: '?url', import: 'default' }));

interface Pixels {
  /** RGBA, one number per pixel. */
  readonly colour: Uint32Array;
  /** How near each pixel is, 0 where empty; 30 per cell. */
  readonly depth: Uint8Array;
}

const loaded = new Map<string, Pixels>();
const loading = new Map<string, Promise<boolean>>();

export const pictureUrl = (key: string): string => COLOUR.get(key) ?? '';
export const isLoaded = (key: string) => loaded.has(key);

async function read(url: string, width: number, height: number): Promise<Uint32Array> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
}

/** The depth of a painted room: it is seen from straight above, so all of it lies as low as its floor. */
function flat(width: number, height: number, originY: number): Uint8Array {
  const depth = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const near = Math.round(30 * ((y + 0.5 - originY) / PICTURE_CELL + 1));
    depth.fill(Math.min(254, Math.max(1, near)), y * width, (y + 1) * width);
  }
  return depth;
}

/** Loads a picture for `compose`; false if that fails, and then it is tried again the next time. */
export function load(key: string): Promise<boolean> {
  let job = loading.get(key);
  if (!job) {
    job = (async () => {
      const { width, height, originY } = pictureOf(key)!;
      const url = DEPTH.get(key);
      const [colour, depth] = await Promise.all([
        read(COLOUR.get(key)!, width, height),
        url ? read(url, width, height).then((d) => Uint8Array.from(d, (v) => v & 255)) : flat(width, height, originY),
      ]);
      loaded.set(key, { colour, depth });
      return true;
    })().catch(() => {
      loading.delete(key);
      return false;
    });
    loading.set(key, job);
  }
  return job;
}

export interface Part {
  readonly key: string;
  /** Of the piece's corner, in cells. */
  readonly x: number;
  readonly y: number;
}

export interface Composed {
  readonly canvas: OffscreenCanvas;
  /** Of the canvas's corner, in cells. */
  readonly x: number;
  readonly y: number;
}

/**
 * One picture of a whole station from loaded parts. Rooms interlock and rendered walls rise over the cells behind them, so the
 * nearest part is found per pixel; the one behind it shows through soft edges.
 */
export function compose(parts: readonly Part[]): Composed | null {
  if (!parts.length) return null;
  const placed = parts.map(({ key, x, y }) => {
    const { width, height, originX, originY } = pictureOf(key)!;
    return { ...loaded.get(key)!, width, height, near: y * 30, left: x * PICTURE_CELL - originX, top: y * PICTURE_CELL - originY };
  });
  const left = Math.min(...placed.map((p) => p.left));
  const top = Math.min(...placed.map((p) => p.top));
  const width = Math.max(...placed.map((p) => p.left + p.width)) - left;
  const height = Math.max(...placed.map((p) => p.top + p.height)) - top;

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  const front = new Uint32Array(image.data.buffer);
  const back = new Uint32Array(width * height);
  const frontDepth = new Int16Array(width * height).fill(-32768);
  const backDepth = new Int16Array(width * height).fill(-32768);
  for (const p of placed) {
    for (let y = 0, from = 0; y < p.height; y++) {
      let to = (p.top - top + y) * width + p.left - left;
      for (let x = 0; x < p.width; x++, from++, to++) {
        const colour = p.colour[from]!;
        if (colour >>> 24 === 0) continue;
        const depth = p.depth[from]! + p.near;
        if (depth > frontDepth[to]!) {
          back[to] = front[to]!;
          backDepth[to] = frontDepth[to]!;
          front[to] = colour;
          frontDepth[to] = depth;
        } else if (depth > backDepth[to]!) {
          back[to] = colour;
          backDepth[to] = depth;
        }
      }
    }
  }
  const { data } = image;
  for (let i = 0; i < front.length; i++) {
    const a = front[i]! >>> 24;
    if (a === 255 || back[i] === 0) continue;
    const behind = (back[i]! >>> 24) * (1 - a / 255);
    const alpha = a + behind;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = (data[i * 4 + c]! * a + ((back[i]! >>> (8 * c)) & 255) * behind) / alpha;
    data[i * 4 + 3] = alpha;
  }
  context.putImageData(image, 0, 0);
  return { canvas, x: left / PICTURE_CELL, y: top / PICTURE_CELL };
}
