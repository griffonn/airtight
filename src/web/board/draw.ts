/** SVG markup for pieces. World units: one cell is CELL wide. */
import type { ModuleDef } from '../../engine/types.ts';
import { PICTURE_CELL, pictureOf } from '../art/choose.ts';
import { pictureUrl } from '../art/pictures.ts';
import { blockedHatchUrl, sealIconUrl } from '../marks/index.ts';
import type { Cell, Oriented, Placed } from '../core/geometry.ts';
import { escapeHtml, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import { cellKey, type HatchInfo } from './model.ts';

export const CELL = 48;

const rect = (x: number, y: number, cls: string, extra = '') =>
  `<rect class="${cls}" x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="${CELL}" ${extra}/>`;

export const cellsSvg = (cells: Iterable<Cell>, cls: string, extra = '') => [...cells].map(([x, y]) => rect(x, y, cls, extra)).join('');

/** The border of a set of cells, as one path. */
export function outline(cells: readonly Cell[]): string {
  const own = new Set(cells.map(([x, y]) => cellKey(x, y)));
  let d = '';
  for (const [x, y] of cells) {
    const X = x * CELL, Y = y * CELL;
    if (!own.has(cellKey(x, y - 1))) d += `M${X} ${Y}h${CELL}`;
    if (!own.has(cellKey(x + 1, y))) d += `M${X + CELL} ${Y}v${CELL}`;
    if (!own.has(cellKey(x, y + 1))) d += `M${X} ${Y + CELL}h${CELL}`;
    if (!own.has(cellKey(x - 1, y))) d += `M${X} ${Y}v${CELL}`;
  }
  return d;
}

/** Middle of a hatch's edge. */
const edge = (x: number, y: number, side: number): [number, number] =>
  [(x + [0.5, 1, 0.5, 0][side]!) * CELL, (y + [0, 0.5, 1, 0.5][side]!) * CELL];

/** A hatch is drawn just inside its own cell, so both halves of a meeting pair show. */
export function hatchSvg(h: Pick<HatchInfo, 'x' | 'y' | 'side' | 'state'>): string {
  const [mx, my] = edge(h.x, h.y, h.side);
  const flat = h.side === 0 || h.side === 2;
  const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]][h.side]!;
  const long = CELL * 0.46, thick = 7;
  const x = mx - (flat ? long : thick) / 2 + inward[0]! * thick / 2;
  const y = my - (flat ? thick : long) / 2 + inward[1]! * thick / 2;
  let svg = `<rect class="hatch ${h.state}" x="${x}" y="${y}" width="${flat ? long : thick}" height="${flat ? thick : long}"/>`;
  if (h.state === 'blocked') {
    svg += `<g class="blocked-mark"><circle cx="${mx}" cy="${my}" r="12"/><image href="${blockedHatchUrl}" x="${mx - 9}" y="${my - 9}" width="18" height="18"/></g>`;
  }
  return svg;
}

/** The largest-looking rectangle of cells inside a piece, for its label. */
function labelBox(cells: readonly Cell[]): { x: number; y: number; w: number; h: number } {
  const own = new Set(cells.map(([x, y]) => cellKey(x, y)));
  let best = { x: 0, y: 0, w: 1, h: 1 }, bestScore = -1;
  const midX = cells.reduce((a, c) => a + c[0] + 0.5, 0) / cells.length;
  const midY = cells.reduce((a, c) => a + c[1] + 0.5, 0) / cells.length;
  for (const [x, y] of cells) {
    let maxW = 9;
    for (let h = 1; own.has(cellKey(x, y + h - 1)); h++) {
      let w = 0;
      while (w < maxW && own.has(cellKey(x + w, y + h - 1))) w++;
      maxW = w;
      const score = Math.min(w, 3) * 10 + Math.min(h, 2) * 6 + Math.min(w, 2) * Math.min(h, 2) * 4
        - Math.hypot(x + w / 2 - midX, y + h / 2 - midY);
      if (score > bestScore) [best, bestScore] = [{ x, y, w, h }, score];
    }
  }
  return best;
}

