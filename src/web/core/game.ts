/** Runs one game: applies actions, lets bots act, keeps the log, undo and what the engine's view leaves out. */
import {
  actionKind, ActionKind, actionSlot, createEngine, dealFromSeed, defaultConfig, END_TURN, Phase, stake,
  tagsAction, type Action, type GameView, type ScoreBreakdown,
} from '../../engine/index.ts';
import { MODULES } from '../../deck/station/index.ts';
import type { BotRunner } from './bots.ts';
import type { SavedSession } from './session.ts';
import { SCORE_PARTS, TYPE_NAMES, TUBE_NAMES } from './text.ts';
import type { Game, LogEntry, Move, Preview, Price, SeatKind, Setup, Shared, Snapshot, Waiting } from './types.ts';

export interface SavedGame {
  readonly setup: Setup;
  readonly actions: readonly Action[];
  /** Only if this device was the host of an online game. */
  readonly online?: SavedSession;
}

export interface GameOptions {
  readonly bot: BotRunner;
  /** Pause before a bot's action shows, ms. */
  readonly botDelay?: number;
  /** Actions of a saved game to replay. */
  readonly actions?: readonly Action[];
  readonly save?: (saved: SavedGame) => void;
  /** Without it, everyone shares this device. */
  readonly online?: {
    /** Who plays on this device. The other humans play on theirs. */
    readonly seat: number;
    /** Guests only: takes a move to the host, who answers with the new state. Nothing is applied here before that. */
    readonly send?: (move: Move) => void;
  };
}

/** A game with what `online.ts` needs to keep several devices in step. */
export interface SharedGame extends Game {
  /** Host: plays a move for a seat. False, and nothing happens, if it does not fit the game as it stands. */
  receive(seat: number, move: Move): boolean;
  /** Host: what guests need to show the same game. */
  shared(): Shared;
  /** Guest: takes over the host's state. Throws if it does not fit these rules. */
  load(shared: Shared): void;
}

/** All 120 tag orders, in the engine's numbering. */
const PERMUTATIONS: number[][] = (function extend(prefix: number[]): number[][] {
  if (prefix.length === 5) return [prefix];
  return [1, 2, 3, 4, 5].filter((t) => !prefix.includes(t)).flatMap((t) => extend([...prefix, t]));
})([]);

