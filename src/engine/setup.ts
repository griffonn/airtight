import { type Context, HUB_SHAPE } from './context.ts';
import { CONTRACTS_IN_PLAY, DEMANDS, SHELF } from './deal.ts';
import { resetStation } from './geometry/station.ts';
import { G_CONTRACTS, G_DEMAND, G_ORDER, G_SHELF, G_START, P_COINS, P_STATION } from './layout.ts';
import { refill } from './turn.ts';
import type { Deal, State } from './types.ts';

/** Where the hub's bounding box starts, per the action encoding. */
const HUB_AT = 15;

export function newGame(ctx: Context, s: State, deal: Deal): void {
  if (deal.order.length !== ctx.deckSize) {
    throw new Error(`Deal has ${deal.order.length} modules, expected ${ctx.deckSize}`);
  }
  s.fill(0);
  s.set(deal.order, G_ORDER);
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) s[G_CONTRACTS + i] = deal.contracts[i]!;
  for (let i = 0; i < DEMANDS; i++) s[G_DEMAND + i] = deal.demand[i]!;
  s[G_START] = deal.startSeat;
  s.fill(-1, G_SHELF, G_SHELF + SHELF);
  refill(ctx, s);
  const hub = ctx.orientations.offset[HUB_SHAPE * 8]!;
  for (const base of ctx.playerBase) {
    s[base + P_COINS] = ctx.config.startCoins;
    resetStation(s, base + P_STATION, ctx.orientations.records, hub, HUB_AT, HUB_AT);
  }
}