function wrap(text: string, chars: number, lines: number): string[] {
  const out: string[] = [''];
  for (const word of text.split(' ')) {
    const last = out[out.length - 1]!;
    if (!last) out[out.length - 1] = word;
    else if (last.length + 1 + word.length <= chars) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  if (out.length > lines) out.splice(lines - 1, out.length, out.slice(lines - 1).join(' '));
  return out.map((l) => (l.length > chars ? `${l.slice(0, chars - 1)}…` : l));
}

const text = (x: number, y: number, cls: string, content: string) => `<text class="${cls}" x="${x}" y="${y}">${content}</text>`;

/** Name, type, printed points and icons. */
function roomLabel(def: ModuleDef, cells: readonly Cell[], tomatoes: string): string {
  const box = labelBox(cells);
  // Roomy rooms get bigger letters, which stay readable when a large station is zoomed out.
  const scale = box.h < 2 ? 1 : box.w >= 3 ? 1.45 : box.w === 2 ? 1.15 : 1;
  const width = (box.w * CELL) / scale;
  const height = (box.h * CELL) / scale;
  const chars = Math.max(5, Math.floor((width - 6) / 5.4));
  const tall = box.h > 1;
  const name = wrap(def.name, chars, tall ? 3 : 2);
  const typeLine = `${chars >= 12 ? TYPE_NAMES[def.type] : TYPE_NAMES[def.type].slice(0, chars >= 9 ? 4 : 2)} · ${def.points}p`;
  const lines = name.length + 1 + (def.icons ? 1 : 0) + (tomatoes ? 1 : 0);
  const step = Math.min(11, (height - 4) / lines);
  // Laid out around the middle of the box, then scaled there.
  const cx = 0;
  let y = -(lines * step) / 2 + step - 2;
  let svg = '';
  for (const line of name) {
    svg += text(cx, y, 'room-name', escapeHtml(line));
    y += step;
  }
  svg += text(cx, y, 'room-type', typeLine);
  y += step;
  if (def.icons) {
    const { points, by, types } = def.icons;
    const words = `${points > 0 ? '+' : '−'}${Math.abs(points)} ${box.w < 2 ? by[0]!.toUpperCase() : by}`;
    const textWidth = words.length * 5.6;
    const total = textWidth + 3 + types.length * 10;
    let x = cx - total / 2;
    svg += text(x + textWidth / 2, y, 'room-icons', words);
    x += textWidth + 3;
    for (const t of types) {
      svg += `<rect class="chip" x="${x}" y="${y - 8}" width="9" height="10" fill="${TYPE_COLOURS[t]}"/>${text(x + 4.5, y, 'chip-letter', TYPE_NAMES[t][0]!)}`;
      x += 10;
    }
    y += step;
  }
  if (tomatoes) svg += text(cx, y, 'room-tomatoes', tomatoes);
  return `<g transform="translate(${(box.x + box.w / 2) * CELL} ${(box.y + box.h / 2) * CELL}) scale(${scale})">${svg}</g>`;
}

const at = (p: { x: number; y: number }, look: Oriented): Cell[] => look.cells.map(([x, y]) => [p.x + x, p.y + y]);
export const placedCells = (p: Placed): Cell[] => at(p, p.look);

export interface PieceOptions {
  readonly def: ModuleDef | null;
  readonly hatches: readonly Pick<HatchInfo, 'x' | 'y' | 'side' | 'state'>[];
  readonly tomatoes?: number;
  readonly airtight?: boolean;
  /** The room's picture is shown, so only what it lacks is drawn. */
  readonly pictured?: boolean;
}

/** One picture, for a piece that is not part of the station. */
export function pictureSvg(key: string, x: number, y: number): string {
  const p = pictureOf(key)!;
  const s = CELL / PICTURE_CELL;
  return `<image href="${pictureUrl(key)}" x="${x * CELL - p.originX * s}" y="${y * CELL - p.originY * s}" width="${p.width * s}" height="${p.height * s}"/>`;
}

/** Sealed mark, with the tomatoes of a garden; at the front of the room, clear of its painted marks. */
function sealedSvg(cells: readonly Cell[], tomatoes: string): string {
  const bottom = Math.max(...cells.map(([, y]) => y));
  const row = cells.filter(([, y]) => y === bottom).sort((a, b) => a[0] - b[0]);
  const [x, y] = row[row.length >> 1]!;
  const width = tomatoes ? 56 : 18;
  const cx = (x + 0.5) * CELL, cy = (y + 1) * CELL - 13;
  return `<g class="lock"><rect x="${cx - width / 2}" y="${cy - 8}" width="${width}" height="16" rx="8"/>${
    tomatoes ? `${text(cx - 19, cy + 3.5, 'lock-mark', '✔')}<image href="${sealIconUrl(1)}" x="${cx - 12}" y="${cy - 7}" width="14" height="14"/>${text(cx + 14, cy + 3.5, 'lock-mark', tomatoes)}`
      : text(cx, cy + 3.5, 'lock-mark', '✔')}</g>`;
}

export function pieceSvg(p: Placed, { def, hatches, tomatoes = 0, airtight = false, pictured = false }: PieceOptions): string {
  const cells = placedCells(p);
  const { kind } = p.piece;
  const grown = def?.type === 1 && airtight ? `${tomatoes}/${def.hatches.length + 1}` : '';
  // Covers the piece's cells, so that other parts of the screen can find where it is.
  const hit = `<path class="hit" d="${outline(cells)}"/>`;
  if (pictured) {
    const line = airtight && def ? `<path class="seal-line" d="${outline(cells)}" style="stroke:${TYPE_COLOURS[def.type]}"/>` : '';
    return `<g>${hit}${line}${hatches.map(hatchSvg).join('')}${airtight ? sealedSvg(cells, grown) : ''}</g>`;
  }
  const fill = def ? `style="fill:${TYPE_COLOURS[def.type]}"` : '';
  let svg = hit + cellsSvg(cells, `cell ${kind}`, fill);
  if (kind === 'tube') {
    // Pipes from the middle of the tube's cells to each hatch.
    let d = '';
    for (const [x, y] of cells) d += `M${(cells[0]![0] + 0.5) * CELL} ${(cells[0]![1] + 0.5) * CELL}L${(x + 0.5) * CELL} ${(y + 0.5) * CELL}`;
    for (const h of hatches) d += `M${(h.x + 0.5) * CELL} ${(h.y + 0.5) * CELL}L${edge(h.x, h.y, h.side).join(' ')}`;
    svg += `<path class="pipe" d="${d}"/>`;
  }
  svg += `<path class="outline" d="${outline(cells)}"/>`;
  if (airtight) svg += `<path class="airtight" d="${outline(cells)}" clip-path="none"/>`;
  svg += hatches.map(hatchSvg).join('');
  if (def) {
    svg += roomLabel(def, cells, grown && `🍅 ${grown}`);
    if (airtight) {
      const [x, y] = cells[0]!;
      svg += `<g class="lock"><circle cx="${x * CELL + 9}" cy="${y * CELL + 9}" r="8"/>${text(x * CELL + 9, y * CELL + 12.5, 'lock-mark', '✔')}</g>`;
    }
  } else if (kind === 'hub') {
    svg += text((p.x + 1) * CELL, (p.y + 1) * CELL + 4, 'hub-name', 'HUB');
  }
  return `<g>${svg}</g>`;
}

/** Marks a piece as just placed by its owner, in their colour. Drawn over the whole station, so that no neighbour covers it. */
export function latestSvg(p: Placed, badge: boolean, colour: string): string {
  const d = outline(placedCells(p));
  let svg = `<path class="latest-under" d="${d}"/><path class="latest-line" d="${d}" style="stroke:${colour}"/>`;
  if (badge) {
    // On the piece's top edge, clear of its label.
    const x = (p.x + p.look.width / 2) * CELL;
    const y = p.y * CELL;
    svg += `<rect x="${x - 19}" y="${y - 8}" width="38" height="16" rx="8" style="fill:${colour}"/>${text(x, y + 3.5, 'latest-name', 'NEW')}`;
  }
  return `<g class="latest">${svg}</g>`;
}

/** The soft light behind an open hatch. */
export function haloSvg(h: Pick<HatchInfo, 'x' | 'y' | 'side'>): string {
  const [mx, my] = edge(h.x, h.y, h.side);
  const flat = h.side === 0 || h.side === 2;
  return ([[34, 18, 0.1], [28, 12, 0.22]] as const).map(([long, thick, opacity]) => {
    const w = flat ? long : thick, t = flat ? thick : long;
    return `<rect class="halo" x="${mx - w / 2}" y="${my - t / 2}" width="${w}" height="${t}" rx="${thick / 2}" opacity="${opacity}"/>`;
  }).join('');
}

/** Where a held piece may go: faint cells with a dot each, inside one glowing outline. */
export function spotsSvg(cells: readonly Cell[]): string {
  if (!cells.length) return '';
  const d = outline(cells);
  const dots = cells.map(([x, y]) => `<circle class="spot-dot" cx="${(x + 0.5) * CELL}" cy="${(y + 0.5) * CELL}" r="3.5"/>`).join('');
  return `${cellsSvg(cells, 'spot')}${dots}<path class="spot-glow" d="${d}"/><path class="spot-edge" d="${d}"/>`;
}

/** A small picture of a shape in one orientation, for the orientation buttons. */
export function thumbnail(look: Oriented, colour: string): string {
  const s = 7;
  const cells = look.cells.map(([x, y]) => `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="${colour}" stroke="#0d1522"/>`).join('');
  const hatches = look.hatches.map(([x, y, side]) => {
    const cx = (x + [0.5, 1, 0.5, 0][side]!) * s, cy = (y + [0, 0.5, 1, 0.5][side]!) * s;
    return `<circle cx="${cx}" cy="${cy}" r="1.8" fill="#fff"/>`;
  }).join('');
  const size = Math.max(look.width, look.height, 3) * s;
  const dx = (size - look.width * s) / 2, dy = (size - look.height * s) / 2;
  return `<svg viewBox="${-dx - 2} ${-dy - 2} ${size + 4} ${size + 4}" width="36" height="36">${cells}${hatches}</svg>`;
}
