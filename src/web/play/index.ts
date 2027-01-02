/** What to do now, the shelf, price tags, turn actions and the handoff screen; style.css places the parts. */
import './play.css';
import { actionKind, actionOrientation, actionSlot, END_TURN, SCAVENGE } from '../../engine/actions.ts';
import { ActionKind, type ModuleDef, type TubeShape } from '../../engine/types.ts';
import { TUBES } from '../../engine/pieces.ts';
import { pictureKey } from '../art/choose.ts';
import { canonical, oriented, type Oriented } from '../core/geometry.ts';
import { escapeHtml, iconsText, SEAT_COLOURS, sealBonus, sealShort, TUBE_NAMES, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import type { Held, Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { events } from '../fx/events.ts';
import { animate, countTo, EASE_SPRING, motionOk } from '../fx/motion.ts';
import { bountyMark, coinMark, sealIcon } from '../marks/index.ts';
import { patchChildren } from './patch.ts';
import { pieceImage } from './picture.ts';
import { emptyTagging, pick, setTag, tagsOf, undoPick, type Tagging } from './tagging.ts';

const SLOTS = [0, 1, 2, 3, 4];
/** The most pixels a cell takes on the shelf. */
const ROOM_CELL = 60;
const TUBE_CELL = 30;

const svg = (d: string) => `<svg class="play-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const DECK_ICON = svg('M5 2h9v10M2 5h9v9H2z');
const UNDO_ICON = svg('M6 2 2.5 5.5 6 9M3 5.5h6.5a4 4 0 0 1 0 8H6');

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

  /** The one line of what to do now; empty while others act, which the title says. */
  function instruction(s: Snapshot): string {
    const { waiting, view } = s;
    if (waiting === 'over') {
      const best = Math.max(...s.scores.map((x) => x.total));
      const won = s.setup.seats.flatMap((seat, i) => (s.scores[i]!.total === best ? [escapeHtml(seat.name)] : []));
      return `${won.join(' and ')} won with ${best} points.`;
    }
    if (waiting === 'tags') return `${touch() ? 'Tap' : 'Click'} rooms dearest first, or pick numbers.`;
    if (waiting !== 'turn') return '';
    if (selection.get().held) return touch() ? 'Tap a shaded spot, then tap again.' : 'Click a shaded spot to place it.';
    if (view.actionsLeft > 0) return view.mayEndTurn ? 'Extra action, or end your turn.' : 'Build, buy a corridor, or scavenge.';
    const tubes = ([0, 1, 2] as const).some((shape) => !tubeBlocked(s, shape));
    return tubes ? 'Add a corridor, or end your turn.' : 'End your turn.';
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
      return `<li class="${done ? 'done' : ''} ${now ? 'now' : ''}" style="--seat:${SEAT_COLOURS[seat]}" title="${rooms(s, seat)} rooms"><i></i>${name(s, seat)}</li>`;
    }).join('');
    const deck = `${view.deckLeft} rooms left in the deck`;
    const line = instruction(s);
    return `<header class="play-banner">
      <div class="play-round"><span>Round ${view.round + 1}</span>
        <span role="img" aria-label="${deck}" title="${deck}">${DECK_ICON}${view.deckLeft}</span>${
        view.lastRound ? '<b class="play-last">Last round</b>' : ''}</div>
      <h2 aria-live="polite">${title}</h2>
      <ol class="play-order" aria-label="Turn order" title="Turn order: fewest rooms first; of equals, whoever went later last round." ${
        waiting === 'over' ? 'hidden' : ''}>${order}</ol>
      <p class="play-now" ${line ? '' : 'hidden'}>${line}</p>
    </header>`;
  }

  /** What the room costs `seat`, and every player's tag. */
  function prices(s: Snapshot, slot: number, seat: number): string {
    const price = game.price(slot, seat);
    if (!price) return '';
    const chips = s.view.tags.map((tags, i) => {
      const paid = i === price.owner;
      return `<span class="play-chip ${paid ? 'top' : ''}" style="--seat:${SEAT_COLOURS[i]}" title="${name(s, i)} tagged ${tags![slot]}${
        paid ? ', and gets paid' : ''}">${tags![slot]}</span>`;
    }).join('');
    const sum = `${price.rival} to ${name(s, price.owner)} + ${price.own} to the bank${price.bounty ? ` − ${price.bounty} bounty` : ''}`;
    const total = price.net < 0 ? `+${-price.net}` : `${price.net}`;
    const short = price.net - s.view.players[seat]!.coins;
    // With one human it can only be them.
    const forWhom = s.waiting === 'turn' || seat === s.you || s.setup.seats.filter((x) => x.kind === 'human').length === 1
      ? '' : `<span class="dim">for ${name(s, seat)}</span>`;
    const title = `${price.net < 0 ? `Earns ${-price.net}` : `Costs ${price.net}`} coins: ${sum}${price.affordable ? '' : `. ${short} short`}`;
    return `<div class="play-price">
      <span class="play-sum" role="img" aria-label="${title}" title="${title}">${coinMark({ hidden: true, title })}<b class="play-cost ${
        price.net < 0 ? 'good' : price.affordable ? '' : 'bad'}" data-key="${total}">${total}</b>${
        price.affordable ? '' : `<span class="bad">${short} short</span>`}${forWhom}</span>
      <span class="play-chips">${chips}</span></div>`;
  }

  function card(s: Snapshot, slot: number, tags: number[] | null): string {
    const item = s.view.shelf[slot];
    const picker = tags === null ? '' : `<div class="play-tags" role="group" aria-label="Price tag for slot ${slot + 1}">${
      [1, 2, 3, 4, 5].map((t) => `<button data-tag="${t}" data-slot="${slot}" class="${
        tags[slot] === t ? (tagging.fixed.has(slot) ? 'chosen' : 'auto') : ''}" aria-pressed="${tags[slot] === t}">${t}</button>`).join('')
    }</div>`;
    if (!item) {
      return `<div class="play-card empty" data-card="${slot}" aria-label="Empty slot"${
        tags ? ' title="Empty slot: its tag does nothing"' : ''}>${picker}</div>`;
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
    const seal = `If airtight (every hatch connected): ${sealBonus(def.type, s.config, def, look.exhaust.length)}`;
    const gift = `+${bounty} bounty: coins for the buyer`;
    // Why not, where the price line doesn't already say so.
    const noSpot = turn && !isHeld && blocked === 'No legal spot on your station'
      ? `<span class="play-fact bad" title="${blocked}">No spot</span>` : '';
    return `<div class="play-card ${isHeld ? 'held' : ''} ${clickable ? 'clickable' : ''} ${turn && blocked && !isHeld ? 'blocked' : ''}" data-card="${slot}" style="--type:${
      TYPE_COLOURS[def.type]}"${clickable ? ' role="button" tabindex="0"' : ''}>
      <div class="play-head" title="${escapeHtml(def.name)}"><kbd>${slot + 1}</kbd><b class="play-name">${escapeHtml(def.name)}</b></div>
      <div class="play-picture" role="img" aria-label="${facts}" title="${facts}">${
        pieceImage(pictureKey({ kind: 'module', def: item.module, orientation }, s.config.modules), look, ROOM_CELL)}</div>
      <div class="play-facts">
        <span class="play-fact" title="${seal}" aria-label="${seal}">${sealIcon(def.type, { hidden: true, title: seal })}${
          sealShort(def.type, s.config, look.exhaust.length)}</span>
        ${item.age && s.waiting !== 'over' ? `<span class="play-fact good" title="${gift}" aria-label="${gift}">${
          bountyMark({ hidden: true, title: gift })}+${bounty}</span>` : ''}${noSpot}
      </div>
      ${s.view.phase === 1 ? prices(s, slot, seat) : ''}${picker}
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
    const cost = me.freeTubes > 0 ? `free (${me.freeTubes} left)`
      : `${s.config.tubeCost} coins${s.config.tubeTakesAction ? ' and your action' : ''}`;
    const blocked = ([0, 1, 2] as const).map((shape) => tubeBlocked(s, shape));
    // One reason for all three is said once, in the heading.
    const shared = blocked[0] && blocked.every((b) => b === blocked[0]) ? blocked[0] : '';
    const why = shared === 'no legal spot' ? 'no spot' : shared === 'one corridor bought this turn' ? '1 a turn' : '';
    const title = `Corridors: ${shared || cost}`;
    return `<div class="play-card play-tube-card" role="group" aria-label="${title}">
      <div class="play-tube-head" title="${title}">${me.freeTubes > 0 ? `<b>free ×${me.freeTubes}</b>`
        : `<b class="${shared.startsWith('needs') ? 'bad' : ''}">${coinMark({ hidden: true, title })}${s.config.tubeCost}</b>`}${
        why ? `<span class="dim">${why}</span>` : ''}</div>
      <div class="play-tubes">${([0, 1, 2] as const).map((shape) => {
        const isHeld = held?.kind === 'tube' && held.shape === shape;
        const label = `${TUBE_NAMES[shape]}: ${blocked[shape] || cost}`;
        return `<button data-tube="${shape}" class="${isHeld ? 'held' : ''}" ${blocked[shape] && !isHeld ? 'disabled' : ''}
          title="${label}" aria-label="${label}">
          ${pieceImage(pictureKey({ kind: 'tube', def: shape, orientation: 0 }, s.config.modules), oriented(TUBES[shape]!, 0), TUBE_CELL)}<kbd>${
            6 + shape}</kbd></button>`;
      }).join('')}</div></div>`;
  }

  function coins(s: Snapshot, seat: number): string {
    const title = `You have ${s.view.players[seat]!.coins} coins`;
    return `<div class="play-coins" role="img" aria-label="${title}" title="${title}">${coinMark({ hidden: true, size: 22, title })}<b>${
      s.view.players[seat]!.coins}</b></div>`;
  }

  function actions(s: Snapshot): string {
    if (s.waiting === 'tags') {
      return `<div class="play-bar play-bar-tags">
        <div class="play-hint">${coins(s, s.actor)}<p title="If a rival buys a room, the highest rival price is paid to that rival. If you buy one, you also pay your own price to the bank. Use 1 to 5 once each.">High: earn more from rivals, pay more yourself.</p></div>
        <div class="play-row">
          <button class="primary" data-do="confirm">Confirm prices <kbd>Enter</kbd></button>
          <button data-do="reset" ${tagging.fixed.size ? '' : 'disabled'}>Reset</button>
        </div></div>`;
    }
    if (s.waiting === 'bot') return '';
    if (s.waiting === 'over') return `<div class="play-bar"><button class="primary" data-do="quit">${ui.online ? 'Leave' : 'New game'}</button></div>`;
    if (s.waiting !== 'turn') return '';
    const mayScavenge = s.legal.includes(SCAVENGE);
    const mayEnd = s.legal.includes(END_TURN);
    // While something is held, placing it is the thing to do.
    const endNow = mayEnd && !mayScavenge && !selection.get().held;
    const scavenge = `Scavenge: take ${s.config.scavengeCoins} coins`;
    return `<div class="play-bar play-bar-turn">
      ${coins(s, s.actor)}
      <button data-do="scavenge" ${mayScavenge ? `title="${scavenge}"` : 'disabled title="Action already used"'}>Scavenge <span class="play-gain">${
        coinMark({ hidden: true, title: scavenge })}+${s.config.scavengeCoins}</span> <kbd>S</kbd></button>
      <button data-do="end" class="${endNow ? 'primary' : ''}" ${
        mayEnd ? '' : 'disabled title="Build, buy a corridor or scavenge first"'}>End turn <kbd>E</kbd></button>
      <button class="play-undo" data-do="undo" aria-label="Undo" title="Undo (U)" ${s.canUndo ? '' : 'disabled'}>${UNDO_ICON}</button>
    </div>`;
  }

  function handoff(s: Snapshot): string {
    return `<div class="play-handoff" data-key="handoff"><div style="--seat:${SEAT_COLOURS[s.actor]}">
      <p class="dim">Round ${s.view.round + 1}</p>
      <h1>Pass to ${who(s, s.actor)}</h1>
      <p class="dim">Price tags are secret. Others, look away.</p>
      <button class="primary" data-do="ready">I am ${name(s, s.actor)}</button>
      <button class="play-leave" data-do="quit">Leave game</button>
    </div></div>`;
  }

  /** Where each room lay when the shelf was last drawn, to animate only what moved. */
  let laid = new Map<number, number>();
  let laidRound = -1;
  /** The tags have just been revealed and have not been shown yet. */
  let reveal = false;

  const cardAt = (slot: number) => el.querySelector<HTMLElement>(`.play-shelf > [data-card="${slot}"]`);

  /** A card whose room has gone fades from its place; its picture is flying to a station. */
  function fadeOut(s: Snapshot): void {
    if (s.view.round !== laidRound) return;
    const left = new Set(s.view.shelf.map((item) => item?.module));
    for (const [module, slot] of laid) {
      const old = !left.has(module) && !s.view.shelf[slot] ? cardAt(slot) : null;
      if (!old || !motionOk()) continue;
      const { left: x, top: y, width, height } = old.getBoundingClientRect();
      const ghost = old.cloneNode(true) as HTMLElement;
      ghost.removeAttribute('data-card');
      ghost.removeAttribute('role');
      ghost.removeAttribute('tabindex');
      ghost.setAttribute('aria-hidden', 'true');
      // So that a redraw never turns the ghost into another part.
      ghost.setAttribute('data-key', 'ghost');
      ghost.classList.add('play-ghost');
      Object.assign(ghost.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
      // After render, which would take it out again.
      queueMicrotask(() => {
        el.append(ghost);
        const fade = animate(ghost, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.92)' }], { duration: 300, fill: 'forwards' })!;
        fade.onfinish = fade.oncancel = () => ghost.remove();
      });
    }
  }

  /** Deals new rooms in, and slides the ones that moved. */
  function deal(s: Snapshot): void {
    const round = s.view.round !== laidRound;
    const next = new Map<number, number>();
    let dealt = 0;
    s.view.shelf.forEach((item, slot) => {
      if (!item) return;
      next.set(item.module, slot);
      const was = laid.get(item.module);
      if (was === undefined) {
        animate(cardAt(slot), round
          ? [{ opacity: 0, transform: 'translate(40px, -14px) rotate(4deg) scale(.9)' }, { opacity: 1, transform: 'none' }]
          : [{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: dealt++ * 90, fill: 'backwards' });
      } else if (was !== slot) {
        const from = cardAt(was)!.offsetLeft - cardAt(slot)!.offsetLeft;
        animate(cardAt(slot), [{ transform: `translateX(${from}px)` }, { transform: 'none' }], { duration: 400 });
      }
    });
    laid = next;
    laidRound = s.view.round;
  }

  /** Tags flip in card by card, the one who gets paid last; the price counts in. */
  function showReveal(s: Snapshot): void {
    SLOTS.forEach((slot) => {
      const at = cardAt(slot);
      const delay = slot * 80;
      const chips = at?.querySelectorAll<HTMLElement>('.play-chip') ?? [];
      chips.forEach((chip) => {
        const paid = chip.classList.contains('top');
        animate(chip, [{ opacity: 0, transform: `rotateY(90deg) scale(${paid ? 1.7 : 1})` }, { opacity: 1, transform: 'none' }],
          { duration: paid ? 380 : 260, delay: delay + (paid ? 220 : 0), fill: 'backwards', ...(paid && { easing: EASE_SPRING }) });
      });
      const cost = at?.querySelector<HTMLElement>('.play-cost');
      const price = game.price(slot, s.waiting === 'turn' ? s.actor : s.viewer);
      if (!cost || !price) return;
      animate(cost, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }],
        { duration: 300, delay: delay + 250, fill: 'backwards' });
      if (price.net > 0) countTo(cost, 0, price.net, delay + 250, 350);
    });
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
      const fresh = !el.querySelector('.play-handoff');
      patchChildren(el, handoff(s));
      if (fresh) animate(el.querySelector('.play-handoff > div'), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
      return;
    }
    const tags = s.waiting === 'tags' ? tagsOf(tagging, occupied(s)) : null;
    const title = el.querySelector('.play-banner h2')?.innerHTML;
    const line = el.querySelector('.play-now')?.innerHTML;
    const couldEnd = el.querySelector('[data-do=end]')?.classList.contains('primary');
    fadeOut(s);
    // Patched, not rebuilt: focus, scrolling, hover and running animations stay.
    patchChildren(el, `${banner(s)}
      <div class="play-shelf">${SLOTS.map((slot) => card(s, slot, tags)).join('')}${tubes(s)}</div>
      ${actions(s)}`);
    // On a phone the shelf scrolls sideways; a new round starts at its first room.
    if (startsTagging) el.querySelector('.play-shelf')!.scrollLeft = 0;

    const slide = [{ opacity: 0, transform: 'translateX(-18px)' }, { opacity: 1, transform: 'none' }];
    const heading = el.querySelector('.play-banner h2')!;
    if (heading.innerHTML !== title) animate(heading, slide, { duration: 250 });
    const now = el.querySelector('.play-now')!;
    if (now.innerHTML !== line) animate(now, slide, { duration: 250, delay: 60, fill: 'backwards' });
    const end = el.querySelector('[data-do=end].primary');
    if (end && !couldEnd) animate(end, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)', filter: 'brightness(1.25)' }, { transform: 'scale(1)' }], { duration: 550, delay: 150 });
    deal(s);
    if (reveal) showReveal(s);
    reveal = false;
  }

  function tag(change: (t: Tagging, o: boolean[]) => Tagging, pressed?: { slot: number; tag?: number }): void {
    const filled = occupied(snap());
    const before = tagsOf(tagging, filled);
    tagging = change(tagging, filled);
    render();
    tagsOf(tagging, filled).forEach((value, slot) => {
      const own = pressed?.slot === slot;
      if (value === before[slot] && !own) return;
      const button = el.querySelector(`[data-tag="${own && pressed.tag ? pressed.tag : value}"][data-slot="${slot}"]`);
      if (own) animate(button, [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 300, easing: EASE_SPRING });
      else animate(button, [{ opacity: .2 }, { opacity: 1 }], { duration: 350 });
    });
  }

  /** A click on a card or its number key. */
  function chooseCard(slot: number): void {
    const s = snap();
    if (!s.view.shelf[slot]) return;
    if (s.waiting === 'tags') tag((t) => pick(t, slot), { slot });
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
    if (value) tag((t, o) => setTag(t, o, Number(slot), Number(value)), { slot: Number(slot), tag: Number(value) });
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

  let last = snap();
  el.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  const unsubscribe = [
    game.subscribe(() => {
      // Put back what can no longer be placed, e.g. a room just built.
      const s = snap();
      reveal ||= events(last, s).some((e) => e.kind === 'reveal');
      last = s;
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
