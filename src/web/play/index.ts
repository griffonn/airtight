/** The left column: what to do now, the shelf, price tags, turn actions and the handoff screen. */
import './play.css';
import { actionKind, actionOrientation, actionSlot, END_TURN, SCAVENGE } from '../../engine/actions.ts';
import { ActionKind, type TubeShape } from '../../engine/types.ts';
import { TUBES } from '../../engine/pieces.ts';
import { canonical, oriented } from '../core/geometry.ts';
import { escapeHtml, iconsText, SEAT_COLOURS, sealBonus, TUBE_NAMES, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import type { Held, Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { shapeSvg } from './shapes.ts';
import { emptyTagging, pick, setTag, tagsOf, undoPick, type Tagging } from './tagging.ts';

const SLOTS = [0, 1, 2, 3, 4];
const TUBE_COLOUR = '#7d8aa3';

export const mountPlay: Mount = (el, ui) => {
  const { game, selection } = ui;
  let tagging: Tagging = emptyTagging;
  /** Whose tagging `tagging` is. */
  let taggingFor = '';

  const snap = () => game.snapshot();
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
    const me = s.view.players[s.actor]!;
    if (me.freeTubes === 0) {
      if (s.view.tubeBought) return 'one tube bought this turn';
      if (me.coins < s.config.tubeCost) return `needs ${s.config.tubeCost} coins`;
      if (s.config.tubeTakesAction && s.view.actionsLeft === 0) return 'action used';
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
  }

  function instruction(s: Snapshot): string {
    const { waiting, view } = s;
    if (waiting === 'over') return 'The game has ended.';
    if (waiting === 'bot') return view.phase === 0 ? 'Wait: prices are being set.' : 'Wait for your turn.';
    if (waiting === 'handoff') return 'Pass the device.';
    if (waiting === 'tags') return 'Secretly put a price tag on each room, then confirm.';
    if (selection.get().held) return 'Place it on your station (board, middle). Click it again here to put it back.';
    if (view.actionsLeft > 0) {
      return view.mayEndTurn
        ? 'Extra action: build another room, scavenge, or end your turn.'
        : 'Build a room (click a card) or scavenge. Tubes are optional.';
    }
    const tubes = ([0, 1, 2] as const).some((shape) => !tubeBlocked(s, shape));
    return tubes ? 'Place a tube if you like, then end your turn.' : 'End your turn.';
  }

  function banner(s: Snapshot): string {
    const { view, waiting, actor } = s;
    const title = waiting === 'over' ? 'Game over'
      : waiting === 'bot' ? `${who(s, actor)} is thinking…`
        : waiting === 'tags' ? `${who(s, actor)}: set your prices`
          : `${who(s, actor)}'s turn`;
    const at = view.order.indexOf(actor);
    const order = view.order.map((seat, i) => {
      const done = view.phase === 1 && i < at;
      const now = view.phase === 1 && i === at;
      return `<li class="${done ? 'done' : ''} ${now ? 'now' : ''}" title="${rooms(s, seat)} rooms">${
        who(s, seat)} <span class="dim">${rooms(s, seat)}</span></li>`;
    }).join('');
    const latest = s.log[s.log.length - 1];
    return `<header class="play-banner">
      <div class="dim">Round ${view.round + 1} · ${view.deckLeft} cards in deck${
        view.lastRound ? ' · <b class="play-last">LAST ROUND</b>' : ''}</div>
      <h2 aria-live="polite">${title}</h2>
      <div class="play-order"><span class="dim" title="Fewest rooms first; of equals, whoever went later last round. The number is rooms built.">Turn order (rooms):</span><ol>${order}</ol></div>
      <p class="play-now">${instruction(s)}</p>
      ${latest ? `<div class="dim play-latest">Latest: ${latest.seat === null ? '' : `${name(s, latest.seat)} `}${escapeHtml(latest.text)}</div>` : ''}
    </header>`;
  }

  /** Every player's tag, and what the room costs `seat`. */
  function prices(s: Snapshot, slot: number, seat: number): string {
    const price = game.price(slot, seat);
    if (!price) return '';
    const chips = s.view.tags.map((tags, i) => `<span class="play-chip ${i === price.owner ? 'top' : ''}" style="border-color:${
      SEAT_COLOURS[i]}">${name(s, i)} <b>${tags![slot]}</b></span>`).join('');
    const parts = `${price.rival} to ${name(s, price.owner)} + ${price.own} to bank${price.bounty ? ` − ${price.bounty} bounty` : ''}`;
    const total = price.net < 0 ? `You earn ${-price.net}` : `Costs ${price.net}`;
    const short = price.net - s.view.players[seat]!.coins;
    const forWhom = s.waiting === 'turn' ? '' : ` <span class="dim">(for ${name(s, seat)})</span>`;
    return `<div class="play-chips">${chips}</div>
      <div class="play-price"><b>${s.waiting === 'turn' ? total : total.replace('You earn', 'Earns')}</b> = ${parts}${forWhom}${
        price.affordable ? '' : ` <b class="bad">${short} short</b>`}</div>`;
  }

  function card(s: Snapshot, slot: number, tags: number[] | null): string {
    const item = s.view.shelf[slot];
    const key = `<kbd>${slot + 1}</kbd>`;
    const picker = tags === null ? '' : `<div class="play-tags" role="group" aria-label="Price tag for slot ${slot + 1}">${
      [1, 2, 3, 4, 5].map((t) => `<button data-tag="${t}" data-slot="${slot}" class="${
        tags[slot] === t ? (tagging.fixed.has(slot) ? 'chosen' : 'auto') : ''}" aria-pressed="${tags[slot] === t}">${t}</button>`).join('')
    }</div>`;
    if (!item) {
      return `<div class="play-card empty">${key} <span class="dim">Empty slot${tags ? ' (its tag does nothing)' : ''}</span>${picker}</div>`;
    }
    const def = s.config.modules[item.module]!;
    const look = oriented(def, 0);
    const held = selection.get().held;
    const isHeld = held?.kind === 'module' && held.slot === slot;
    const turn = s.waiting === 'turn';
    const blocked = turn ? roomBlocked(s, slot) : '';
    const clickable = tags !== null || (turn && (!blocked || isHeld));
    const seat = turn ? s.actor : s.viewer;
    const bounty = s.config.bountyPerRound * item.age;
    const status = !turn ? ''
      : isHeld ? '<div class="play-status good">Holding — place it on the board</div>'
        : blocked ? `<div class="play-status bad">${blocked}</div>` : '';
    return `<div class="play-card ${isHeld ? 'held' : ''} ${clickable ? 'clickable' : ''} ${turn && blocked && !isHeld ? 'blocked' : ''}" data-card="${slot}"${
      clickable ? ' role="button" tabindex="0"' : ''}>
      <div class="play-head">${key}<b class="play-name">${escapeHtml(def.name)}</b>
        <span class="play-type"><i style="background:${TYPE_COLOURS[def.type]}"></i>${TYPE_NAMES[def.type]}</span></div>
      <div class="play-body">
        <div class="play-shape">${shapeSvg(look, TYPE_COLOURS[def.type]!, 13)}</div>
        <div class="play-facts">
          <div><b>${def.points} pts</b> · ${def.cells.length} cells · ${def.hatches.length} hatch${def.hatches.length > 1 ? 'es' : ''}</div>
          ${def.icons ? `<div>${iconsText(def.icons)}</div>` : ''}
          <div class="dim">Sealed: ${sealBonus(def.type, s.config, def, look.exhaust.length)}</div>
          ${item.age ? `<div class="good">+${bounty} bounty (unsold ${item.age} round${item.age > 1 ? 's' : ''})</div>` : ''}
        </div>
      </div>
      ${s.view.phase === 1 ? prices(s, slot, seat) : ''}
      ${picker}${status}
    </div>`;
  }

  function tubes(s: Snapshot): string {
    const me = s.view.players[s.actor]!;
    const held = selection.get().held;
    const cost = me.freeTubes > 0 ? `free (${me.freeTubes} left)` : `costs ${s.config.tubeCost}`;
    return `<div class="play-tubes">${([0, 1, 2] as const).map((shape) => {
      const isHeld = held?.kind === 'tube' && held.shape === shape;
      const blocked = tubeBlocked(s, shape);
      return `<button data-tube="${shape}" class="${isHeld ? 'held' : ''}" ${blocked && !isHeld ? 'disabled' : ''}>
        ${shapeSvg(oriented(TUBES[shape]!, 0), TUBE_COLOUR, 10)}
        <span>${TUBE_NAMES[shape]} <kbd>${6 + shape}</kbd></span>
        <small class="${blocked ? 'bad' : 'dim'}">${blocked || cost}</small></button>`;
    }).join('')}</div>`;
  }

  function holding(s: Snapshot): string {
    const { held, orientation } = selection.get();
    if (!held || (held.kind === 'module' && !s.view.shelf[held.slot])) return '';
    const shape = shapeFor(s, held);
    const turned = canonical(shape, orientation);
    const spots = movesFor(s, held).filter((a) => actionOrientation(a) === turned).length;
    const label = held.kind === 'tube' ? TUBE_NAMES[held.shape] : escapeHtml(s.config.modules[s.view.shelf[held.slot]!.module]!.name);
    const colour = held.kind === 'tube' ? TUBE_COLOUR : TYPE_COLOURS[s.config.modules[s.view.shelf[held.slot]!.module]!.type]!;
    return `<div class="play-holding">
      <div class="play-shape">${shapeSvg(oriented(shape, orientation), colour, 11)}</div>
      <div><b>${label}</b>
        <div class="${spots ? 'dim' : 'bad'}">${spots ? `${spots} spot${spots > 1 ? 's' : ''} this way` : 'No spot this way: rotate or flip'}</div>
        <button data-do="rotate">Rotate <kbd>R</kbd></button>
        <button data-do="flip">Flip <kbd>F</kbd></button>
        <button data-do="drop">Put back <kbd>Esc</kbd></button>
      </div>
    </div>`;
  }

  function actions(s: Snapshot): string {
    if (s.waiting === 'tags') {
      return `<div class="play-bar">
        <p class="dim">A rival who buys pays you the highest rival tag. When you buy, you pay your own tag to the bank.
          You have <b>${s.view.players[s.actor]!.coins}</b> coins.</p>
        <p class="dim">Click rooms from dearest to cheapest (keys <kbd>1</kbd>–<kbd>5</kbd>), or press a number on a card. Faded numbers are filled in for you.</p>
        <div class="play-row">
          <button class="primary" data-do="confirm">Confirm prices <kbd>Enter</kbd></button>
          <button data-do="reset" ${tagging.fixed.size ? '' : 'disabled'}>Reset</button>
        </div></div>`;
    }
    if (s.waiting === 'bot') return `<div class="play-bar dim">${who(s, s.actor)} is playing. Controls return on your turn.</div>`;
    if (s.waiting === 'over') return '<div class="play-bar"><button class="primary" data-do="quit">New game</button></div>';
    if (s.waiting !== 'turn') return '';
    const me = s.view.players[s.actor]!;
    const mayScavenge = s.legal.includes(SCAVENGE);
    const mayEnd = s.legal.includes(END_TURN);
    return `<div class="play-bar">
      <div class="play-coins">You have <b>${me.coins}</b> coins${me.freeTubes ? ` · <b>${me.freeTubes}</b> free tube${me.freeTubes > 1 ? 's' : ''}` : ''}</div>
      ${holding(s)}
      ${tubes(s)}
      <div class="play-row">
        <button data-do="scavenge" ${mayScavenge ? '' : 'disabled title="Action already used"'}>Scavenge +${s.config.scavengeCoins} <kbd>S</kbd></button>
        <button data-do="end" class="${mayEnd && !mayScavenge ? 'primary' : ''}" ${
          mayEnd ? '' : 'disabled title="Build or scavenge first"'}>End turn <kbd>E</kbd></button>
        <button data-do="undo" ${s.canUndo ? '' : 'disabled'}>Undo <kbd>U</kbd></button>
      </div></div>`;
  }

  function render(): void {
    const s = snap();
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
    el.innerHTML = `${banner(s)}
      <div class="play-shelf">${SLOTS.map((slot) => card(s, slot, tags)).join('')}
        <div class="play-legend dim">White bar: hatch. Red ✕: exhaust, stays empty.</div></div>
      ${actions(s)}`;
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
