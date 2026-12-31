import { describe, expect, it } from 'vitest';
import { check, rejection } from '../bench/deck-checks.ts';
import { estimateWorth, flagged } from '../bench/worth.ts';
import { MODULES } from '../src/deck/modules.ts';
import { createRandom } from '../src/engine/index.ts';

describe('static deck checks', () => {
  it('accept the current deck, which has no duplicates', () => {
    for (const players of [2, 3, 4] as const) expect(rejection(MODULES, players)).toBeNull();
    expect(check(MODULES).duplicates).toEqual([]);
    expect(check(MODULES).ambiguousWithHatchCells).toEqual([]);
  });

  it('find a turned, mirrored copy and a shape shared by types', () => {
    const first = { ...MODULES[0]!, name: 'a', cells: [[0, 0], [1, 0], [2, 0], [0, 1]] as const, hatches: [[0, 1, 2]] as const };
    const mirrored = { ...first, name: 'b', cells: [[0, 0], [1, 0], [2, 0], [2, 1]] as const, hatches: [[2, 1, 2]] as const };
    expect(check([first, mirrored]).duplicates).toEqual([['a', 'b']]);
    expect(check([first, { ...mirrored, type: 1 }]).ambiguous.length).toBe(1);
  });

  it('say why the engine rejects a deck', () => {
    expect(rejection(MODULES.slice(0, 20), 2)).toMatch(/needs/);
  });
});

describe('worth estimate', () => {
  const random = createRandom(1, 0);
  const types = Array.from({ length: 60 }, (_, card) => card % 5);
  const noise = () => Array.from({ length: 12 }, () => random(1000) / 1000).reduce((a, b) => a + b, -6);
  const games = Array.from({ length: 1000 }, () => {
    const deck = [...types.keys()];
    for (let i = 0; i < 19; i++) {
      const j = i + random(deck.length - i);
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    const owned: number[][] = [[], []];
    for (const card of deck.slice(0, 19)) owned[random(2)]!.push(card);
    return owned.map((cards) => ({
      cards, score: cards.reduce((sum, card) => sum + (card === 7 ? 16 : 6), 0) + 5 * noise(),
    }));
  });

  it('flags the one card worth 10 points more, and only it', () => {
    const { cards, types: byType } = estimateWorth(games, types);
    expect(cards.flatMap((c, i) => (flagged(c) ? [i] : []))).toEqual([7]);
    expect(cards[7]!.deviation).toBeGreaterThan(8);
    expect(cards[7]!.deviation).toBeLessThan(11);
    for (const t of byType) expect(Math.abs(t.deviation)).toBeLessThan(1.5);
  });
});
