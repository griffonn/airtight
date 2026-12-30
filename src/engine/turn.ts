/** The flow of rounds and turns: what each action does. */
import { indexOf, kindOf, orientationOf, tagsOf, xOf, yOf } from './actions.ts';
import { addModule, place, settle } from './build.ts';
import { type Context, MODULE_SHAPE, TUBE_SHAPE } from './context.ts';
import { SHELF } from './deal.ts';
import {
  G_ACTED, G_ACTIONS, G_AGE, G_BOUGHT_THIS_ROUND, G_DECK_POS, G_LAST_ROUND, G_ORDER, G_PHASE, G_REACTOR_USED,
  G_ROUND, G_SEAT, G_SHELF, G_START, G_TAGS, G_TUBE_BOUGHT, P_COINS, P_DEBTS, P_FREE_TUBES, P_OWED,
} from './layout.ts';
import { bountyOn, ownTag, topRival, tubeCostNow } from './moves.ts';
import { ActionKind, Phase, type Action, type State } from './types.ts';

export function apply(ctx: Context, s: State, action: Action): void {
  switch (kindOf(action)) {
    case ActionKind.Tags:
      commitTags(ctx, s, tagsOf(action));
      break;
    case ActionKind.Buy:
      buy(ctx, s, action);
      break;
    case ActionKind.Tube:
      layTube(ctx, s, action);
      break;
    case ActionKind.Scavenge: {
      const base = ctx.playerBase[s[G_SEAT]!]!;
      s[base + P_COINS] = s[base + P_COINS]! + ctx.config.scavengeCoins;
      spendAction(s);
      break;
    }
    case ActionKind.EndTurn:
      endTurn(ctx, s);
      break;
  }
}

function commitTags(ctx: Context, s: State, permutation: number): void {
  const seat = s[G_SEAT]!;
  s[G_TAGS + seat] = permutation + 1;
  if (seat + 1 < ctx.config.players) {
    s[G_SEAT] = seat + 1;
  } else {
    s[G_PHASE] = Phase.Turn;
    startTurn(s, s[G_START]!);
  }
}

export function startTurn(s: State, seat: number): void {
  s[G_SEAT] = seat;
  s[G_ACTIONS] = 1;
  s[G_ACTED] = 0;
  s[G_REACTOR_USED] = 0;
  s[G_TUBE_BOUGHT] = 0;
}

function spendAction(s: State): void {
  s[G_ACTIONS] = s[G_ACTIONS]! - 1;
  s[G_ACTED] = 1;
}

function buy(ctx: Context, s: State, action: Action): void {
  const seat = s[G_SEAT]!;
  const base = ctx.playerBase[seat]!;
  const slot = indexOf(action);
  const module = s[G_SHELF + slot]!;
  const bounty = bountyOn(ctx, s, slot);
  const rival = topRival(ctx, s, seat, slot);
  const own = ownTag(s, seat, slot);
  const top = rival & 255;
  const owner = rival >> 8;

  const toOwner = ctx.rule.toOwner(own, top);
  s[base + P_COINS] = s[base + P_COINS]! + bounty - ctx.rule.toBank(own, top) - toOwner;
  const ownerCoins = ctx.playerBase[owner]! + P_COINS;
  s[ownerCoins] = s[ownerCoins]! + toOwner;

  spendAction(s);
  s[G_BOUGHT_THIS_ROUND] = 1;
  s[G_SHELF + slot] = -1;
  s[G_AGE + slot] = 0;

  const rec = ctx.orientations.offset[(MODULE_SHAPE + module) * 8 + orientationOf(action)]!;
  const piece = place(ctx, s, base, rec, xOf(action), yOf(action));
  const debt = ctx.rule.debt(top, bounty);
  if (debt > 0) {
    s[base + P_DEBTS + piece] = debt | (owner << 24);
    s[base + P_OWED] = s[base + P_OWED]! + debt;
  }
  addModule(ctx, s, base, piece, module);
  settle(ctx, s, base, piece);
}

function layTube(ctx: Context, s: State, action: Action): void {
  const base = ctx.playerBase[s[G_SEAT]!]!;
  const cost = tubeCostNow(ctx, s, base);
  if (s[base + P_FREE_TUBES]! > 0) {
    s[base + P_FREE_TUBES] = s[base + P_FREE_TUBES]! - 1;
  } else {
    s[base + P_COINS] = s[base + P_COINS]! - cost;
    s[G_TUBE_BOUGHT] = 1;
  }
  const rec = ctx.orientations.offset[(TUBE_SHAPE + indexOf(action)) * 8 + orientationOf(action)]!;
  settle(ctx, s, base, place(ctx, s, base, rec, xOf(action), yOf(action)));
}

function endTurn(ctx: Context, s: State): void {
  const next = (s[G_SEAT]! + 1) % ctx.config.players;
  if (next !== s[G_START]) startTurn(s, next);
  else endRound(ctx, s);
}

function endRound(ctx: Context, s: State): void {
  for (let slot = 0; slot < SHELF; slot++) if (s[G_SHELF + slot]! >= 0) s[G_AGE + slot] = s[G_AGE + slot]! + 1;
  s[G_ACTIONS] = 0;
  s[G_ACTED] = 0;
  s[G_TUBE_BOUGHT] = 0;
  s.fill(0, G_TAGS, G_TAGS + 4);
  if (s[G_LAST_ROUND] !== 0 || s[G_BOUGHT_THIS_ROUND] === 0) {
    s[G_PHASE] = Phase.Over;
    s[G_SEAT] = -1;
    return;
  }
  s[G_START] = (s[G_START]! + 1) % ctx.config.players;
  s[G_ROUND] = s[G_ROUND]! + 1;
  s[G_PHASE] = Phase.Tags;
  s[G_SEAT] = 0;
  s[G_BOUGHT_THIS_ROUND] = 0;
  refill(ctx, s);
}

export function refill(ctx: Context, s: State): void {
  let next = s[G_DECK_POS]!;
  for (let slot = 0; slot < SHELF && next < ctx.deckSize; slot++) {
    if (s[G_SHELF + slot]! >= 0) continue;
    s[G_SHELF + slot] = s[G_ORDER + next++]!;
    s[G_AGE + slot] = 0;
  }
  s[G_DECK_POS] = next;
  s[G_LAST_ROUND] = next === ctx.deckSize ? 1 : 0;
}
