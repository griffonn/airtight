/**
 * The position estimate: the one place that holds what we know about the game's strategy.
 * value = the score now, plus what the score does not show yet. In the last round the future is worth nothing and the
 * value is the score itself, with the tomatoes of that round.
 */
import { popCount, lowestBit } from '../engine/geometry/bits.ts';
import { DX, DY, MAX_HATCHES } from '../engine/geometry/orientations.ts';
import {
  blockedHatches, CLOSED, pieceCount, pieceOrientation, pieceShape, pieceX, pieceY, touchingPieces, unmetHatches,
} from '../engine/geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AIRTIGHT_MODULES, COINS, COMPLETED, CONTRACT, CONTRACT_POINTS, CONTRACT_TAKEN, CONTRACTS_IN_PLAY, DECK_POSITION,
  DEMAND, DEMANDED, FREE_TUBES, GROWING, LAST_ROUND, OF_TYPE, PHASE, playerAt, SEAT, SHELF, SLOTS, STATION, TOMATOES, TYPES, type Rules,
} from '../engine/layout.ts';
import { BREATH } from '../engine/contracts.ts';
import { moduleOfShape } from '../engine/pieces.ts';
import { quartersPoints, scorePiece } from '../engine/scoring.ts';
import { Contract, ModuleType, Phase, type State } from '../engine/index.ts';
import type { Weights } from './weights.ts';

export interface Estimate {
  readonly weights: Weights;
  /** What the position is worth to a seat, in points. Does not allocate. */
  value(state: State, seat: number): number;
  /** What one coin more is worth now, in points. */
  coinWorth(state: State): number;
  /** The parts `value` is made of, for a search that remembers what it knows about a station. */
  readonly parts: EstimateParts;
}

/** What one piece still promises; see `Open`. */
export type OpenPiece = Float64Array;
/**
 * Indices into OpenPiece: open hatches; the chance to seal the module (0: none) and what that pays, in points, in coins,
 * and in points that come one by one at the end of each round.
 */
export const Open = { Hatches: 0, Chance: 1, Points: 2, Coins: 3, Growth: 4 } as const;
export const OPEN_PARTS = 5;

/** What a station has done for the contracts, by index in Fact. */
export type ContractFacts = Int32Array;
export const Fact = {
  /** Modules, types among them, airtight ones. */
  Modules: 0, Types: 1, Airtight: 2,
  /** 1 if two modules of a type touch; the most modules any module touches. */
  Pair: 3, Hug: 4,
} as const;
export const FACTS = 5;

export interface EstimateParts {
  /** How far the game is, as a small whole number: 0 in the last round, more the more cards are left. */
  stage(state: State): number;
  readonly stages: number;
  /** Changes only when another piece touches this one or shortens its way to the hub. `player` is the offset of the player's block. */
  openPiece(state: State, player: number, piece: number, out: OpenPiece): void;
  /** The same from its numbers: hatches not met, those of them facing a cell that can be built on, and `quartersPoints`. */
  openShape(shape: number, unmet: number, empty: number, quiet: number, out: OpenPiece): void;
  /** What the OpenPiece that starts at `from[at]` adds for the chance to seal it. */
  sealWorth(from: Float64Array, at: number, stage: number): number;
  /** All open hatches of a station; `sealable` is the sum of sealWorth in the order of the pieces. */
  hatchWorth(open: number, sealable: number, stage: number): number;
  /** How far a contract has come, 0 to 1. */
  progress(state: State, player: number, contract: number): number;
  progressOf(contract: number, facts: ContractFacts): number;
  contractWorth(state: State, index: number, progress: number): number;
  /** One demanded type, given how many modules of it I have and the best rival has. */
  demandWorth(mine: number, rival: number, stage: number): number;
  /** Puts it together. `points` is the station's score without tomatoes and contracts, `contracts` the sum of contractWorth. */
  total(
    state: State, player: number, seat: number, stage: number, points: number, demand: number, hatches: number,
    contracts: number,
  ): number;
  /** `value`, told what the demands are worth: reads no other player's block. */
  valueWith(state: State, player: number, seat: number, demand: number): number;
}