export function createGame(setup: Setup, options: GameOptions): SharedGame {
  const players = setup.seats.length as 2 | 3 | 4;
  const config = defaultConfig(players, MODULES);
  const engine = createEngine(config);
  const deal = dealFromSeed(config, setup.seed);
  const state = engine.allocState();

  const { online } = options;
  const actions: Action[] = [];
  const log: LogEntry[] = [];
  /** Per seat: piece index of an airtight garden -> the round it was sealed in. */
  let sealedAt: Map<number, number>[] = setup.seats.map(() => new Map());
  let latest: (readonly number[])[] = setup.seats.map(() => []);
  /** Whether the turn in progress has placed a piece. */
  let placing = false;
  const listeners = new Set<() => void>();
  const legalBuffer = new Int32Array(engine.maxActions);
  const kindOf = (seat: number): SeatKind => setup.seats[seat]!.kind;
  const nameOf = (seat: number) => setup.seats[seat]!.name;
  const humans = setup.seats.filter((s) => s.kind === 'human').length;
  let lastHuman = Math.max(0, setup.seats.findIndex((s) => s.kind === 'human'));
  /** Online, everyone tags at once: the seats that are done, and on the host their tags, held back until all are in. */
  let tagged = new Set<number>();
  const held = new Map<number, Action>();
  /** The seat that has dismissed the handoff screen for its tags. */
  let readySeat = -1;
  let disposed = false;
  let thinking = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Snapshot;

  const say = (round: number, seat: number | null, text: string, paid?: LogEntry['paid']) =>
    log.push({ round, seat, text, ...(paid && { paid }) });

  const hasTagged = (seat: number) => engine.phase(state) === Phase.Tags && (seat < engine.seat(state) || tagged.has(seat));
  /** The first person who still has to tag; -1 if none. */
  const untagged = () => (engine.phase(state) === Phase.Tags
    ? setup.seats.findIndex((s, seat) => s.kind === 'human' && !hasTagged(seat)) : -1);
  /** Whether the last action belongs to a turn that is still going on. */
  const mayUndo = () => {
    const last = actions.at(-1);
    return last !== undefined && engine.phase(state) === Phase.Turn && actionKind(last) !== ActionKind.Tags && last !== END_TURN;
  };

  function waiting(): Waiting {
    const seat = engine.seat(state);
    if (seat < 0) return 'over';
    if (online && untagged() >= 0) return hasTagged(online.seat) ? 'remote' : 'tags';
    if (kindOf(seat) !== 'human') return 'bot';
    if (engine.phase(state) === Phase.Turn) return online && seat !== online.seat ? 'remote' : 'turn';
    // Everyone's tags are in, but the bots between them still have to choose.
    if (online) return 'remote';
    return humans > 1 && readySeat !== seat ? 'handoff' : 'tags';
  }

  function tomatoes(view: GameView): number[][] {
    return view.players.map((player, seat) => player.pieces.map((piece, i) => {
      const since = sealedAt[seat]!.get(i);
      if (since === undefined) return 0;
      const roundEnds = view.round - since + (view.phase === Phase.Over ? 1 : 0);
      return Math.min(config.modules[piece.def]!.hatches.length + 1, 1 + roundEnds);
    }));
  }

  function refresh(): void {
    const now = waiting();
    const actor = online && untagged() >= 0 ? (now === 'tags' ? online.seat : untagged()) : engine.seat(state);
    if (now === 'tags' || now === 'turn') lastHuman = actor;
    // On a shared device, never show one person's secret tags while someone else is tagging.
    const hide = humans > 1 && actor >= 0 && engine.phase(state) === Phase.Tags;
    const viewer = online?.seat ?? (hide ? actor : lastHuman);
    const view = engine.observe(state, viewer);
    const legal = now === 'turn' ? Array.from(legalBuffer.subarray(0, engine.legalActions(state, legalBuffer))) : [];
    current = {
      config, setup, view, viewer, actor, waiting: now, legal,
      you: online?.seat ?? setup.seats.findIndex((s) => s.name === 'You'),
      shown: actor < 0 || view.phase === Phase.Tags ? viewer : actor,
      tagged: setup.seats.map((_, seat) => hasTagged(seat)),
      scores: engine.scores(state),
      contracts: deal.contracts,
      demand: deal.demand,
      tomatoes: tomatoes(view),
      latest: [...latest],
      log: [...log],
      canUndo: now === 'turn' && mayUndo(),
    };
  }

  function price(slot: number, seat: number, view = current.view): Price | null {
    const item = view.shelf[slot];
    if (!item || view.tags.some((t) => t === null)) return null;
    const tags = Int32Array.from(view.tags.flatMap((t) => t!));
    const gains = new Int32Array(players);
    stake.settle(tags, 0, players, seat, slot, gains);
    const own = tags[seat * 5 + slot]!;
    const owner = gains.findIndex((g, i) => i !== seat && g > 0);
    const rival = gains[owner]!;
    const bounty = config.bountyPerRound * item.age;
    const net = rival + own - bounty;
    return { rival, owner, own, bounty, net, affordable: view.players[seat]!.coins >= net };
  }

  /** Applies one legal action and records what happened. */
  function step(action: Action): void {
    const actor = engine.seat(state);
    const before = engine.view(state);
    engine.apply(state, action);
    actions.push(action);
    const after = engine.view(state);
    const round = before.round;

    const kind = actionKind(action);
    if (kind === ActionKind.Tags) {
      if (after.phase === Phase.Turn) {
        say(round, null, `Tags revealed. Order: ${after.order.map(nameOf).join(', ')}.`);
      }
    } else if (kind === ActionKind.Scavenge) {
      say(round, actor, `scavenged ${config.scavengeCoins} coins`);
    } else if (kind === ActionKind.Buy) {
      const slot = actionSlot(action);
      const def = config.modules[before.shelf[slot]!.module]!;
      const p = price(slot, actor, before)!;
      const parts = [`${p.rival} to ${nameOf(p.owner)}`, `${p.own} to the bank`, ...(p.bounty ? [`${p.bounty} bounty back`] : [])];
      say(round, actor, `built ${def.name} (${TYPE_NAMES[def.type]}): paid ${parts.join(', ')}`, { to: p.owner, coins: p.rival });
    } else if (kind === ActionKind.Tube) {
      const free = before.players[actor]!.freeTubes > 0;
      say(round, actor, `placed a corridor: ${TUBE_NAMES[actionSlot(action)]!.replace(' corridor', '').toLowerCase()} (${free ? 'free' : `${config.tubeCost} coins`})`);
    }

    if (action === END_TURN) placing = false;
    if (kind === ActionKind.Buy || kind === ActionKind.Tube) {
      // The new piece comes last; the first of a turn replaces what the seat placed before.
      latest[actor] = [...(placing ? latest[actor]! : []), before.players[actor]!.pieces.length];
      placing = true;
      after.players[actor]!.pieces.forEach((piece, i) => {
        if (!piece.airtight || before.players[actor]!.pieces[i]?.airtight) return;
        const def = config.modules[piece.def]!;
        say(round, actor, `sealed ${def.name} airtight`);
        if (def.type === 1) sealedAt[actor]!.set(i, round);
      });
      after.players[actor]!.contractPoints.forEach((points, i) => {
        if (points && !before.players[actor]!.contractPoints[i]) say(round, actor, `completed a contract: +${points}`);
      });
    }
    if (after.phase === Phase.Over) say(round, null, 'Game over.');
    else if (after.round !== round) say(after.round, null, `Round ${after.round + 1} begins${after.lastRound ? ' (last round)' : ''}.`);
  }

  function restart(): void {
    engine.newGame(state, deal);
    actions.length = 0;
    log.length = 0;
    sealedAt = setup.seats.map(() => new Map());
    latest = setup.seats.map(() => []);
    placing = false;
    say(0, null, 'Round 1 begins.');
  }

  /** Brings the game to where these actions lead. */
  function replay(target: readonly Action[]): void {
    if (actions.length > target.length || actions.some((a, i) => a !== target[i])) restart();
    for (const action of target.slice(actions.length)) {
      if (!Number.isInteger(action) || !engine.isLegal(state, action)) throw new Error('The saved game does not fit these rules');
      step(action);
    }
  }

  /** Puts the held tags on the table, in the engine's seat order, once every person has chosen. */
  function revealHeld(): void {
    if (untagged() >= 0) return;
    while (engine.phase(state) === Phase.Tags && held.has(engine.seat(state))) step(held.get(engine.seat(state))!);
    if (engine.phase(state) === Phase.Tags) return;
    held.clear();
    tagged.clear();
  }

  function receive(seat: number, move: Move): boolean {
    // Made before the sender saw the latest state, such as the second of two quick clicks.
    if (move.at !== actions.length) return false;
    if (move.kind === 'tags') {
      if (engine.phase(state) !== Phase.Tags || hasTagged(seat) || !engine.isLegal(state, move.action)) return false;
      if (online) {
        held.set(seat, move.action);
        tagged.add(seat);
      } else {
        readySeat = -1;
        step(move.action);
      }
    } else if (engine.phase(state) !== Phase.Turn || engine.seat(state) !== seat) return false;
    else if (move.kind === 'undo') {
      if (!mayUndo()) return false;
      replay(actions.slice(0, -1));
    } else {
      if (!engine.isLegal(state, move.action)) return false;
      step(move.action);
    }
    changed();
    return true;
  }

  /** A move made on this device. */
  function play(move: Move): void {
    if (online?.send) online.send(move);
    else if (!receive(current.actor, move)) throw new Error('Illegal move');
  }

  function changed(): void {
    revealHeld();
    refresh();
    options.save?.({ setup, actions: [...actions] });
    for (const listener of [...listeners]) listener();
    schedule();
  }

  function schedule(): void {
    if (disposed || thinking || online?.send || waiting() !== 'bot') return;
    thinking = true;
    timer = setTimeout(async () => {
      const seat = engine.seat(state);
      const copy = engine.allocState();
      engine.copy(copy, state);
      // A bot tags instantly; only its turns need to be watched.
      const kind = kindOf(seat) as Exclude<SeatKind, 'human'>;
      try {
        const action = await options.bot({ players, state: copy, kind, seed: setup.seed, stream: 1000 + actions.length });
        if (disposed) return;
        thinking = false;
        step(action);
        changed();
      } catch (error) {
        thinking = false;
        say(engine.view(state).round, seat, `bot failed: ${String(error)}`);
        refresh();
        for (const listener of [...listeners]) listener();
      }
    }, engine.phase(state) === Phase.Tags ? 0 : (options.botDelay ?? 700));
  }

  restart();
  replay(options.actions ?? []);
  refresh();
  queueMicrotask(schedule);

  return {
    snapshot: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    submitTags(tags) {
      if (current.waiting !== 'tags') throw new Error('No tags expected');
      const index = PERMUTATIONS.findIndex((p) => p.every((t, i) => t === tags[i]));
      if (index < 0) throw new Error('Tags must be 1-5, each once');
      play({ kind: 'tags', at: actions.length, action: tagsAction(index) });
    },
    act(action) {
      if (current.waiting !== 'turn' || !engine.isLegal(state, action)) throw new Error('Illegal action');
      play({ kind: 'act', at: actions.length, action });
    },
    undo() {
      if (current.canUndo) play({ kind: 'undo', at: actions.length });
    },
    ready() {
      if (current.waiting !== 'handoff') return;
      readySeat = engine.seat(state);
      changed();
    },
    price: (slot, seat) => price(slot, seat),
    preview(action): Preview {
      const seat = engine.seat(state);
      const copy = engine.allocState();
      engine.copy(copy, state);
      const before = engine.view(state);
      const scoresBefore = engine.scores(state)[seat]!;
      engine.apply(copy, action);
      const after = engine.view(copy);
      const scoresAfter = engine.scores(copy)[seat]!;
      const score = Object.fromEntries(
        [...SCORE_PARTS.map(([key]) => key), 'total' as const].map((key) => [key, scoresAfter[key] - scoresBefore[key]]),
      ) as unknown as ScoreBreakdown;
      const mine = before.players[seat]!;
      const then = after.players[seat]!;
      const placed = actionKind(action) === ActionKind.Tube && mine.freeTubes > 0 ? 1 : 0;
      const boughtTube = actionKind(action) === ActionKind.Tube && mine.freeTubes === 0;
      const usesAction = actionKind(action) === ActionKind.Buy || actionKind(action) === ActionKind.Scavenge
        || (boughtTube && config.tubeTakesAction);
      return {
        coins: after.players.map((p, i) => p.coins - before.players[i]!.coins),
        score,
        sealed: then.pieces.flatMap((p, i) => (p.airtight && !mine.pieces[i]?.airtight ? [i] : [])),
        freeTubes: then.freeTubes - mine.freeTubes + placed,
        extraActions: after.actionsLeft - before.actionsLeft + (usesAction ? 1 : 0),
        usesAction,
      };
    },
    receive,
    shared: () => ({ setup, actions: [...actions], tagged: [...tagged] }),
    load(shared) {
      if (disposed) return;
      replay(shared.actions);
      tagged = new Set(shared.tagged);
      changed();
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      listeners.clear();
    },
  };
}
