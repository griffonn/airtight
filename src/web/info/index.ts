/** Right column: players, contracts and demand, with the log behind a button; also the final score overlay. */
import './info.css';
import { CONTRACT_TEXT, escapeHtml, SCORE_PARTS, SEAT_COLOURS, TYPE_NAMES } from '../core/text.ts';
import type { LogEntry, Snapshot } from '../core/types.ts';
import type { Config } from '../../engine/types.ts';
import type { Mount } from '../core/ui.ts';
import { events } from '../fx/events.ts';
import { animate, COIN_MS, countTo, EASE_SPRING } from '../fx/motion.ts';
import {
  bountyMark, coinMark, contractMark, demandMark, scoreMark, sealIcon, tomatoMark, tubeMark, typeIcon,
} from '../marks/index.ts';
import { showHelp } from './help.ts';
import { roomsOf, type Rooms } from './model.ts';
import { showOver, winners } from './over.ts';
import { requestRematch } from './setup.ts';

const swatch = (seat: number) => `<span class="swatch" style="background:${SEAT_COLOURS[seat]}"></span>`;

const svg = (path: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
const ICONS = {
  log: svg('M3 4h3v3H3zM9 4h12v3H9zM3 10.500h3v3H3zM9 10.500h12v3H9zM3 17h3v3H3zM9 17h12v3H9z'),
  scores: svg('M3 11h5v10H3zM9.500 3h5v18h-5zM16 8h5v13h-5z'),
  leave: svg('M4 3h10v5h-3V6H7v12h4v-2h3v5H4zM15 7l6 5-6 5v-3.500H9v-3h6z'),
};
const icon = (act: string, label: string, content: string, more = '') =>
  `<button class="icon" data-act="${act}" title="${label}" aria-label="${label}"${more}>${content}</button>`;

/** The log's entry with marks beside the room type, sealing bonus, bounty and contract it names. */
function entryHtml({ text }: LogEntry, config: Config): string {
  let html = escapeHtml(text);
  html = html.replace(new RegExp(`\\((${TYPE_NAMES.join('|')})\\)`), (_, name: string) =>
    `(${typeIcon(TYPE_NAMES.findIndex((n) => n === name), { size: 12, hidden: true })} ${name})`);
  const sealed = /^sealed (.*) airtight$/.exec(text)?.[1];
  const def = sealed === undefined ? undefined : config.modules.find((m) => m.name === sealed);
  if (def) html = `${sealIcon(def.type, { size: 12 })} ${html}`;
  if (text.startsWith('completed a contract')) html = `${contractMark({ size: 12, hidden: true })} ${html}`;
  return html.replace(/(\d+) bounty/, `${bountyMark({ size: 12, hidden: true })} $1 bounty`);
}

/** `type:seat` for everyone who would score a demanded type now. */
function leaders(snap: Snapshot, rooms: readonly Rooms[]): string[] {
  return snap.demand.flatMap((type) => {
    const most = Math.max(1, ...rooms.map((r) => r.types[type]!));
    return rooms.flatMap((r, seat) => (r.types[type] === most ? [`${type}:${seat}`] : []));
  });
}

const roomsBySeat = (snap: Snapshot) => snap.view.players.map((_, seat) => roomsOf(snap, seat));

export const mountInfo: Mount = (el, ui) => {
  const { game, selection } = ui;
  el.innerHTML = `<div class="info">
    <div class="bar">
      ${icon('help', 'How to play', '<b aria-hidden="true">?</b>')}
      ${icon('log', 'Log', ICONS.log, ' aria-expanded="false"')}
      ${icon('scores', 'Scores', ICONS.scores, ' hidden')}
      ${icon('quit', 'New / quit', ICONS.leave)}
    </div>
    <div class="top">
      <div class="roster"><div class="frame" aria-hidden="true" hidden></div><div class="players"></div></div>
      <div class="goals"></div>
    </div>
    <section class="drawer" aria-label="Log, newest first" hidden>
      <header><b>Log</b>${icon('log', 'Close the log', '✕')}</header>
      <div class="log"></div>
    </section>
  </div>`;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => el.querySelector<T>(sel)!;
  const root = q('.info');
  const drawer = q('.drawer');
  const logButton = q('.bar [data-act="log"]');
  /** Seats whose score breakdown is open. */
  const open = new Set<number>();
  const written = new Map<string, string>();
  let logLength = -1;
  let overShown = false;

  /** Replaces only what changed, so that scrolling and clicks survive other updates. */
  function write(sel: string, html: string): void {
    if (written.get(sel) === html) return;
    written.set(sel, html);
    q(sel).innerHTML = html;
  }

  function playerCard(snap: Snapshot, seat: number, rooms: Rooms, shown: number): string {
    const { view, actor } = snap;
    const player = view.players[seat]!;
    const score = snap.scores[seat]!;
    const { name, kind } = snap.setup.seats[seat]!;
    let state = '';
    if (view.phase === 0) state = snap.tagged[seat] ? 'Tags done' : '';
    else if (view.phase === 1) state = view.order.indexOf(seat) < view.order.indexOf(actor) ? 'Has played' : '';
    else state = winners(snap).includes(seat) ? 'Winner' : '';
    const parts = SCORE_PARTS.filter(([key]) => score[key] !== 0);
    return `<div class="card${seat === actor ? ' acting' : ''}${seat === shown ? ' shown' : ''}" style="--seat:${SEAT_COLOURS[seat]}">
      <button class="who" data-act="station" data-seat="${seat}" title="Show this station${kind === 'human' ? '' : ` (${kind} bot)`}"${
        seat === shown ? ' aria-current="true"' : ''}>
        <span class="name">${swatch(seat)}<b>${escapeHtml(name)}</b>${state
          ? `<span class="state" role="img" title="${state}" aria-label="${state}">${state === 'Winner' ? '★' : '✓'}</span>` : ''}</span>
        <span class="stats">
          <span title="Coins">${coinMark()} <b data-fx="coins:${seat}">${player.coins}</b></span>
          <span title="${rooms.airtight} airtight of ${rooms.count} room${rooms.count === 1 ? '' : 's'}"><i class="tick">✓</i> ${rooms.airtight}/${rooms.count}</span>
          ${player.tomatoes ? `<span title="Tomatoes, 1 point each">${tomatoMark()} ${player.tomatoes}</span>` : ''}
          ${player.freeTubes ? `<span title="Free corridors">${tubeMark({ title: 'Free corridors' })} ${player.freeTubes}</span>` : ''}
        </span>
      </button>
      <button class="score" data-act="breakdown" data-seat="${seat}" aria-expanded="${open.has(seat)}" title="Points if the game ended now"><b data-fx="score:${seat}">${score.total}</b><small>points</small></button>
      ${open.has(seat) ? `<table class="breakdown">${parts.map(([key, label]) =>
        `<tr><th>${scoreMark(key, { size: 12 })} ${label}</th><td>${score[key]}</td></tr>`).join('') || '<tr><th class="dim">No points yet</th></tr>'}</table>` : ''}
    </div>`;
  }

  function goals(snap: Snapshot, rooms: readonly Rooms[]): string {
    const { config, view, setup } = snap;
    const names = setup.seats.map((s) => escapeHtml(s.name));
    /** How far a seat is; null where there is no count. */
    const progress = (contract: number, seat: number): [number, number] | null => {
      const r = rooms[seat]!;
      return ([[r.types.filter(Boolean).length, 5], [r.group, 3], [r.airtight, 7], null, [r.hug, 4]] as const)[contract] as [number, number] | null;
    };
    const contracts = snap.contracts.map((contract, i) => {
      const taken = view.players.some((p) => p.contractPoints[i]);
      const race = view.players.map((p, seat) => {
        const points = p.contractPoints[i];
        const at = progress(contract, seat);
        const text = points ? `✓ +${points}` : at ? `${at[0]}/${at[1]}` : '–';
        const part = points ? 1 : at ? Math.min(1, at[0] / at[1]) : 0;
        return `<span class="run${points ? ' done' : ''}" style="--seat:${SEAT_COLOURS[seat]}" title="${names[seat]}: ${
          points ? `done, +${points}` : at ? `${at[0]} of ${at[1]}` : 'not yet'}"><b>${text}</b><i><i style="transform:scaleX(${part})"></i></i></span>`;
      }).join('');
      const { name, short, text } = CONTRACT_TEXT[contract]!;
      const points = taken ? config.contractLater : config.contractFirst;
      return `<li data-fx="contract:${i}" title="${name}: ${text}">
        <div class="line"><span class="rule">${short}</span><span class="badge" title="${
          taken ? `+${points} for everyone who completes it from now on` : `+${points} for the first to complete it, +${config.contractLater} later`}">+${points}</span></div>
        <div class="race">${race}</div></li>`;
    }).join('');
    const lead = new Set(leaders(snap, rooms));
    const demand = snap.demand.map((type) => `<li title="${TYPE_NAMES[type]} rooms">${typeIcon(type, { size: 18 })}${rooms.map((r, seat) =>
      `<span class="count${lead.has(`${type}:${seat}`) ? ' lead' : ''}" data-demand="${type}:${seat}" style="--seat:${SEAT_COLOURS[seat]}" title="${
        names[seat]}: ${r.types[type]} ${TYPE_NAMES[type]}">${r.types[type]}</span>`).join('')}</li>`).join('');
    const demandTitle = `At game end, +${config.demandPoints} for the most rooms of each of these types (ties all score)`;
    return `<h3>${contractMark({ size: 13, hidden: true })} Contracts</h3><ul class="contracts">${contracts}</ul>
      <h3 title="${demandTitle}">${demandMark({ size: 13, hidden: true })} In demand <span class="badge">+${config.demandPoints}</span></h3>
      <ul class="demand">${demand}</ul>`;
  }

  function log(snap: Snapshot): string {
    const { setup } = snap;
    let html = '';
    let round = -1;
    for (let i = snap.log.length - 1; i >= 0; i--) {
      const entry = snap.log[i]!;
      if (entry.round !== round) {
        round = entry.round;
        html += `<h4>Round ${round + 1}</h4>`;
      }
      html += `<p class="${entry.seat === null ? 'event' : ''}">${entry.seat === null ? '' :
        `${swatch(entry.seat)} <b>${escapeHtml(setup.seats[entry.seat]!.name)}</b> `}${entryHtml(entry, snap.config)}</p>`;
    }
    return html;
  }

  /** `keys`: asked for from the keyboard, so focus follows. */
  function showLog(show: boolean, keys: boolean): void {
    if (show === !drawer.hidden) return;
    drawer.hidden = !show;
    logButton.setAttribute('aria-expanded', `${show}`);
    if (show) {
      q('.log').scrollTop = 0;
      animate(drawer, [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
      if (keys) drawer.querySelector('button')!.focus();
    } else if (keys) logButton.focus();
  }

  function showScores(snap: Snapshot): void {
    if (el.querySelector('dialog')) return;
    if (ui.online) {
      showOver(root, snap, ui.online.again, () => ui.quit(), 'Leave');
      return;
    }
    showOver(root, snap, () => {
      requestRematch(snap.setup.seats);
      ui.quit();
    }, () => ui.quit());
  }

  /** The acting player's light. It is not redrawn with the cards, so it can glide from one to the next. */
  function light(): void {
    const frame = q('.frame');
    const card = el.querySelector<HTMLElement>('.card.acting');
    frame.hidden = !card;
    if (!card) return;
    frame.style.transform = `translateY(${card.offsetTop}px)`;
    frame.style.height = `${card.offsetHeight}px`;
  }

  function render(): void {
    const snap = game.snapshot();
    const rooms = roomsBySeat(snap);
    const shown = selection.get().station ?? snap.shown;
    write('.players', rooms.map((r, seat) => playerCard(snap, seat, r, shown)).join(''));
    write('.goals', goals(snap, rooms));
    write('.log', log(snap));
    light();
    if (snap.log.length !== logLength) {
      logLength = snap.log.length;
      q('.log').scrollTop = 0;
    }
    const over = snap.waiting === 'over';
    q('[data-act="scores"]').hidden = !over;
    if (over && !overShown) {
      overShown = true;
      showScores(snap);
    }
  }

  /** A short-lived element over `target`, outside what gets redrawn. */
  function overlay(target: Element, className: string, frames: Keyframe[], options: KeyframeAnimationOptions, text = ''): void {
    const box = target.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    span.setAttribute('aria-hidden', 'true');
    Object.assign(span.style, {
      left: `${box.left - base.left}px`, top: `${box.top - base.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    });
    root.append(span);
    const animation = animate(span, frames, { fill: 'both', ...options });
    if (animation) animation.onfinish = animation.oncancel = () => span.remove();
    else span.remove();
  }

  /** Counts a changed number from its old value and flashes it green or red. */
  function change(anchor: string, from: number, to: number, delay: number, rise: boolean): void {
    const number = el.querySelector<HTMLElement>(`[data-fx="${anchor}"]`);
    if (!number || from === to) return;
    countTo(number, from, to, delay);
    animate(number, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
      { duration: 500, delay, easing: EASE_SPRING });
    overlay(number, `flash ${to > from ? 'up' : 'down'}`, [{ opacity: 0 }, { opacity: .55 }, { opacity: 0 }], { duration: 700, delay });
    if (!rise) return;
    overlay(number, `gain ${to > from ? 'up' : 'down'}`, [
      // Beside the number, so that both can be read.
      { opacity: 0, transform: 'translate(-100%, 6px)' }, { opacity: 1, transform: 'translate(-110%, -4px)', offset: .25 },
      { opacity: 1, transform: 'translate(-110%, -8px)', offset: .7 }, { opacity: 0, transform: 'translate(-110%, -20px)' },
    ], { duration: 1300, delay }, to > from ? `+${to - from}` : `−${from - to}`);
  }

  function effects(before: Snapshot, after: Snapshot): void {
    const happened = events(before, after);
    if (!happened.length) return;
    const delay = happened.some((e) => e.kind === 'coins') ? COIN_MS : 0;
    after.view.players.forEach((player, seat) => {
      change(`coins:${seat}`, before.view.players[seat]!.coins, player.coins, delay, false);
      change(`score:${seat}`, before.scores[seat]!.total, after.scores[seat]!.total, delay, true);
    });
    for (const event of happened) {
      if (event.kind !== 'contract') continue;
      const item = el.querySelector(`[data-fx="contract:${event.contract}"]`);
      if (!item) continue;
      animate(item, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 600, easing: EASE_SPRING });
      overlay(item, 'lit', [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 1600 });
    }
    const led = new Set(leaders(before, roomsBySeat(before)));
    for (const key of leaders(after, roomsBySeat(after))) {
      if (!led.has(key)) {
        animate(el.querySelector(`[data-demand="${key}"]`), [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(1)' }],
          { duration: 500, easing: EASE_SPRING });
      }
    }
  }

  function click(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!button) return;
    const seat = Number(button.dataset.seat);
    const act = button.dataset.act;
    const keys = (event as MouseEvent).detail === 0;
    if (act === 'help') showHelp(root);
    else if (act === 'log') showLog(!!drawer.hidden, keys);
    else if (act === 'scores') showScores(game.snapshot());
    else if (act === 'quit') {
      if (game.snapshot().waiting === 'over'
        || confirm(!ui.online ? 'Leave this game? You can continue it from the start screen until you start another one.'
          : ui.online.again ? 'Leave this game? It stops for everyone until you continue it from the start screen.'
            : 'Leave this game? The others wait for you. You can come back with the invite link.')) ui.quit();
    } else if (act === 'station') {
      selection.set({ station: selection.get().station === seat ? null : seat });
    } else if (act === 'breakdown') {
      if (!open.delete(seat)) open.add(seat);
      render();
    }
  }

  function escape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || drawer.hidden) return;
    event.stopPropagation();
    showLog(false, true);
  }

  let last = game.snapshot();
  el.addEventListener('click', click);
  drawer.addEventListener('keydown', escape);
  const offGame = game.subscribe(() => {
    const before = last;
    last = game.snapshot();
    render();
    effects(before, last);
  });
  const offSelection = selection.subscribe(render);
  const resized = new ResizeObserver(light);
  resized.observe(q('.players'));
  render();
  return () => {
    offGame();
    offSelection();
    resized.disconnect();
    el.removeEventListener('click', click);
    el.innerHTML = '';
  };
};
