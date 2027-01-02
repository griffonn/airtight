/** What to do now, the shelf, price tags, turn actions and the handoff screen; style.css places the parts. */
import './play.css';
import { actionKind, actionOrientation, actionSlot, END_TURN, SCAVENGE } from '../../engine/actions.ts';
import { ActionKind, type ModuleDef, type TubeShape } from '../../engine/types.ts';
import { TUBES } from '../../engine/pieces.ts';
import { pictureKey } from '../art/choose.ts';
import { canonical, oriented, type Oriented } from '../core/geometry.ts';
import { escapeHtml, iconsText, SEAT_COLOURS, sealBonus, sealShort, TUBE_NAMES, TYPE_NAMES } from '../core/text.ts';
import type { Held, Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { bountyMark, sealIcon } from '../marks/index.ts';
import { pieceImage } from './picture.ts';
import { emptyTagging, pick, setTag, tagsOf, undoPick, type Tagging } from './tagging.ts';

const SLOTS = [0, 1, 2, 3, 4];
/** The most pixels a cell takes on the shelf. */
const ROOM_CELL = 46;
const TUBE_CELL = 24;

export const mountPlay: Mount = (el, ui) => {
  const { game, selection } = ui;
  let tagging: Tagging = emptyTagging;
  /** Whose tagging `tagging` is. */
  let taggingFor = '';

  const snap = () => game.snapshot();
  const touch = () => matchMedia('(pointer: coarse)').matches;
  const name = (s: Snapshot, seat: number) => escapeHtml(s.setup.seats[seat]!.name);
  const who = (s: Snapshot, seat: number) => `<b style="color:${SEAT_COLOURS[seat]}">${name(s, seat)}</b>`;
  const occupied = (s: Snapshot) => s.view.shelf.map((item) => item !== null);
  const rooms = (s: Snapshot, seat: number) => s.view.players[seat]!.pieces.filter((p) => p.kind === 'module').length;

  const movesFor = (s: Snapshot, held: Held) => {
    const kind = held.kind === 'module' ? ActionKind.Buy : ActionKind.Tube;
    const index = held.kind === 'module' ? held.slot : held.shape;
    return s.legal.filter((a) => actionKind(a) === kind && actionSlot(a) === index);
  };
  const shapeFor = (s: Snapshot, held: Held) =>
    held.kind === 'tube' ? TUBES[held.shape]! : s.config.modules[s.view.shelf[held.slot]!.module]!;
  const sameHeld = (a: Held | null, b: Held) =>
    a !== null && (a.kind === 'module' ? b.kind === 'module' && a.slot === b.slot : b.kind === 'tube' && a.shape === b.shape);

  /** Why a room can't be built now; empty if it can. */
  function roomBlocked(s: Snapshot, slot: number): string {
    if (s.waiting !== 'turn' || !s.view.shelf[slot]) return 'not now';
    if (s.view.actionsLeft === 0) return 'Action already used this turn';
    const price = game.price(slot, s.actor);
    if (price && !price.affordable) return `Can't afford: ${price.net - s.view.players[s.actor]!.coins} short`;
    if (movesFor(s, { kind: 'module', slot }).length === 0) return 'No legal spot on your station';
    return '';
  }

  function tubeBlocked(s: Snapshot, shape: TubeShape): string {
    if (s.waiting !== 'turn') return s.waiting === 'over' ? 'the game is over' : 'on your turn';
    const me = s.view.players[s.actor]!;
    if (me.freeTubes === 0) {
      if (s.view.tubeBought) return 'one corridor bought this turn';
      if (me.coins < s.config.tubeCost) return `needs ${s.config.tubeCost} coins`;
      if (s.config.tubeTakesAction && s.view.actionsLeft === 0) return 'Action already used this turn';
    }
    return movesFor(s, { kind: 'tube', shape }).length ? '' : 'no legal spot';
  }

  /** Picks a piece up (or drops it), turned so that it has a legal spot. */
  function hold(held: Held): void {
    const s = snap();
    if (sameHeld(selection.get().held, held)) return selection.set({ held: null, orientation: 0 });
    const blocked = held.kind === 'module' ? roomBlocked(s, held.slot) : tubeBlocked(s, held.shape);
    if (blocked) return;
    const shape = shapeFor(s, held);
    const looks = new Set(movesFor(s, held).map(actionOrientation));
    const orientation = [0, 1, 2, 3, 4, 5, 6, 7].find((t) => looks.has(canonical(shape, t))) ?? 0;
    selection.set({ held, orientation, station: null });
    // On a narrow screen the board is above the shelf, out of sight.
    if (matchMedia('(max-width: 1000px)').matches) document.getElementById('board')?.scrollIntoView();
  }

  function instruction(s: Snapshot): string {
    const { waiting, view } = s;
    if (waiting === 'over') {
      const best = Math.max(...s.scores.map((x) => x.total));
      const won = s.setup.seats.flatMap((seat, i) => (s.scores[i]!.total === best ? [escapeHtml(seat.name)] : []));
      return `${won.join(' and ')} won with ${best} points. The Scores button has the breakdown.`;
    }
    if (waiting === 'bot') return 'Wait for your turn. News appears under the board.';
    if (waiting === 'remote') return view.phase === 0 ? 'Your prices are in. They are revealed when everyone is ready.' : 'Wait for your turn. News appears under the board.';
    if (waiting === 'handoff') return 'Pass the device.';
    if (waiting === 'tags') return 'Give each room a secret price, using 1 to 5 once each.';
    if (selection.get().held) {
      return touch()
        ? 'Tap a shaded spot on the board, then tap again to place.'
        : 'Click a shaded spot on the board to place it.';
    }
    if (view.actionsLeft > 0) {
      return view.mayEndTurn
        ? 'Extra action: build, buy a corridor or scavenge, or just end your turn.'
        : `Do one: build a room (${touch() ? 'tap' : 'click'} it below), buy a corridor, or scavenge for coins.`;
    }
    const tubes = ([0, 1, 2] as const).some((shape) => !tubeBlocked(s, shape));
    return tubes ? 'Place a corridor if you like, then end your turn.' : 'Done. End your turn, or undo.';
  }

  function banner(s: Snapshot): string {
    const { view, waiting, actor } = s;
    const me = actor >= 0 && actor === s.you;
    const choosing = s.setup.seats.flatMap((seat, i) => (seat.kind === 'human' && !s.tagged[i] ? [who(s, i)] : []));
    const title = waiting === 'over' ? 'Game over'
      : waiting === 'remote' && view.phase === 0 && choosing.length ? `Waiting for ${choosing.join(', ')} to set prices…`
      : waiting === 'bot' || waiting === 'remote' ? `${who(s, actor)} is ${view.phase === 0 ? 'setting prices' : 'playing'}…`
        : waiting === 'tags' ? (me ? 'Set your prices' : `${who(s, actor)}: set your prices`)
          : me ? '<b style="color:' + SEAT_COLOURS[actor] + '">Your</b> turn' : `${who(s, actor)}'s turn`;
    const at = view.order.indexOf(actor);
    const order = view.order.map((seat, i) => {
      const done = view.phase === 1 && i < at;
      const now = view.phase === 1 && i === at;
      return `<li class="${done ? 'done' : ''} ${now ? 'now' : ''}" title="${rooms(s, seat)} rooms">${
        who(s, seat)} <span class="dim">${rooms(s, seat)}</span></li>`;
    }).join('');
    return `<header class="play-banner">
      <div class="dim">Round ${view.round + 1} · ${view.deckLeft} rooms left in the deck${
        view.lastRound ? ' · <b class="play-last">LAST ROUND</b>' : ''}</div>
      <h2 aria-live="polite">${title}</h2>
      <div class="play-order" ${waiting === 'over' ? 'hidden' : ''}><span class="dim" title="Fewest rooms first; of equals, whoever went later last round. The number is rooms built.">Turn order (rooms):</span><ol>${order}</ol></div>
      <p class="play-now">${instruction(s)}</p>
    </header>`;
  }

  /** What the room costs `seat`, and every player's tag. */
  function prices(s: Snapshot, slot: number, seat: number): string {
    const price = game.price(slot, seat);
    if (!price) return '';
    const chips = s.view.tags.map((tags, i) => `<span class="play-chip ${i === price.owner ? 'top' : ''}" style="--seat:${
      SEAT_COLOURS[i]}" title="${name(s, i)} tagged ${tags![slot]}">${tags![slot]}</span>`).join('');
    const parts = `${price.rival} to ${name(s, price.owner)} + ${price.own} bank${price.bounty ? ` − ${price.bounty} bounty` : ''}`;
    const mine = s.waiting === 'turn';
    const total = price.net < 0 ? `${mine ? 'You earn' : 'Earns'} ${-price.net}` : `Costs ${price.net}`;
    const short = price.net - s.view.players[seat]!.coins;
    // With one human it can only be them.
    const forWhom = mine || seat === s.you || s.setup.seats.filter((x) => x.kind === 'human').length === 1
      ? '' : ` <span class="dim">(for ${name(s, seat)})</span>`;
    return `<div class="play-price"><span><b class="play-cost">${total}</b>${price.affordable ? '' : ` <b class="bad">(${short} short)</b>`}
        <span class="dim">${parts}</span>${forWhom}</span>
      <span class="play-chips" title="Everyone's tags; outlined: who gets paid">${chips}</span></div>`;
  }

  function card(s: Snapshot, slot: number, tags: number[] | null): string {
    const item = s.view.shelf[slot];
    const key = `<kbd>${slot + 1}</kbd>`;
    const picker = tags === null ? '' : `<div class="play-tags" role="group" aria-label="Price tag for slot ${slot + 1}">${
      [1, 2, 3, 4, 5].map((t) => `<button data-tag="${t}" data-slot="${slot}" class="${
        tags[slot] === t ? (tagging.fixed.has(slot) ? 'chosen' : 'auto') : ''}" aria-pressed="${tags[slot] === t}">${t}</button>`).join('')
    }</div>`;
    if (!item) {
      return `<div class="play-card empty">${key} <span class="dim">Empty slot${tags ? ' (tag does nothing)' : ''}</span>${picker}</div>`;
    }
    const def = s.config.modules[item.module]!;
    const { look, orientation } = shown(def);
    // The picture shows all this; here for the tooltip and for screen readers.
    const facts = [TYPE_NAMES[def.type], `${def.points} points`, iconsText(def.icons), `${def.hatches.length} hatches (yellow bars)`].filter(Boolean).join(', ');
    const held = selection.get().held;
    const isHeld = held?.kind === 'module' && held.slot === slot;
    const turn = s.waiting === 'turn';
    const blocked = turn ? roomBlocked(s, slot) : '';
    const clickable = tags !== null || (turn && (!blocked || isHeld));
    const seat = turn ? s.actor : s.viewer;
    const bounty = s.config.bountyPerRound * item.age;
    const priced = s.view.phase === 1 ? prices(s, slot, seat) : '';
    // Why not, where the price line and the banner don't already say so.
    const noSpot = turn && !isHeld && blocked === 'No legal spot on your station'
      ? `<div class="play-status bad">${blocked}</div>` : '';
    return `<div class="play-card ${isHeld ? 'held' : ''} ${clickable ? 'clickable' : ''} ${turn && blocked && !isHeld ? 'blocked' : ''}" data-card="${slot}"${
      clickable ? ' role="button" tabindex="0"' : ''}>
      <div class="play-head">${key}<b class="play-name">${escapeHtml(def.name)}</b></div>
      <div class="play-picture" role="img" aria-label="${facts}" title="${facts}">${
        pieceImage(pictureKey({ kind: 'module', def: item.module, orientation }, s.config.modules), look, ROOM_CELL)}</div>
      <div class="play-seal dim" title="Airtight means that every hatch is connected. Then: ${sealBonus(def.type, s.config, def, look.exhaust.length)}">${sealIcon(def.type, { hidden: true })}<span>If airtight: ${
        sealShort(def.type, s.config, def, look.exhaust.length)}</span></div>
      ${item.age && !priced && s.waiting !== 'over' ? `<div class="play-seal good">${bountyMark({ hidden: true })} +${bounty} bounty for the buyer</div>` : ''}
      ${priced}${picker}${noSpot}
    </div>`;
  }

  /** A room as the shelf shows it: lying down if it is taller than wide, which fits a card better. */
  function shown(def: ModuleDef): { look: Oriented; orientation: number } {
    const orientation = oriented(def, 0).height > oriented(def, 0).width ? canonical(def, 1) : 0;
    return { look: oriented(def, orientation), orientation };
  }

  function tubes(s: Snapshot): string {
    const me = s.view.players[s.waiting === 'turn' ? s.actor : s.viewer]!;
    const held = selection.get().held;
    const cost = me.freeTubes > 0 ? 'free' : `${s.config.tubeCost} coins${s.config.tubeTakesAction ? ' and your action' : ''}`;
    const blocked = ([0, 1, 2] as const).map((shape) => tubeBlocked(s, shape));
    // One reason for all three is said once, in the heading.
    const shared = blocked[0] && blocked.every((b) => b === blocked[0]) ? blocked[0] : '';
    return `<div class="play-card play-tube-card"><div class="play-tube-head dim">Corridors: ${shared || cost}${me.freeTubes > 0 ? ` (${me.freeTubes} left)` : ''}</div>
      <div class="play-tubes">${([0, 1, 2] as const).map((shape) => {
        const isHeld = held?.kind === 'tube' && held.shape === shape;
        return `<button data-tube="${shape}" class="${isHeld ? 'held' : ''}" ${blocked[shape] && !isHeld ? 'disabled' : ''}
          title="${TUBE_NAMES[shape]}: ${blocked[shape] || cost}">
          ${pieceImage(pictureKey({ kind: 'tube', def: shape, orientation: 0 }, s.config.modules), oriented(TUBES[shape]!, 0), TUBE_CELL)}
          <span>${TUBE_NAMES[shape]!.replace(' corridor', '')} <kbd>${6 + shape}</kbd></span></button>`;
      }).join('')}</div></div>`;
  }

  function actions(s: Snapshot): string {
    if (s.waiting === 'tags') {
      return `<div class="play-bar">
        <p class="dim"><b>High price:</b> you earn more if a rival buys the room (the highest rival price is paid), but pay more yourself.
          ${touch() ? 'Tap' : 'Click'} the rooms from dearest to cheapest, or pick numbers. You have <b>${s.view.players[s.actor]!.coins}</b> coins.</p>
        <div class="play-row">
          <button class="primary" data-do="confirm">Confirm prices <kbd>Enter</kbd></button>
          <button data-do="reset" ${tagging.fixed.size ? '' : 'disabled'}>Reset</button>
        </div></div>`;
    }
    if (s.waiting === 'bot') return '';
    if (s.waiting === 'over') return `<div class="play-bar"><button class="primary" data-do="quit">${ui.online ? 'Leave' : 'New game'}</button></div>`;
    if (s.waiting !== 'turn') return '';
    const me = s.view.players[s.actor]!;
    const mayScavenge = s.legal.includes(SCAVENGE);
    const mayEnd = s.legal.includes(END_TURN);
    return `<div class="play-bar">
      <div class="play-coins">You have <b>${me.coins}</b> coins</div>
      <div class="play-row">
        <button data-do="scavenge" ${mayScavenge ? '' : 'disabled title="Action already used"'}>Scavenge +${s.config.scavengeCoins} <kbd>S</kbd></button>
        <button data-do="end" class="${mayEnd && !mayScavenge ? 'primary' : ''}" ${
          mayEnd ? '' : 'disabled title="Build, buy a corridor or scavenge first"'}>End turn <kbd>E</kbd></button>
        <button data-do="undo" ${s.canUndo ? '' : 'disabled'}>Undo <kbd>U</kbd></button>
      </div></div>`;
  }

  /** What was last on screen, to bring the shelf into view when tagging starts on a narrow screen. */
  let wasWaiting = '';

  function render(): void {
    const s = snap();
    const startsTagging = s.waiting === 'tags' && wasWaiting !== 'tags';
    wasWaiting = s.waiting;
    if (startsTagging && matchMedia('(max-width: 1000px)').matches) queueMicrotask(() => el.scrollIntoView());
    if (s.waiting === 'tags') {
      const key = `${s.actor}/${s.view.round}`;
      if (key !== taggingFor) tagging = emptyTagging;
      taggingFor = key;
    }
    if (s.waiting === 'handoff') {
      el.innerHTML = `<div class="play-handoff">
        <p class="dim">Round ${s.view.round + 1}</p>
        <h1>Pass the device to ${who(s, s.actor)}</h1>
        <p>Price tags are secret. Others, look away.</p>
        <button class="primary" data-do="ready">I am ${name(s, s.actor)} — show the shelf</button>
        <button data-do="quit">Leave game</button>
      </div>`;
      return;
    }
    const tags = s.waiting === 'tags' ? tagsOf(tagging, occupied(s)) : null;
    // Keeps keyboard focus on the same control through the redraw.
    const active = document.activeElement;
    const focus = active && el.contains(active)
      ? [...(active as HTMLElement).attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${a.value}"]`).join('')
      : '';
    // On a phone the shelf scrolls sideways; a new round starts at its first room.
    const scrolled = startsTagging ? 0 : el.querySelector('.play-shelf')?.scrollLeft ?? 0;
    el.innerHTML = `${banner(s)}
      <div class="play-shelf">${SLOTS.map((slot) => card(s, slot, tags)).join('')}${tubes(s)}</div>
      ${actions(s)}`;
    el.querySelector('.play-shelf')!.scrollLeft = scrolled;
    if (focus) el.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  function tag(change: (t: Tagging, o: boolean[]) => Tagging): void {
    tagging = change(tagging, occupied(snap()));
    render();
  }

  /** A click on a card or its number key. */
  function chooseCard(slot: number): void {
    const s = snap();
    if (!s.view.shelf[slot]) return;
    if (s.waiting === 'tags') tag((t) => pick(t, slot));
    else if (s.waiting === 'turn') hold({ kind: 'module', slot });
  }

  function run(what: string): void {
    const s = snap();
    const turn = s.waiting === 'turn';
    if (what === 'quit') ui.quit();
    else if (what === 'ready') game.ready();
    else if (what === 'confirm' && s.waiting === 'tags') game.submitTags(tagsOf(tagging, occupied(s)));
    else if (what === 'reset') tag(() => emptyTagging);
    else if (what === 'rotate') selection.rotate();
    else if (what === 'flip') selection.flip();
    else if (what === 'drop') selection.set({ held: null, orientation: 0 });
    else if (what === 'scavenge' && turn && s.legal.includes(SCAVENGE)) game.act(SCAVENGE);
    else if (what === 'end' && turn && s.legal.includes(END_TURN)) game.act(END_TURN);
    else if (what === 'undo' && s.canUndo) {
      selection.set({ held: null, orientation: 0 });
      game.undo();
    }
  }

  function onClick(event: MouseEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-tag],[data-tube],[data-do],[data-card]');
    if (!target || (target as HTMLButtonElement).disabled) return;
    // The second click of a double click must not confirm or scavenge twice.
    if (event.detail > 1 && target.dataset.do && !['rotate', 'flip'].includes(target.dataset.do)) return;
    const { tag: value, slot, tube, do: what, card: at } = target.dataset;
    if (value) tag((t, o) => setTag(t, o, Number(slot), Number(value)));
    else if (tube) hold({ kind: 'tube', shape: Number(tube) as TubeShape });
    else if (what) run(what);
    else if (at) chooseCard(Number(at));
  }

  function onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.closest('input,select,textarea')) return;
    const s = snap();
    const key = event.key.toLowerCase();
    if (key === 'enter' && s.waiting === 'tags') {
      // Confirms even when a card or number has the focus from an earlier click.
      if (target.closest('button:not([data-tag]),a,summary')) return;
      run('confirm');
    } else if (key === 'enter' || key === ' ') {
      // A focused button handles these itself; a focused card does not.
      const at = target.dataset.card;
      if (at === undefined || !el.contains(target)) return;
      chooseCard(Number(at));
    } else if (/^[1-5]$/.test(key)) chooseCard(Number(key) - 1);
    else if (/^[6-8]$/.test(key) && s.waiting === 'turn') hold({ kind: 'tube', shape: (Number(key) - 6) as TubeShape });
    else if (key === 'backspace' && s.waiting === 'tags') tag((t) => undoPick(t));
    else if (key === 's') run('scavenge');
    else if (key === 'e') run('end');
    else if (key === 'u') run('undo');
    else return;
    event.preventDefault();
  }

  el.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  const unsubscribe = [
    game.subscribe(() => {
      // Put back what can no longer be placed, e.g. a room just built.
      const s = snap();
      const { held } = selection.get();
      if (held && (s.waiting !== 'turn' || movesFor(s, held).length === 0)) selection.set({ held: null, orientation: 0 });
      render();
    }),
    selection.subscribe(render),
  ];
  render();

  return () => {
    for (const off of unsubscribe) off();
    el.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey);
    el.innerHTML = '';
  };
};
