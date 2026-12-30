/** Plain-object snapshots for the UI, tests and logs. */
import { type Context, HUB_SHAPE, MODULE_SHAPE, TUBE_SHAPE } from './context.ts';
import { CONTRACTS_IN_PLAY, SHELF } from './deal.ts';
import { R_SHAPE, R_T } from './geometry/orientations.ts';
import { P_POSE, pieceWord, poseRecord, poseX, poseY, S_COUNT } from './geometry/station.ts';
import {
  debtAmount, debtCreditor, G_ACTED, G_ACTIONS, G_AGE, G_DECK_POS, G_LAST_ROUND, G_PHASE, G_ROUND, G_SEAT, G_SHELF,
  G_START, G_TAGS, G_TUBE_BOUGHT, P_AIRTIGHT, P_COINS, P_CONTRACT_POINTS, P_DEBTS, P_FREE_TUBES, P_STATION,
} from './layout.ts';
import { TAGS } from './tags.ts';
import { Phase, type GameView, type PieceView, type PlayerView, type State } from './types.ts';

function pieceView(ctx: Context, s: State, base: number, piece: number): PieceView {
  const pose = s[pieceWord(base + P_STATION, piece) + P_POSE]!;
  const rec = poseRecord(pose);
  const shape = ctx.orientations.records[rec + R_SHAPE]!;
  const debt = s[base + P_DEBTS + piece]!;
  return {
    kind: shape === HUB_SHAPE ? 'hub' : shape < MODULE_SHAPE ? 'tube' : 'module',
    def: shape === HUB_SHAPE ? 0 : shape < MODULE_SHAPE ? shape - TUBE_SHAPE : shape - MODULE_SHAPE,
    orientation: ctx.orientations.records[rec + R_T]!,
    x: poseX(pose) & 31,
    y: poseY(pose) & 31,
    airtight: ((s[base + P_AIRTIGHT + (piece >> 5)]! >>> (piece & 31)) & 1) !== 0,
    debt: debtAmount(debt),
    debtTo: debt === 0 ? -1 : debtCreditor(debt),
  };
}

function playerView(ctx: Context, s: State, base: number): PlayerView {
  return {
    coins: s[base + P_COINS]!,
    freeTubes: s[base + P_FREE_TUBES]!,
    pieces: Array.from({ length: s[base + P_STATION + S_COUNT]! }, (_, i) => pieceView(ctx, s, base, i)),
    contractPoints: Array.from({ length: CONTRACTS_IN_PLAY }, (_, i) => s[base + P_CONTRACT_POINTS + i]!),
  };
}

/** `observer` is the seat looking, or -1 to see everything. */
export function view(ctx: Context, s: State, observer: number): GameView {
  const phase = s[G_PHASE] as Phase;
  const inTurn = phase === Phase.Turn;
  return {
    phase,
    round: s[G_ROUND]!,
    lastRound: s[G_LAST_ROUND] !== 0,
    startSeat: s[G_START]!,
    seat: s[G_SEAT]!,
    actionsLeft: inTurn ? s[G_ACTIONS]! : 0,
    mayEndTurn: inTurn && s[G_ACTED] !== 0,
    tubeBought: s[G_TUBE_BOUGHT] !== 0,
    shelf: Array.from({ length: SHELF }, (_, i) =>
      s[G_SHELF + i]! < 0 ? null : { module: s[G_SHELF + i]!, age: s[G_AGE + i]! }),
    deckLeft: ctx.deckSize - s[G_DECK_POS]!,
    tags: ctx.playerBase.map((_, seat) => {
      const p = s[G_TAGS + seat]! - 1;
      const hidden = phase === Phase.Tags && observer >= 0 && seat !== observer;
      return p < 0 || hidden ? null : Array.from(TAGS.subarray(p * 5, p * 5 + 5));
    }),
    players: ctx.playerBase.map((base) => playerView(ctx, s, base)),
  };
}
