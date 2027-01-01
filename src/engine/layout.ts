/** Where everything lives in the flat state array, and the per-engine tables every part of the rules reads. */
import { buildOrientations, type Orientations } from './geometry/orientations.ts';
import { MAX_PIECES, STATION_SIZE } from './geometry/station.ts';
import { HUB, TUBES } from './pieces.ts';
import type { Config, Icons, ModuleDef, ModuleType, PricingRule } from './types.ts';

export const SLOTS = 5;
export const TYPES = 5;
export const CONTRACTS_IN_PLAY = 3;
export const DEMANDED = 2;

export const PHASE = 0;
export const ROUND = 1;
export const LAST_ROUND = 2;
export const SEAT = 3;
export const ACTIONS_LEFT = 4;
export const ACTED = 5; // the mandatory action of this turn is done
export const TUBE_BOUGHT = 6;
export const DECK_POSITION = 7; // cards dealt so far
export const ORDER = 8; // [turn] the seat that has it, this round; the first `players` entries are used
export const SHELF = ORDER + 4; // module index per slot, -1 if empty
export const AGE = SHELF + SLOTS;
export const TAGS = AGE + SLOTS; // [seat * 5 + slot]
export const CONTRACT = TAGS + 4 * SLOTS;
export const CONTRACT_TAKEN = CONTRACT + CONTRACTS_IN_PLAY;
export const DEMAND = CONTRACT_TAKEN + CONTRACTS_IN_PLAY;
export const DECK = DEMAND + DEMANDED; // the whole order of the deal

// One block per player: these, then the station.
export const COINS = 0;
export const FREE_TUBES = 1;
export const AIRTIGHT_MODULES = 2;
export const TOMATOES = 3; // on all gardens together
export const GROWING = 4; // byte k: how many gardens have room for k + 1 more tomatoes
export const CONTRACT_POINTS = 5;
export const COMPLETED = CONTRACT_POINTS + CONTRACTS_IN_PLAY; // bit per contract in play
export const MODULE_COUNT = COMPLETED + 1; // modules in the station, for the turn order
export const OF_TYPE = MODULE_COUNT + 1; // [type * 2 + word]: which pieces are modules of a type
export const STATION = OF_TYPE + 2 * TYPES;
export const PLAYER_SIZE = STATION + STATION_SIZE;

export interface Rules {
  readonly config: Config;
  readonly pricing: PricingRule;
  readonly orientations: Orientations;
  readonly players: number;
  readonly deckSize: number;
  readonly playersAt: number;
  readonly playerSize: number;
  readonly stateSize: number;
  readonly moduleType: Int32Array;
  readonly modulePoints: Int32Array;
  /** [module * TYPES + type]: what the module scores per module of that type it touches, or is linked to. */
  readonly touchPoints: Int32Array;
  readonly linkPoints: Int32Array;
  readonly wantsTouch: Uint8Array; // by module: 1 if it has such icons
  readonly wantsLink: Uint8Array;
  // Scratch buffers, so that nothing is allocated while playing.
  readonly gains: Int32Array; // what PricingRule.settle writes
  readonly sealed: Int32Array; // what placePiece writes
}

export const playerAt = (rules: Rules, seat: number) => rules.playersAt + seat * rules.playerSize;

const iconTable = (modules: readonly ModuleDef[], by: Icons['by']) =>
  Int32Array.from({ length: modules.length * TYPES }, (_, i) => {
    const { icons } = modules[Math.floor(i / TYPES)]!;
    return icons?.by === by && icons.types.includes((i % TYPES) as ModuleType) ? icons.points : 0;
  });

/** `playerSize` lets the search keep a handle where the station would be. */
export function createRules(config: Config, pricing: PricingRule, playerSize = PLAYER_SIZE): Rules {
  const { modules, players } = config;
  const deckSize = SLOTS + config.deckPerPlayer * players;
  const playersAt = DECK + deckSize;
  return {
    config,
    pricing,
    orientations: buildOrientations([HUB, ...TUBES, ...modules]),
    players,
    deckSize,
    playersAt,
    playerSize,
    stateSize: playersAt + players * playerSize,
    moduleType: Int32Array.from(modules, (m) => m.type),
    modulePoints: Int32Array.from(modules, (m) => m.points),
    touchPoints: iconTable(modules, 'touch'),
    linkPoints: iconTable(modules, 'link'),
    wantsTouch: Uint8Array.from(modules, (m) => (m.icons?.by === 'touch' ? 1 : 0)),
    wantsLink: Uint8Array.from(modules, (m) => (m.icons?.by === 'link' ? 1 : 0)),
    gains: new Int32Array(players),
    sealed: new Int32Array(MAX_PIECES),
  };
}
