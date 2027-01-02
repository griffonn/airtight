/** What changed between two snapshots, for the animations. Nothing here touches the DOM. */
import type { Snapshot } from '../core/types.ts';

export type GameEvent =
  /** A new round has begun. */
  | { readonly kind: 'round'; readonly round: number; readonly last: boolean }
  /** All price tags are on the table. */
  | { readonly kind: 'reveal' }
  | { readonly kind: 'turn'; readonly seat: number }
  /** `piece`: index among the seat's pieces. `slot`: where on the shelf it came from; -1 if the shelf had moved on. */
  | { readonly kind: 'room'; readonly seat: number; readonly piece: number; readonly slot: number }
  | { readonly kind: 'corridor'; readonly seat: number; readonly piece: number; readonly shape: number }
  /** -1 is the bank. */
  | { readonly kind: 'coins'; readonly from: number; readonly to: number; readonly amount: number }
  | { readonly kind: 'sealed'; readonly seat: number; readonly piece: number; readonly type: number }
  /** A garden's tomatoes went up to `count`. */
  | { readonly kind: 'tomato'; readonly seat: number; readonly piece: number; readonly count: number }
  | { readonly kind: 'contract'; readonly seat: number; readonly contract: number; readonly points: number }
  | { readonly kind: 'over' };

/** Whether `after` is the same game as `before`, further on: not after an undo, and not another game. */
function follows(before: Snapshot, after: Snapshot): boolean {
  if (before.setup.seed !== after.setup.seed || before.setup.seats.length !== after.setup.seats.length
    || before.setup.seats.some((s, i) => s.name !== after.setup.seats[i]!.name || s.kind !== after.setup.seats[i]!.kind)) return false;
  if (before.log.some((entry, i) => {
    const now = after.log[i];
    return !now || now.text !== entry.text || now.seat !== entry.seat || now.round !== entry.round;
  })) return false;
  // A guest may miss an undo whose redo reads the same in the log.
  return before.view.players.every((player, seat) => player.pieces.every((p, i) => {
    const now = after.view.players[seat]!.pieces[i];
    return now && now.def === p.def && now.x === p.x && now.y === p.y && now.orientation === p.orientation;
  }));
}

/** In the order to show them. Empty after an undo, and when nothing visible happened. */
export function events(before: Snapshot, after: Snapshot): readonly GameEvent[] {
  if (!follows(before, after)) return [];
  const built: GameEvent[] = [];
  const coins: GameEvent[] = [];
  const sealed: GameEvent[] = [];
  const tomatoes: GameEvent[] = [];
  const contracts: GameEvent[] = [];
  const news = after.log.slice(before.log.length);

  // A purchase also pays a rival; the rest of every seat's change is with the bank.
  const rest = after.view.players.map((player, seat) => player.coins - before.view.players[seat]!.coins);
  for (const { seat, paid } of news) {
    if (seat === null || !paid?.coins) continue;
    coins.push({ kind: 'coins', from: seat, to: paid.to, amount: paid.coins });
    rest[seat]! += paid.coins;
    rest[paid.to]! -= paid.coins;
  }
  rest.forEach((amount, seat) => {
    if (amount > 0) coins.push({ kind: 'coins', from: -1, to: seat, amount });
    else if (amount < 0) coins.push({ kind: 'coins', from: seat, to: -1, amount: -amount });
  });

  const taken = new Set<number>();
  /** The shelf place a room came from: preferably one that no longer holds it. */
  const slotOf = (module: number): number => {
    const holding = before.view.shelf.flatMap((item, i) => (item?.module === module && !taken.has(i) ? [i] : []));
    const slot = holding.find((i) => after.view.shelf[i]?.module !== module) ?? holding[0] ?? -1;
    taken.add(slot);
    return slot;
  };

  after.view.players.forEach((player, seat) => {
    const old = before.view.players[seat]!;
    player.pieces.forEach((p, piece) => {
      if (piece >= old.pieces.length) {
        if (p.kind === 'module') built.push({ kind: 'room', seat, piece, slot: slotOf(p.def) });
        else if (p.kind === 'tube') built.push({ kind: 'corridor', seat, piece, shape: p.def });
      }
      if (p.airtight && !old.pieces[piece]?.airtight) sealed.push({ kind: 'sealed', seat, piece, type: after.config.modules[p.def]!.type });
      const count = after.tomatoes[seat]![piece] ?? 0;
      if (count > (before.tomatoes[seat]![piece] ?? 0)) tomatoes.push({ kind: 'tomato', seat, piece, count });
    });
    player.contractPoints.forEach((points, contract) => {
      if (points && !old.contractPoints[contract]) contracts.push({ kind: 'contract', seat, contract, points });
    });
  });

  const list = [...built, ...coins, ...sealed, ...tomatoes, ...contracts];
  const newRound = after.view.round > before.view.round;
  if (newRound) list.push({ kind: 'round', round: after.view.round, last: after.view.lastRound });
  if (news.some((e) => e.seat === null && e.text.startsWith('Tags revealed'))) list.push({ kind: 'reveal' });
  // 1: the turn phase.
  if (after.view.phase === 1 && after.actor >= 0
    && (before.view.phase !== 1 || before.actor !== after.actor || before.view.round !== after.view.round)) {
    list.push({ kind: 'turn', seat: after.actor });
  }
  if (after.waiting === 'over' && before.waiting !== 'over') list.push({ kind: 'over' });
  return list;
}
