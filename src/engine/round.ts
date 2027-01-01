/** The frame around the turns: setup, refill, ageing, and the end of the game. */
import { growTomatoes } from './airtight.ts';
import { emptyStation, placePiece } from './geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, COINS, CONTRACT, CONTRACTS_IN_PLAY, DECK, DECK_POSITION, DEMAND,
  LAST_ROUND, MODULE_COUNT, ORDER, PHASE, playerAt, ROUND, SEAT, SHELF, SLOTS, STATION, TUBE_BOUGHT, type Rules,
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

const modulesOf = (rules: Rules, s: Int32Array, seat: number) => s[playerAt(rules, seat) + MODULE_COUNT]!;

/** Turns the last round's order into the next: fewest modules first; of equals, whoever played later goes first. */
function reorder(rules: Rules, s: Int32Array): void {
  // Reversed, then sorted by modules, leaving equals as they are.
  s.subarray(ORDER, ORDER + rules.players).reverse();
  for (let i = 1; i < rules.players; i++) {
    const seat = s[ORDER + i]!;
    const modules = modulesOf(rules, s, seat);
    let at = i;
    for (; at > 0 && modulesOf(rules, s, s[ORDER + at - 1]!) > modules; at--) s[ORDER + at] = s[ORDER + at - 1]!;
    s[ORDER + at] = seat;
  }
}

function startRound(rules: Rules, s: Int32Array): void {
  s[LAST_ROUND] = s[DECK_POSITION] === rules.deckSize ? 1 : 0;
  s[PHASE] = Phase.Tags;
  startTagging(s);
}

export function setUpGame(rules: Rules, s: Int32Array, deal: Deal): void {
  s.fill(0);
  for (let turn = 0; turn < rules.players; turn++) s[ORDER + turn] = (deal.startSeat + turn) % rules.players;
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
  reorder(rules, s);
  s[ROUND]!++;
  refill(rules, s);
  startRound(rules, s);
}

export function endTurn(rules: Rules, s: Int32Array): void {
  s[ACTIONS_LEFT] = 0;
  s[ACTED] = 0;
  s[TUBE_BOUGHT] = 0;
  let turn = 0;
  while (s[ORDER + turn] !== s[SEAT]) turn++;
  if (turn + 1 === rules.players) endRound(rules, s);
  else startTurn(s, s[ORDER + turn + 1]!);
}
