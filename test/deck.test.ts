import { describe, expect, it } from 'vitest';
import { MODULES } from '../src/deck/modules.ts';
import { ModuleType, type ModuleDef, type Side } from '../src/engine/types.ts';

type Cell = readonly [number, number];
type Hatch = readonly [number, number, Side];

const TYPES = Object.values(ModuleType);
const STEP: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (x: number, y: number) => `${x},${y}`;
const has = (cells: readonly Cell[], x: number, y: number) => cells.some((c) => c[0] === x && c[1] === y);
const size = (cells: readonly Cell[]) => [0, 1].map((i) => Math.max(...cells.map((c) => c[i]!)) + 1) as [number, number];

/** All eight rotations and reflections, moved back to the origin, as comparable strings. */
function orientations(m: { cells: readonly Cell[]; hatches: readonly Hatch[] }) {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((t) => {
    const turn = (x: number, y: number, s: number): [number, number, number] => {
      if (t >= 4) [x, s] = [-x, s % 2 ? 4 - s : s];
      for (let i = 0; i < (t & 3); i++) [x, y, s] = [-y, x, (s + 1) % 4];
      return [x, y, s];
    };
    const cells = m.cells.map(([x, y]) => turn(x, y, 0));
    const hatches = m.hatches.map(([x, y, s]) => turn(x, y, s));
    const dx = Math.min(...cells.map((c) => c[0]));
    const dy = Math.min(...cells.map((c) => c[1]));
    const show = (list: [number, number, number][], side: boolean) =>
      list.map(([x, y, s]) => `${x - dx},${y - dy}${side ? `,${s}` : ''}`).sort().join(' ');
    return { cells: show(cells, false), hatches: show(hatches, true) };
  });
}

/** True if a horizontal or vertical mirror line maps the cells onto themselves. */
function mirrored(cells: readonly Cell[]) {
  const [w, h] = size(cells);
  return cells.every(([x, y]) => has(cells, w - 1 - x, y)) || cells.every(([x, y]) => has(cells, x, h - 1 - y));
}

/** The "shape tells the type" rule from docs/rules/deck.md. */
function typeFromShape(m: ModuleDef): ModuleType {
  if (m.cells.some(([x, y]) => has(m.cells, x + 1, y) && has(m.cells, x, y + 1) && has(m.cells, x + 1, y + 1))) {
    return ModuleType.Quarters;
  }
  if (mirrored(m.cells)) {
    const valve = new Set(m.hatches.map(([x, y]) => key(x, y))).size === 1;
    return valve ? ModuleType.Tank : ModuleType.Engine;
  }
  return m.cells.length >= 5 ? ModuleType.Garden : ModuleType.Reactor;
}

const ofType = (type: ModuleType) => MODULES.filter((m) => m.type === type);

describe.each(MODULES.map((m) => [m.name, m] as const))('%s', (_, m) => {
  it('has 2-6 distinct, connected cells that fit 4x3', () => {
    expect(m.cells.length).toBeGreaterThanOrEqual(2);
    expect(m.cells.length).toBeLessThanOrEqual(6);
    expect(new Set(m.cells.map(([x, y]) => key(x, y))).size).toBe(m.cells.length);
    expect(Math.min(...m.cells.map((c) => c[0]))).toBe(0);
    expect(Math.min(...m.cells.map((c) => c[1]))).toBe(0);
    const [w, h] = size(m.cells);
    expect(Math.max(w, h)).toBeLessThanOrEqual(4);
    expect(Math.min(w, h)).toBeLessThanOrEqual(3);
    const seen = [m.cells[0]!];
    for (const [x, y] of seen) {
      for (const [dx, dy] of STEP) {
        if (has(m.cells, x + dx!, y + dy!) && !has(seen, x + dx!, y + dy!)) seen.push([x + dx!, y + dy!]);
      }
    }
    expect(seen.length).toBe(m.cells.length);
  });

  it('has 1-4 distinct hatches, all on outer edges', () => {
    expect(m.hatches.length).toBeGreaterThanOrEqual(1);
    expect(m.hatches.length).toBeLessThanOrEqual(4);
    expect(new Set(m.hatches.map((h) => h.join())).size).toBe(m.hatches.length);
    for (const [x, y, side] of m.hatches) {
      expect([0, 1, 2, 3]).toContain(side);
      expect(has(m.cells, x, y)).toBe(true);
      expect(has(m.cells, x + STEP[side]![0], y + STEP[side]![1])).toBe(false);
    }
  });

  it('shows its type by shape, and has a short name and sane points', () => {
    expect(typeFromShape(m)).toBe(m.type);
    expect(m.name.length).toBeLessThanOrEqual(24);
    expect(Number.isInteger(m.points) && m.points >= 0).toBe(true);
    expect(m.icons?.types ?? []).not.toContain(m.type);
  });
});