export function createEstimate(rules: Rules, w: Weights): Estimate {
  const { config, players } = rules;
  const table = rules.orientations;
  const pointsPerCoin = config.coinsPerPoint > 0 ? 1 / config.coinsPerPoint : 0;

  function stage(s: State): number {
    if (s[LAST_ROUND]) return 0;
    let cards = rules.deckSize - s[DECK_POSITION]!;
    for (let slot = 0; slot < SLOTS; slot++) if (s[SHELF + slot]! >= 0) cards++;
    return cards;
  }

  const stages = rules.deckSize + SLOTS + 1;
  /** Rounds still to be played after this one, guessed from the cards left. */
  const roundsLeft = (cards: number) => (cards === 0 ? 0 : Math.max(1, (cards - SLOTS) / (players * w.buyRate)));
  const roundsLeftAt = Float64Array.from({ length: stages }, (_, cards) => roundsLeft(cards));
  /** By stage: 1 while the game is young, falling to 0 in the last round. */
  const young = Float64Array.from({ length: stages }, (_, cards) => Math.min(1, roundsLeft(cards) / w.horizon));
  /** By stage: 1 while there is still a turn or two to finish things. */
  const reach = Float64Array.from({ length: stages }, (_, cards) => Math.min(1, roundsLeft(cards) / 2));

  const coinWorth = (s: State) => pointsPerCoin + w.coinEarly * young[stage(s)]!;

  const countOfType = (s: State, player: number, type: number) =>
    popCount(s[player + OF_TYPE + 2 * type]!) + popCount(s[player + OF_TYPE + 2 * type + 1]!);

  /** What sealing this module would still pay. */
  function sealBonus(shape: number, module: number, quiet: number, out: OpenPiece): void {
    out[Open.Points] = out[Open.Coins] = out[Open.Growth] = 0;
    switch (rules.moduleType[module]) {
      case ModuleType.Quarters: out[Open.Points] = quiet; break;
      case ModuleType.Garden:
        out[Open.Points] = 1;
        out[Open.Growth] = table.hatchCount[shape * 8]!;
        break;
      case ModuleType.Tank: out[Open.Points] = w.freeTube; break;
      case ModuleType.Engine: out[Open.Coins] = config.engineCoinsPerExhaustCell * table.exhaustCount[shape * 8]!; break;
      default: out[Open.Points] = w.action;
    }
  }

  /** The chance to seal a module with this many open hatches. */
  const chances = Float64Array.from({ length: MAX_HATCHES + 1 }, (_, empty) => {
    let chance = w.closeChance;
    for (let i = 1; i < empty; i++) chance *= w.closeChance;
    return chance;
  });

  function openShape(shape: number, unmet: number, empty: number, quiet: number, out: OpenPiece): void {
    out[Open.Hatches] = empty;
    out[Open.Chance] = 0;
    const module = moduleOfShape(shape);
    // A module with a hatch that is blocked or faces the space behind an exhaust can never be sealed.
    if (unmet === 0 || module < 0 || empty !== unmet) return;
    out[Open.Chance] = chances[empty]!;
    sealBonus(shape, module, quiet, out);
  }

  function openPiece(s: State, player: number, piece: number, out: OpenPiece): void {
    const station = player + STATION;
    out[Open.Hatches] = out[Open.Chance] = 0;
    const unmet = unmetHatches(s, station, piece);
    if (unmet === 0) return;
    const shape = pieceShape(s, station, piece);
    const record = shape * 8 + pieceOrientation(s, station, piece);
    const x = pieceX(s, station, piece);
    const y = pieceY(s, station, piece);
    let empty = 0;
    for (let i = record * MAX_HATCHES, end = i + table.hatchCount[record]!; i < end; i++) {
      const side = table.hatchSide[i]!;
      const fx = (x + table.hatchX[i]! + DX[side]!) & 31;
      const fy = (y + table.hatchY[i]! + DY[side]!) & 31;
      if (((s[station + CLOSED + fy]! >>> fx) & 1) === 0) empty++;
    }
    const module = moduleOfShape(shape);
    const quiet = module < 0 ? 0 : quartersPoints(s, station, piece, rules.moduleType[module]!);
    openShape(shape, unmet, empty, quiet, out);
  }

  const sealWorth = (from: Float64Array, i: number, at: number) =>
    from[i + Open.Chance]! * (from[i + Open.Points]! + from[i + Open.Coins]! * (pointsPerCoin + w.coinEarly * young[at]!)
      + Math.min(from[i + Open.Growth]!, roundsLeftAt[at]!));

  /** Open hatches: room to build, the risk of dead ends, and the modules that could still be sealed. */
  function hatchWorth(open: number, sealable: number, at: number): number {
    const room = open === 0 ? 0 : w.openFirst + w.openMore * Math.min(open - 1, 3);
    return young[at]! * (room - w.openRisk * open) + reach[at]! * w.sealScale * sealable;
  }

  const one: OpenPiece = new Float64Array(OPEN_PARTS);

  function hatches(s: State, player: number, at: number): number {
    let open = 0;
    let sealable = 0;
    for (let piece = 0, count = pieceCount(s, player + STATION); piece < count; piece++) {
      openPiece(s, player, piece, one);
      open += one[Open.Hatches]!;
      if (one[Open.Chance]! > 0) sealable += sealWorth(one, 0, at);
    }
    return hatchWorth(open, sealable, at);
  }

  const facts: ContractFacts = new Int32Array(FACTS);

  function gather(s: State, player: number, contract: number): void {
    const station = player + STATION;
    facts.fill(0);
    facts[Fact.Airtight] = s[player + AIRTIGHT_MODULES]!;
    if (contract === Contract.HoldYourBreath) return;
    let low = 0;
    let high = 0;
    for (let t = 0; t < TYPES; t++) {
      const a = s[player + OF_TYPE + 2 * t]!;
      const b = s[player + OF_TYPE + 2 * t + 1]!;
      low |= a;
      high |= b;
      const count = popCount(a) + popCount(b);
      if (count > 0) facts[Fact.Types]!++;
      facts[Fact.Modules]! += count;
      if (contract !== Contract.Birds || facts[Fact.Pair] || count < 2) continue;
      for (let set = a; set !== 0; set &= set - 1) {
        if (touchingPieces(s, station, lowestBit(set), 0) & a) facts[Fact.Pair] = 1;
      }
    }
    if (contract !== Contract.GroupHug) return;
    for (let word = 0; word < 2; word++) {
      for (let set = word === 0 ? low : high; set !== 0; set &= set - 1) {
        const piece = 32 * word + lowestBit(set);
        facts[Fact.Hug] = Math.max(facts[Fact.Hug]!, popCount(touchingPieces(s, station, piece, 0) & low)
          + popCount(touchingPieces(s, station, piece, 1) & high));
      }
    }
  }

  /** How far a contract has come, 0 to 1. Rough on purpose. */
  function progressOf(contract: number, f: ContractFacts): number {
    switch (contract) {
      case Contract.OneOfEach: return f[Fact.Types]! / TYPES;
      case Contract.Birds: return (Math.min(f[Fact.Modules]!, 1) + f[Fact.Pair]!) / 3;
      case Contract.HoldYourBreath: return Math.min(f[Fact.Airtight]!, BREATH) / BREATH;
      case Contract.Circles: return Math.min(f[Fact.Modules]!, 3) / 6;
      default: return Math.min(f[Fact.Hug]!, 4) / 4;
    }
  }

  function progress(s: State, player: number, contract: number): number {
    gather(s, player, contract);
    return progressOf(contract, facts);
  }

  function contractWorth(s: State, i: number, done: number): number {
    const prize = s[CONTRACT_TAKEN + i] ? config.contractLater : config.contractFirst;
    return prize * done * done;
  }

  function contracts(s: State, player: number): number {
    let total = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if (!((s[player + COMPLETED]! >>> i) & 1)) total += contractWorth(s, i, progress(s, player, s[CONTRACT + i]!));
    }
    return total;
  }

  /** Early on a demand is a race, not yet points: blend the rule with a chance that grows with the lead. */
  function demandWorth(mine: number, rival: number, at: number): number {
    const now = mine > 0 && mine >= rival ? 1 : 0;
    const chance = Math.max(0, Math.min(1, 1 / players + w.demandStep * (mine - rival)));
    return config.demandPoints * ((1 - young[at]!) * now + young[at]! * chance);
  }

  function demand(s: State, seat: number, at: number): number {
    let total = 0;
    for (let i = 0; i < DEMANDED; i++) {
      const type = s[DEMAND + i]!;
      let rival = 0;
      for (let other = 0; other < players; other++) {
        if (other !== seat) rival = Math.max(rival, countOfType(s, playerAt(rules, other), type));
      }
      total += demandWorth(countOfType(s, playerAt(rules, seat), type), rival, at);
    }
    return total;
  }

  /** The tomatoes still to come: this round's are certain, the others depend on how long the game lasts. */
  function growth(s: State, player: number, at: number): number {
    if (s[PHASE] === Phase.Over) return 0;
    const rounds = 1 + roundsLeftAt[at]!;
    let tomatoes = 0;
    for (let rest = s[player + GROWING]!, room = 1; rest !== 0; rest >>>= 8, room++) tomatoes += (rest & 255) * Math.min(room, rounds);
    return tomatoes;
  }

  function total(
    s: State, player: number, seat: number, at: number, points: number, demanded: number, hatched: number,
    contracted: number,
  ): number {
    let score = points + s[player + TOMATOES]! + growth(s, player, at);
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) score += s[player + CONTRACT_POINTS + i]!;
    const coins = s[player + COINS]!;
    score += at === 0 ? (pointsPerCoin && Math.floor(coins / config.coinsPerPoint)) : coins * pointsPerCoin;
    score += w.coinEarly * young[at]! * Math.min(coins, w.coinCap);
    score += demanded;
    // An extra action not used yet.
    if (s[PHASE] === Phase.Turn && s[SEAT] === seat && s[ACTED]) score += w.action * s[ACTIONS_LEFT]!;
    if (at === 0) return score;
    return score + hatched + reach[at]! * (w.freeTube * Math.min(s[player + FREE_TUBES]!, 3) + w.contract * contracted);
  }

  /** The station's score as it stands, without tomatoes and contracts. */
  function stationPoints(s: State, player: number): number {
    let points = 0 - blockedHatches(s, player + STATION);
    for (let piece = 1, count = pieceCount(s, player + STATION); piece < count; piece++) points += scorePiece(rules, s, player, piece);
    return points;
  }

  function valueWith(s: State, player: number, seat: number, demanded: number): number {
    const at = stage(s);
    return total(s, player, seat, at, stationPoints(s, player), demanded,
      at === 0 ? 0 : hatches(s, player, at), at === 0 ? 0 : contracts(s, player));
  }

  function value(s: State, seat: number): number {
    return valueWith(s, playerAt(rules, seat), seat, demand(s, seat, stage(s)));
  }

  const parts = { stage, stages, openPiece, openShape, progressOf, sealWorth, hatchWorth, progress, contractWorth, demandWorth, total, valueWith };
  return { weights: w, value, coinWorth, parts };
}
