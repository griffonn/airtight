/**
 * Effects over the whole table: flying pictures and coins, banners, sparks. They live in an overlay of their own, which the
 * parts' redraws leave alone, and none of them takes a click.
 */
import './fx.css';
import { canonical, oriented } from '../core/geometry.ts';
import { escapeHtml, SEAT_COLOURS, TYPE_COLOURS } from '../core/text.ts';
import type { Snapshot } from '../core/types.ts';
import type { UI } from '../core/ui.ts';
import { coinMark, contractMark, sealIcon } from '../marks/index.ts';
import { events, type GameEvent } from './events.ts';
import { animate, COIN_MS, EASE_SPRING, FLY_MS, motionOk } from './motion.ts';

type Of<K extends GameEvent['kind']> = Extract<GameEvent, { kind: K }>;
interface Point { readonly x: number; readonly y: number }
/** A shelf picture as it was before the redraw that removes it. */
interface Card { readonly rect: DOMRect; readonly copy: Element }

const PARTS = '.play-banner, .board-strip, .play-bar, .board-main, .play-shelf, #info';
const MAX_COINS = 5;
/** Enough for a busy moment; beyond that, as when a hidden tab wakes up, new effects are dropped. */
const MAX_NODES = 120;

/** The rectangle of an element, if any of it is on screen. */
function rectOf(el: Element | null | undefined): DOMRect | null {
  const r = el?.getBoundingClientRect();
  return r && r.width && r.height && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight ? r : null;
}
const middle = (r: DOMRect): Point => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const at = (p: Point, extra = '') => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) ${extra}`;

/**
 * Call before the parts subscribe to the game, and what it returns after they have: the first listener measures the old
 * screen, the second plays on the new one. That returns the cleanup.
 */
export function mountFx(root: HTMLElement, ui: UI): () => () => void {
  const { game, selection } = ui;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  let before: Snapshot = game.snapshot();
  let pending: readonly GameEvent[] = [];
  const cards = new Map<number, Card>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const frames = new Set<number>();

  const anchor = (name: string) => root.querySelector(`[data-fx="${name}"]`);

  function later(ms: number, run: () => void): void {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }

  /** Adds an element that goes away after `ms`. */
  function add(className: string, html: string, ms: number): HTMLElement | null {
    if (layer.childElementCount >= MAX_NODES) return null;
    const el = document.createElement('div');
    el.className = className;
    el.innerHTML = html;
    layer.append(el);
    later(ms, () => el.remove());
    return el;
  }

  function measure(): void {
    const after = game.snapshot();
    const list = events(before, after);
    if (before.waiting !== 'turn' && motionOk()) {
      for (const e of list) {
        if (e.kind !== 'room') continue;
        const picture = root.querySelector(`[data-card="${e.slot}"] .play-picture`);
        const image = picture?.querySelector('.piece-image');
        // The drawing is smaller than its box.
        const rect = rectOf(image);
        if (image && rect) cards.set(e.slot, { rect, copy: image.cloneNode(true) as Element });
      }
    }
    before = after;
    pending = [...pending, ...list];
  }

  function fly(e: Of<'room'>, card: Card): void {
    const snap = game.snapshot();
    // Anchors belong to the station on screen.
    if ((selection.get().station ?? snap.shown) !== e.seat) return;
    const to = rectOf(anchor(`piece:${e.piece}`));
    if (!to) return;
    const piece = snap.view.players[e.seat]!.pieces[e.piece]!;
    const def = snap.config.modules[piece.def]!;
    // The shelf lays tall rooms down; in flight it turns to stand as it will be built.
    const lying = oriented(def, 0).height > oriented(def, 0).width ? canonical(def, 1) : 0;
    const turn = (((piece.orientation % 4) - (lying % 4) + 4) % 4) * 90;
    const angle = turn === 270 ? -90 : turn;
    const sideways = Math.abs(angle) === 90;
    const { rect } = card;
    const scale = Math.min(to.width / (sideways ? rect.height : rect.width), to.height / (sideways ? rect.width : rect.height));
    const el = add('fx-fly', '', FLY_MS + 60);
    if (!el) return;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.setProperty('--seat', SEAT_COLOURS[e.seat]!);
    card.copy.removeAttribute('style');
    el.append(card.copy);
    const a = middle(rect);
    const b = middle(to);
    const top = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - Math.min(90, Math.hypot(b.x - a.x, b.y - a.y) / 5) };
    animate(el, [
      { transform: at(a, 'rotate(0deg) scale(1)') },
      { transform: at(top, `rotate(${angle / 2}deg) scale(${Math.max(1, (1 + scale) / 2) * 1.08})`), offset: 0.45 },
      { transform: at(b, `rotate(${angle}deg) scale(${scale})`) },
    ], { duration: FLY_MS, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
  }

  function coins(list: readonly Of<'coins'>[], room: Of<'room'> | undefined): void {
    if (!motionOk()) return;
    list.forEach((e, n) => {
      const counter = (seat: number) => rectOf(anchor(`coins:${seat}`));
      // The bank is the shelf card a room came from, else the scavenge button.
      const bank = (room && (e.from === room.seat || e.to === room.seat)
        ? rectOf(root.querySelector(`[data-card="${room.slot}"]`)) : null) ?? rectOf(root.querySelector('[data-do="scavenge"]'));
      let from = e.from < 0 ? bank : counter(e.from);
      let to = e.to < 0 ? bank : counter(e.to);
      const own = counter(e.from < 0 ? e.to : e.from);
      if (!own) return;
      // Without a bank on screen the coins rise out of the counter, or sink into it.
      const below = new DOMRect(own.x, own.y + 44, own.width, own.height);
      from ??= e.from < 0 ? below : null;
      to ??= e.to < 0 ? below : null;
      if (!from || !to) return;
      const a = middle(from);
      const b = middle(to);
      const count = Math.min(MAX_COINS, e.amount);
      for (let i = 0; i < count; i++) {
        const delay = n * 70 + i * 60;
        const duration = Math.max(250, COIN_MS - 150);
        const el = add('fx-coin', coinMark({ size: 14, hidden: true }), delay + duration + 60);
        if (!el) return;
        const jitter = (i - (count - 1) / 2) * 7;
        const hop = { x: (a.x + b.x) / 2 + jitter, y: Math.min(a.y, b.y) - 36 - Math.abs(jitter) };
        animate(el, [
          { transform: at(a, 'scale(.5)'), opacity: 0 },
          { transform: at(a, 'scale(1)'), opacity: 1, offset: 0.08 },
          { transform: at(hop, 'scale(1.25)'), opacity: 1, offset: 0.5 },
          { transform: at(b, 'scale(.8)'), opacity: .9 },
        ], { duration, delay, easing: 'ease-in-out', fill: 'both' });
      }
    });
  }

  function banner(e: Of<'round'>): void {
    layer.querySelector('.fx-banner')?.remove();
    const el = add(`fx-banner${e.last ? ' last' : ''}`, `<span>${e.last ? 'Last round' : `Round ${e.round + 1}`}</span>`, 1300);
    if (!el) return;
    animate(el, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1300, easing: 'linear' });
    animate(el.firstElementChild, [
      { transform: 'translateX(-40vw)' }, { transform: 'translateX(-1.5vw)', offset: 0.25 },
      { transform: 'translateX(1.5vw)', offset: 0.75 }, { transform: 'translateX(40vw)' },
    ], { duration: 1300, easing: 'linear' });
  }

  /** Small dots bursting from a point. */
  function sparks(p: Point, colour: string, count: number, reach: number): void {
    if (!motionOk()) return;
    for (let i = 0; i < count; i++) {
      const el = add('fx-spark', '', 650);
      if (!el) return;
      el.style.background = i % 3 ? colour : '#fff';
      const angle = ((i + Math.random() * .6) / count) * Math.PI * 2;
      const far = reach * (.6 + Math.random() * .6);
      animate(el, [
        { transform: at(p, 'scale(1)'), opacity: 1 },
        { transform: at({ x: p.x + Math.cos(angle) * far, y: p.y + Math.sin(angle) * far }, 'scale(.2)'), opacity: 0 },
      ], { duration: 400 + Math.random() * 220, fill: 'forwards' });
    }
  }

  function toast(e: Of<'contract'>, index: number): void {
    const name = escapeHtml(game.snapshot().setup.seats[e.seat]!.name);
    const el = add('fx-toast', `${contractMark({ size: 22, hidden: true })}<b style="color:${SEAT_COLOURS[e.seat]}">${name}</b><strong>+${e.points}</strong>`, 2600);
    if (!el) return;
    el.style.setProperty('--seat', SEAT_COLOURS[e.seat]!);
    el.style.top = `${18 + index * 52}px`;
    animate(el, [
      { transform: 'translate(-50%, -30px) scale(.8)', opacity: 0 },
      { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.14, easing: 'linear' },
      { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.85 },
      { transform: 'translate(-50%, -14px) scale(.96)', opacity: 0 },
    ], { duration: 2600, easing: EASE_SPRING });
    const r = rectOf(el);
    if (r) sparks(middle(r), SEAT_COLOURS[e.seat]!, 14, 90);
    const row = rectOf(anchor(`contract:${e.contract}`));
    if (row) sparks(middle(row), SEAT_COLOURS[e.seat]!, 10, 50);
  }

  function seal(e: Of<'sealed'>): void {
    const snap = game.snapshot();
    if ((selection.get().station ?? snap.shown) !== e.seat) return;
    const r = rectOf(anchor(`piece:${e.piece}`));
    if (!r || !motionOk()) return;
    const p = middle(r);
    const colour = TYPE_COLOURS[e.type]!;
    const size = Math.max(r.width, r.height);
    const ring = add('fx-ring', '', 700);
    if (ring) {
      ring.style.width = ring.style.height = `${size}px`;
      ring.style.setProperty('--colour', colour);
      animate(ring, [{ transform: at(p, 'scale(.4)'), opacity: 1 }, { transform: at(p, 'scale(1.7)'), opacity: 0 }], { duration: 650, fill: 'forwards' });
    }
    sparks(p, colour, 12, size * .8);
    const icon = add('fx-bonus', sealIcon(e.type, { size: 26, hidden: true }), 1300);
    animate(icon, [
      { transform: at(p, 'scale(0)'), opacity: 0 },
      { transform: at(p, 'scale(1.2)'), opacity: 1, offset: 0.25 },
      { transform: at({ x: p.x, y: p.y - 8 }, 'scale(1)'), opacity: 1, offset: 0.7 },
      { transform: at({ x: p.x, y: p.y - 44 }, 'scale(.9)'), opacity: 0 },
    ], { duration: 1300 });
  }

  /** One soft glow round the screen's edge. */
  function pulse(seat: number): void {
    const el = add('fx-pulse', '', 900);
    el?.style.setProperty('--seat', SEAT_COLOURS[seat]!);
    animate(el, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out' });
  }

  function confetti(colours: readonly string[]): void {
    if (!motionOk() || layer.querySelector('canvas')) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'fx-confetti';
    // The score dialog is in the top layer; only something inside it can be above it.
    const dialog = root.querySelector<HTMLDialogElement>('dialog[open]');
    (dialog ?? layer).append(canvas);
    const w = canvas.width = innerWidth;
    const h = canvas.height = innerHeight;
    const ctx = canvas.getContext('2d')!;
    const bits = Array.from({ length: Math.min(160, Math.round(w / 6)) }, (_, i) => ({
      x: Math.random() * w, y: -Math.random() * h * .6 - 10, vx: (Math.random() - .5) * 90, vy: 220 + Math.random() * 240,
      spin: 4 + Math.random() * 8, phase: Math.random() * 6, size: 5 + Math.random() * 6,
      colour: i % 5 === 4 ? '#fff' : colours[i % colours.length]!,
    }));
    const length = 2800;
    let start = 0;
    const draw = (now: number) => {
      frames.clear();
      start ||= now;
      const t = (now - start) / 1000;
      if (t * 1000 > length || !canvas.isConnected) {
        canvas.remove();
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.min(1, (length / 1000 - t) * 1.6);
      for (const b of bits) {
        const angle = b.phase + t * b.spin;
        ctx.save();
        ctx.translate(b.x + b.vx * t + Math.sin(angle / 2) * 12, b.y + b.vy * t);
        ctx.rotate(angle / 3);
        ctx.fillStyle = b.colour;
        ctx.fillRect(-b.size / 2, -b.size / 4 * Math.cos(angle), b.size, b.size / 2 * Math.cos(angle));
        ctx.restore();
      }
      frames.add(requestAnimationFrame(draw));
    };
    frames.add(requestAnimationFrame(draw));
  }

  function play(): void {
    const list = pending;
    pending = [];
    const snap = game.snapshot();
    const rooms = list.filter((e): e is Of<'room'> => e.kind === 'room');
    for (const e of rooms) {
      const card = cards.get(e.slot);
      if (card) fly(e, card);
    }
    cards.clear();
    // Not worth showing to nobody, and a hidden tab runs no animations anyway.
    if (document.hidden) return;
    coins(list.filter((e): e is Of<'coins'> => e.kind === 'coins'), rooms.length === 1 ? rooms[0] : undefined);
    let toasts = layer.querySelectorAll('.fx-toast').length;
    for (const e of list) {
      // A station is sealed once the rival's picture has arrived.
      if (e.kind === 'sealed') later(rooms.some((r) => r.seat === e.seat) && snap.waiting !== 'turn' ? FLY_MS : 0, () => seal(e));
      else if (e.kind === 'contract') toast(e, toasts++);
      else if (e.kind === 'round') banner(e);
      else if (e.kind === 'turn' && snap.waiting === 'turn') pulse(e.seat);
      else if (e.kind === 'over') {
        const best = Math.max(...snap.scores.map((s) => s.total));
        confetti(snap.scores.flatMap((s, seat) => (s.total === best ? [SEAT_COLOURS[seat]!] : [])));
      }
    }
  }

  const offMeasure = game.subscribe(measure);
  return () => {
    const offPlay = game.subscribe(play);
    document.body.append(layer);
    // The table comes in piece by piece, once. Not under the handoff screen, which a transformed parent would confine.
    if (!root.querySelector('.play-handoff')) {
      root.querySelectorAll(PARTS).forEach((part, i) => animate(part,
        [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: i * 60, fill: 'backwards' }));
    }
    return () => {
      offMeasure();
      offPlay();
      for (const timer of timers) clearTimeout(timer);
      for (const frame of frames) cancelAnimationFrame(frame);
      root.querySelector('.fx-confetti')?.remove();
      layer.remove();
    };
  };
}
