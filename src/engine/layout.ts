/*
 * Offsets into the flat State: a header, then the deck order, then one block per player
 * (counters, the station, one debt word per piece).
 */
import { MAX_PIECES, STATION_WORDS } from './geometry/station.ts';

export const G_PHASE = 0;
export const G_ROUND = 1;
export const G_LAST_ROUND = 2;
export const G_START = 3;
export const G_SEAT = 4;
/** Buys or scavenges still available this turn. */
export const G_ACTIONS = 5;
/** The mandatory action has been taken. */
export const G_ACTED = 6;
export const G_REACTOR_USED = 7;
export const G_TUBE_BOUGHT = 8;
export const G_BOUGHT_THIS_ROUND = 9;
export const G_DECK_POS = 10;
export const G_CLAIMED = 11; // bit per contract in play
export const G_CONTRACTS = 12; // 3
export const G_DEMAND = 15; // 2
export const G_SHELF = 17; // 5: module index, -1 if empty
export const G_AGE = 22; // 5
export const G_TAGS = 27; // 4: permutation + 1, 0 if not tagged
export const G_ORDER = 31;

export const P_COINS = 0;
export const P_FREE_TUBES = 1;
/** Sum of all unpaid debts on this player's modules. */
export const P_OWED = 2;
export const P_DONE = 3; // bit per contract in play
export const P_CONTRACT_POINTS = 4; // 3
export const P_PRINTED = 7;
export const P_NEIGHBOURS = 8;
export const P_MODULES = 9; // 2 words: which pieces are modules
export const P_AIRTIGHT = 11; // 2 words: which modules are airtight
export const P_TYPE_COUNT = 13; // 5
export const P_STATION = 18;
/** Per piece: amount | creditor seat << 24; 0 when nothing is owed. */
export const P_DEBTS = P_STATION + STATION_WORDS;
export const PLAYER_WORDS = P_DEBTS + MAX_PIECES;

export const debtAmount = (word: number): number => word & 0xffffff;
export const debtCreditor = (word: number): number => word >> 24;
