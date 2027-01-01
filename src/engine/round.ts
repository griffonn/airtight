/** The frame around the turns: setup, refill, ageing, and the end of the game. */
import { growTomatoes } from './airtight.ts';
import { emptyStation, placePiece } from './geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, COINS, CONTRACT, CONTRACTS_IN_PLAY, DECK, DECK_POSITION, DEMAND,
  LAST_ROUND, PHASE, playerAt, ROUND, SEAT, SHELF, SLOTS, START_SEAT, STATION, TUBE_BOUGHT, type Rules,
} from './layout.ts';
import { HUB_AT, HUB_SHAPE } from './pieces.ts';
import { clearTags, startTagging } from './tags.ts';
import { startTurn } from './turn.ts';
import { Phase, type Deal } from './types.ts';

function refill(rules: Rules, s: Int32Array): void {
  for (let slot = 0; slot < SLOTS && s[DECK_POSITION]! < rules.deckSize; slot++) {
    if (s[SHELF + slot]! < 0) s[SHELF + slot] = s[DECK + s[DECK_POSITION]!++]!;
  }
}

function startRound(rules: Rules, s: Int32Array): void {
  s[LAST_ROUND] = s[DECK_POSITION] === rules.deckSize ? 1 : 0;
  s[PHASE] = Phase.Tags;
  startTagging(s);
}

export function setUpGame(rules: Rules, s: Int32Array, deal: Deal): void {
  s.fill(0);
  s[START_SEAT] = deal.startSeat;
  for (let i = 0; i < rules.deckSize; i++) s[DECK + i] = deal.order[i]!;
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) s[CONTRACT + i] = deal.contracts[i]!;
  s[DEMAND] = deal.demand[0]!;
  s[DEMAND + 1] = deal.demand[1]!;
  for (let seat = 0; seat < rules.players; seat++) {
    const player = playerAt(rules, seat);
    s[player + COINS] = rules.config.startCoins;
    emptyStation(s, player + STATION);
    placePiece(s, player + STATION, rules.orientations, HUB_SHAPE, 0, HUB_AT, HUB_AT, rules.sealed);
  }
  s.fill(-1, SHELF, SHELF + SLOTS);
  refill(rules, s);
  startRound(rules, s);
}

/** Asked after ageing, at the end of every round. */
function gameEnds(s: Int32Array): boolean {
  return s[LAST_ROUND] === 1;
}

function endRound(rules: Rules, s: Int32Array): void {
  for (let seat = 0; seat < rules.players; seat++) growTomatoes(s, playerAt(rules, seat));
  for (let slot = 0; slot < SLOTS; slot++) if (s[SHELF + slot]! >= 0) s[AGE + slot]!++;
  if (gameEnds(s)) {
    s[PHASE] = Phase.Over;
    s[SEAT] = -1;
    clearTags(s);
    return;
  }
  s[START_SEAT] = (s[START_SEAT]! + 1) % rules.players;
  s[ROUND]!++;
  refill(rules, s);
  startRound(rules, s);
}

export function endTurn(rules: Rules, s: Int32Array): void {
  s[ACTIONS_LEFT] = 0;
  s[ACTED] = 0;
  s[TUBE_BOUGHT] = 0;
  const next = (s[SEAT]! + 1) % rules.players;
  if (next === s[START_SEAT]) endRound(rules, s);
  else startTurn(s, next);
}
