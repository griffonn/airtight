import { describe, expect, it } from 'vitest';
import { problems } from '../bench/rooms.ts';
import { MODULES } from '../src/deck/station/index.ts';
import { ModuleType, type ModuleDef } from '../src/engine/types.ts';

const TYPES = Object.values(ModuleType);
const ofType = (type: ModuleType) => MODULES.filter((m) => m.type === type);
const mean = (rooms: readonly ModuleDef[]) => rooms.reduce((sum, m) => sum + m.points, 0) / rooms.length;

describe('the deck', () => {
  it('has 75 uniquely named rooms, 15 of each type', () => {
    expect(new Set(MODULES.map((m) => m.name)).size).toBe(75);
    for (const t of TYPES) expect(ofType(t).length).toBe(15);
  });

  it('keeps the rules for outlines, hatches and icons', () => {
    expect(problems(MODULES).map(({ room, list }) => `${room.name}: ${list.join(', ')}`)).toEqual([]);
  });

  it('has small and big rooms of every type, and bigger ones are worth more', () => {
    for (const t of TYPES) {
      const sizes = ofType(t).map((m) => m.cells.length);
      expect(Math.min(...sizes)).toBe(2);
      expect(Math.max(...sizes)).toBeGreaterThanOrEqual(20);
      const [small, medium, large] = [[2, 4], [5, 10], [11, 24]].map(([from, to]) =>
        mean(ofType(t).filter((m) => m.cells.length >= from! && m.cells.length <= to!)));
      expect(small).toBeLessThan(medium!);
      expect(medium).toBeLessThan(large!);
    }
  });

  it('gives every engine an exhaust, and nothing else', () => {
    for (const m of MODULES) expect(m.exhaust !== undefined, m.name).toBe(m.type === ModuleType.Engine);
  });

  it('has plain rooms, bonuses and penalties in every type', () => {
    for (const t of TYPES) {
      const signs = new Set(ofType(t).map((m) => Math.sign(m.icons?.points ?? 0)));
      expect([...signs].sort()).toEqual([-1, 0, 1]);
    }
  });
});

describe('the deck rules', () => {
  const room = MODULES[0]!;
  const broken = (change: Partial<ModuleDef>) => problems([{ ...room, ...change }]).flatMap((p) => p.list);

  it('notice what is wrong with a room', () => {
    expect(broken({})).toEqual([]);
    expect(broken({ cells: [[0, 0], [2, 0]] })).toContain('not in one piece');
    expect(broken({ hatches: [[0, 0, 3]], cells: [[0, 0], [1, 0], [1, 1]] })).toContain('not symmetrical');
    expect(broken({ icons: { points: -1, by: 'link', types: [0] } })).toContain('a link that costs points');
    expect(problems([room, { ...room, name: 'twin' }]).flatMap((p) => p.list).join()).toMatch(/same design as/);
  });
});
