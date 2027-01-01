/** Plain-object snapshots of the state, for the UI, tests and logs. */
import { pieceCount, pieceOrientation, pieceShape, pieceX, pieceY, unmetHatches } from './geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, COINS, CONTRACT_POINTS, CONTRACTS_IN_PLAY, DECK_POSITION, FREE_TUBES, LAST_ROUND, ORDER, PHASE,
  playerAt, ROUND, SEAT, SHELF, SLOTS, STATION, TAGS, TOMATOES, TUBE_BOUGHT, type Rules,
} from './layout.ts';
import { HUB_SHAPE, moduleOfShape, TUBE_SHAPES } from './pieces.ts';
import { Part, PARTS, scoreStation } from './scoring.ts';
import { Phase, type GameView, type PieceView, type PlayerView, type ScoreBreakdown } from './types.ts';

function pieceView(s: Int32Array, station: number, piece: number): PieceView {
  const shape = pieceShape(s, station, piece);
  const module = moduleOfShape(shape);
  return {
    kind: module >= 0 ? 'module' : shape === HUB_SHAPE ? 'hub' : 'tube',
    def: module >= 0 ? module : shape === HUB_SHAPE ? 0 : shape - TUBE_SHAPES,
    orientation: pieceOrientation(s, station, piece),
    x: pieceX(s, station, piece),
    y: pieceY(s, station, piece),
    airtight: module >= 0 && unmetHatches(s, station, piece) === 0,
  };
}

function playerView(rules: Rules, s: Int32Array, seat: number): PlayerView {
  const player = playerAt(rules, seat);
  const station = player + STATION;
  return {
    coins: s[player + COINS]!,
    freeTubes: s[player + FREE_TUBES]!,
    tomatoes: s[player + TOMATOES]!,
    pieces: Array.from({ length: pieceCount(s, station) }, (_, piece) => pieceView(s, station, piece)),
    contractPoints: Array.from(s.subarray(player + CONTRACT_POINTS, player + CONTRACT_POINTS + CONTRACTS_IN_PLAY)),
  };
}

/** `viewer` limits the tags to what that seat may see; null shows them all. The deck is never shown. */
export function gameView(rules: Rules, s: Int32Array, viewer: number | null): GameView {
  const phase = s[PHASE] as Phase;
  const shown = (seat: number) =>
    phase === Phase.Turn || (phase === Phase.Tags && seat < s[SEAT]! && (viewer === null || viewer === seat));
  const seats = Array.from({ length: rules.players }, (_, seat) => seat);
  return {
    phase,
    round: s[ROUND]!,
    lastRound: s[LAST_ROUND] === 1,
    startSeat: s[ORDER]!,
    order: Array.from(s.subarray(ORDER, ORDER + rules.players)),
    seat: s[SEAT]!,
    actionsLeft: s[ACTIONS_LEFT]!,
    mayEndTurn: s[ACTED] === 1,
    tubeBought: s[TUBE_BOUGHT] === 1,
    shelf: Array.from({ length: SLOTS }, (_, slot) =>
      s[SHELF + slot]! < 0 ? null : { module: s[SHELF + slot]!, age: s[AGE + slot]! }),
    deckLeft: rules.deckSize - s[DECK_POSITION]!,
    tags: seats.map((seat) =>
      shown(seat) ? Array.from(s.subarray(TAGS + seat * SLOTS, TAGS + (seat + 1) * SLOTS)) : null),
    players: seats.map((seat) => playerView(rules, s, seat)),
  };
}

export function scoreBreakdowns(rules: Rules, s: Int32Array): ScoreBreakdown[] {
  const parts = new Int32Array(PARTS);
  return Array.from({ length: rules.players }, (_, seat) => {
    scoreStation(rules, s, seat, parts);
    return {
      printed: parts[Part.Printed]!,
      neighbours: parts[Part.Neighbours]!,
      blocked: parts[Part.Blocked]!,
      quarters: parts[Part.Quarters]!,
      gardens: parts[Part.Gardens]!,
      contracts: parts[Part.Contracts]!,
      demand: parts[Part.Demand]!,
      coins: parts[Part.Coins]!,
      total: parts.reduce((a, b) => a + b, 0),
    };
  });
}
