import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODULES } from '../../src/deck/station/index.ts';
import type { PieceView } from '../../src/engine/types.ts';
import { chooseKeys, pictureKey, pictureOf } from '../../src/web/art/choose.ts';
import { oriented, shapeOf, type Placed } from '../../src/web/core/geometry.ts';

const sprites = new URL('../../design/rooms/sprites/', import.meta.url);
const ORIENTATIONS = [0, 1, 2, 3, 4, 5, 6, 7];

const place = (kind: PieceView['kind'], def: number, orientation: number, x: number, y: number): Placed => {
  const piece: PieceView = { kind, def, orientation, x: 0, y: 0, airtight: false };
  return { piece, x, y, look: oriented(shapeOf(piece, MODULES), orientation) };
};

describe('room pictures', () => {
  it('exist for every piece in every orientation', () => {
    const pieces = [
      { kind: 'hub' as const, def: 0 },
      ...[0, 1, 2].map((def) => ({ kind: 'tube' as const, def })),
      ...MODULES.map((_, def) => ({ kind: 'module' as const, def })),
    ];
    for (const piece of pieces) {
      for (const orientation of ORIENTATIONS) {
        const key = pictureKey({ ...piece, orientation }, MODULES);
        for (const k of pictureOf(key)?.needs ? [key, `${key}-fit`] : [key]) {
          expect(pictureOf(k), k).toBeDefined();
          expect(existsSync(new URL(`${k}.webp`, sprites)), k).toBe(true);
          // Flat if painted, else rendered with a depth picture.
          const id = key.slice(0, key.lastIndexOf('-'));
          const painted = id !== 'cracked-cupola' && existsSync(new URL(`../painted/top/${id}.webp`, sprites));
          expect(existsSync(new URL(`depth/${k}.png`, sprites)), k).toBe(!painted);
        }
      }
    }
  });

  it('follow the cells exactly only where a neighbour needs the space', () => {
    const def = MODULES.findIndex((_, i) => pictureOf(pictureKey({ kind: 'module', def: i, orientation: 0 }, MODULES))?.needs);
    const room = place('module', def, 0, 0, 0);
    const key = pictureKey(room.piece, MODULES);
    expect(chooseKeys([room], MODULES)).toEqual([key]);
    const [x, y] = pictureOf(key)!.needs![0]!;
    expect(chooseKeys([room, place('tube', 0, 0, x, y)], MODULES)[0]).toBe(`${key}-fit`);
    expect(chooseKeys([room, place('tube', 0, 0, x + 50, y)], MODULES)[0]).toBe(key);
  });
});