describe('deck', () => {
  it('has 60 uniquely named modules, 12 of each type', () => {
    expect(MODULES.length).toBe(60);
    expect(new Set(MODULES.map((m) => m.name)).size).toBe(60);
    for (const t of TYPES) expect(ofType(t).length).toBe(12);
  });

  it('has no duplicate module within a type under rotation and reflection', () => {
    for (const t of TYPES) {
      const canonical = ofType(t).map((m) => orientations(m).map((o) => `${o.cells}|${o.hatches}`).sort()[0]);
      expect(new Set(canonical).size).toBe(12);
    }
  });

  it('keeps the promised hatch counts', () => {
    // Number of modules with 1, 2, 3 and 4 hatches, in type order.
    const promised = [[2, 5, 4, 1], [3, 5, 3, 1], [7, 5, 0, 0], [0, 5, 5, 2], [2, 5, 4, 1]];
    for (const t of TYPES) {
      expect([1, 2, 3, 4].map((n) => ofType(t).filter((m) => m.hatches.length === n).length)).toEqual(promised[t]);
    }
  });

  it('names 8 per type: two of each friend liked, two of each foe disliked', () => {
    for (const t of TYPES) {
      const named = ofType(t).flatMap((m) => (m.icons ? [`${Math.sign(m.icons.points)} ${m.icons.types}`] : []));
      const expected = [[1, 1], [1, 4], [-1, 2], [-1, 3]].flatMap(([sign, step]) => {
        const one = `${sign} ${(t + step!) % 5}`;
        return [one, one];
      });
      expect(named.sort()).toEqual(expected.sort());
    }
  });

  // These coefficients are guesses; change them here and in deck.md together.
  const PLACE = [0, 1, 0.8, 0.6, 0.4]; // chance of sealing, by hatch count
  const HATCH = [0, 1, 0, 0, 1];
  const bonus = (m: ModuleDef) => [3, 3, 2 / 3, (2 * m.hatches.length) / 3, 4][m.type]!;
  const named = (m: ModuleDef) => (m.icons ? (m.icons.points > 0 ? 1.5 : -1) : 0);
  const shape = (m: ModuleDef) => {
    const [w, h] = size(m.cells);
    return (m.cells.length - 4) / 2 + (m.cells.length / (w * h) < 0.6 ? 1 : 0);
  };
  const seal = (m: ModuleDef) => PLACE[m.hatches.length]! * bonus(m);
  const extra = (m: ModuleDef) => HATCH[m.hatches.length]! + shape(m);

  it('prices every module within 1.5 points of the formula', () => {
    for (const m of MODULES) {
      const formula = 7 - seal(m) + extra(m) - named(m);
      expect(Math.abs(m.points - formula), m.name).toBeLessThanOrEqual(1.5);
    }
  });

  it('gives each type about the same net expected value', () => {
    for (const t of TYPES) {
      const net = ofType(t).reduce((sum, m) => sum + m.points + seal(m) + named(m) - extra(m), 0) / 12;
      expect(Math.abs(net - 7), `type ${t}`).toBeLessThanOrEqual(0.25);
    }
  });
});
