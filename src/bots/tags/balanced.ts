/**
 * Scores all 120 orders of tags against guesses of what the rivals will put (the paper round, shared with exploit.ts;
 * `balanced` guesses from a noise model). For each guess the round is played out on
 * paper: in turn order each player buys the room with the best worth after price, or scavenges. The order with the best
 * average result against the best rival wins.
 * Prices are looked up once per guess and tag, which assumes that a room's price depends only on the tags on that room.
 */
import { stake, type PricingRule, type Random, type State } from '../../engine/index.ts';
import { AGE, COINS, playerAt, SHELF, SLOTS, START_SEAT } from '../../engine/layout.ts';
import type { Context } from '../bot.ts';
import type { Estimate } from '../estimate.ts';
import { actionOfTags, tagsByKey, type TagPolicy } from './policy.ts';
import { roomWorth } from './worth.ts';

/** Divided by the number of players. */
const GUESSES = 48;

/** The 120 orders of tags, in the order of their actions. */
export const ORDERS: number[][] = [];
(function extend(prefix: number[]) {
  if (prefix.length === 5) ORDERS.push(prefix);
  else for (let tag = 1; tag <= 5; tag++) if (!prefix.includes(tag)) extend([...prefix, tag]);
})([]);

const uniform = (random: Random) => (random(1 << 30) + 0.5) / (1 << 30);

/**
 * Where the guesses come from: each is seat * 5 + slot tags, with the seat to act left at zero. `worth` is roomWorth's
 * table. It must use only what `seen` shows.
 */
export type GuessRivals = (
  context: Context, seen: State, estimate: Estimate, worth: Float64Array, random: Random,
) => Int32Array[];

export function paperTags(name: string, guessRivals: GuessRivals, pricing: PricingRule = stake): TagPolicy {
  return {
    name,
    choose(context, seen, estimate, random) {
      const { engine, rules } = context;
      const { config, players } = rules;
      if (config.mode !== pricing.id) throw new Error(`balanced tags expect the pricing rule '${pricing.id}'`);
      const me = engine.seat(seen);
      const w = estimate.weights;
      const worth = roomWorth(context, seen, estimate);
      const coinWorth = estimate.coinWorth(seen);
      const guesses = guessRivals(context, seen, estimate, worth, random);
      const prices = priceTable(guesses, me);
      const coins = new Int32Array(players);
      const net = new Float64Array(players);
      let chosen = ORDERS[0]!;
      let best = -Infinity;
      let ties = 0;

      for (const order of ORDERS) {
        let total = 0;
        for (let guess = 0; guess < guesses.length; guess++) total += playOnPaper(guess, order);
        if (total > best + 1e-9) [best, ties] = [total, 0];
        if (total > best - 1e-9 && random(++ties) === 0) chosen = order;
      }
      return actionOfTags(chosen);

      function playOnPaper(guess: number, order: readonly number[]): number {
        for (let seat = 0; seat < players; seat++) coins[seat] = seen[playerAt(rules, seat) + COINS]!;
        net.fill(0);
        let sold = 0;
        for (let turn = 0; turn < players; turn++) {
          const buyer = (seen[START_SEAT]! + turn) % players;
          let bestGain = coinWorth * config.scavengeCoins;
          let bestSlot = -1;
          for (let slot = 0; slot < SLOTS; slot++) {
            if (seen[SHELF + slot]! < 0 || (sold >> slot) & 1) continue;
            const at = priceAt(guess, buyer, slot, order[slot]!);
            const change = prices[at + buyer]! + config.bountyPerRound * seen[AGE + slot]!;
            if (coins[buyer]! + change < 0) continue;
            const gain = worth[buyer * SLOTS + slot]! + coinWorth * change;
            if (gain > bestGain) [bestGain, bestSlot] = [gain, slot];
          }
          net[buyer]! += bestGain;
          if (bestSlot < 0) {
            coins[buyer]! += config.scavengeCoins;
            continue;
          }
          sold |= 1 << bestSlot;
          const price = priceAt(guess, buyer, bestSlot, order[bestSlot]!);
          for (let seat = 0; seat < players; seat++) {
            const gain = prices[price + seat]!;
            coins[seat]! += gain;
            if (seat !== buyer) net[seat]! += coinWorth * gain;
          }
          coins[buyer]! += config.bountyPerRound * seen[AGE + bestSlot]!;
        }
        let rival = -Infinity;
        for (let seat = 0; seat < players; seat++) if (seat !== me) rival = Math.max(rival, net[seat]!);
        return net[me]! - w.rival * rival;
      }

      /** Where the table holds every seat's gain when `buyer` buys `slot`, given my tag on it. */
      function priceAt(guess: number, buyer: number, slot: number, myTag: number): number {
        return (((guess * players + buyer) * SLOTS + slot) * SLOTS + myTag - 1) * players;
      }

      function priceTable(all: readonly Int32Array[], self: number): Int32Array {
        const table = new Int32Array(all.length * players * SLOTS * SLOTS * players);
        const gains = new Int32Array(players);
        all.forEach((guess, g) => {
          const tags = guess.slice();
          for (let slot = 0; slot < SLOTS; slot++) {
            for (let mine = 1; mine <= 5; mine++) {
              tags[self * SLOTS + slot] = mine;
              for (let buyer = 0; buyer < players; buyer++) {
                pricing.settle(tags, 0, players, buyer, slot, gains);
                table.set(gains, priceAt(g, buyer, slot, mine));
              }
            }
          }
        });
        return table;
      }
    },
  };
}

export const balancedTags = (pricing: PricingRule = stake) => paperTags('balanced', noisyGuesses, pricing);

/** Plausible tags of everybody else: high on what others want, low on what they want themselves, plus noise. */
const noisyGuesses: GuessRivals = ({ engine, rules }, seen, { weights: w }, value, random) => {
  const { players } = rules;
  const self = engine.seat(seen);
  const real = (v: number) => (v === -Infinity ? 0 : v);
  return Array.from({ length: Math.ceil(GUESSES / players) }, () => {
    const guess = new Int32Array(players * SLOTS);
    for (let seat = 0; seat < players; seat++) {
      if (seat === self) continue;
      const key = [0, 1, 2, 3, 4].map((slot) => {
        if (seen[SHELF + slot]! < 0) return -1000;
        let others = 0;
        for (let o = 0; o < players; o++) if (o !== seat) others = Math.max(others, real(value[o * SLOTS + slot]!));
        const noise = -Math.log(-Math.log(uniform(random)));
        return w.tagDeny * others - w.tagOwn * real(value[seat * SLOTS + slot]!) + w.tagNoise * noise;
      });
      guess.set(tagsByKey(key, random), seat * SLOTS);
    }
    return guess;
  });
};
