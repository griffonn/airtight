/** Right column: players, contracts, demand and the log; also the final score overlay. */
import './info.css';
import { CONTRACT_TEXT, escapeHtml, SCORE_PARTS, SEAT_COLOURS, TYPE_NAMES } from '../core/text.ts';
import type { LogEntry, Snapshot } from '../core/types.ts';
import type { Config } from '../../engine/types.ts';
import type { Mount } from '../core/ui.ts';
import {
  bountyMark, coinMark, contractMark, demandMark, scoreMark, sealIcon, tomatoMark, tubeMark, typeIcon, typeLabel,
} from '../marks/index.ts';
import { showHelp } from './help.ts';
import { roomsOf, type Rooms } from './model.ts';
import { showOver, winners } from './over.ts';
import { requestRematch } from './setup.ts';

const swatch = (seat: number) => `<span class="swatch" style="background:${SEAT_COLOURS[seat]}"></span>`;
/** One player's figure: underlined in their colour, boxed green when it counts. */
const chip = (seat: number, text: string, done: boolean, name: string) =>
  `<span class="chip${done ? ' done' : ''}" style="--seat:${SEAT_COLOURS[seat]}" title="${name}">${text}</span>`;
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

export const mountInfo: Mount = (el, ui) => {
  const { game, selection } = ui;
  el.innerHTML = `<div class="info">
    <div class="bar">
      <button data-act="help">How to play</button>
      <button data-act="scores" hidden>Scores</button>
      <button data-act="quit">New / quit</button>
    </div>
    <div class="top"><div class="players"></div><div class="goals"></div></div>
    <h3>Log <span class="dim">(newest first)</span></h3>
    <div class="log"></div>
  </div>`;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => el.querySelector<T>(sel)!;
  const root = q('.info');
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
    const position = view.order.indexOf(seat);
    let status = '';
    if (view.phase === 0) status = snap.tagged[seat] ? 'tags done' : seat === actor || snap.waiting === 'remote' ? 'tagging' : '';
    else if (view.phase === 1) status = seat === actor ? 'playing' : position < view.order.indexOf(actor) ? 'has played' : 'to play';
    else status = winners(snap).includes(seat) ? 'winner ★' : '';
    const kind = snap.setup.seats[seat]!.kind;
    return `<div class="card${seat === actor ? ' acting' : ''}${seat === shown ? ' shown' : ''}" style="--seat:${SEAT_COLOURS[seat]}">
      <button class="who" data-act="station" data-seat="${seat}" title="Show this station">
        ${swatch(seat)} <b>${escapeHtml(snap.setup.seats[seat]!.name)}</b>${kind === 'human' ? '' : ` <span class="dim">${kind}</span>`}
        <span class="status">${status}</span>
      </button>
      <div class="stats">
        <span title="Coins">${coinMark()} <b>${player.coins}</b></span>
        <button class="score" data-act="breakdown" data-seat="${seat}" aria-expanded="${open.has(seat)}" title="Score if the game ended now"><b>${score.total}</b> points ${open.has(seat) ? '▾' : '▸'}</button>
        <span title="${rooms.airtight} of them airtight">${rooms.count} room${rooms.count === 1 ? '' : 's'} (${rooms.airtight} airtight)</span>
        ${player.freeTubes ? `<span title="Free corridors">${tubeMark({ hidden: true })} ${player.freeTubes} free corridor${player.freeTubes > 1 ? 's' : ''}</span>` : ''}
        ${player.tomatoes ? `<span title="Tomatoes, 1 point each">${tomatoMark()} ${player.tomatoes}</span>` : ''}
      </div>
      ${open.has(seat) ? `<table class="breakdown"><caption class="dim">If the game ended now</caption>${SCORE_PARTS.map(([key, label]) =>
        `<tr><th>${scoreMark(key, { size: 12 })} ${label}</th><td>${score[key]}</td></tr>`).join('')}</table>` : ''}
    </div>`;
  }

  function goals(snap: Snapshot, rooms: readonly Rooms[]): string {
    const { config, view, setup } = snap;
    const names = setup.seats.map((s) => escapeHtml(s.name));
    const progress = (contract: number, seat: number): string => {
      const r = rooms[seat]!;
      return [`${r.types.filter(Boolean).length}/5`, `${r.group}/3`, `${r.airtight}/7`, '', `${r.hug}/4`][contract]!;
    };
    const contracts = snap.contracts.map((contract, i) => {
      const taken = view.players.some((p) => p.contractPoints[i]);
      const people = view.players.map((p, seat) => {
        const points = p.contractPoints[i];
        const state = points ? `✓ +${points}` : progress(contract, seat);
        return state ? chip(seat, state, !!points, names[seat]!) : '';
      }).join('');
      const { name, text } = CONTRACT_TEXT[contract]!;
      return `<li><div class="line">${contractMark({ hidden: true })}<b>${name}</b> <span class="dim">+${taken ? config.contractLater : config.contractFirst}${
        taken ? '' : ' first'}</span><span class="chips">${people}</span></div><div class="small">${text}</div></li>`;
    }).join('');
    const demand = snap.demand.map((type) => {
      const most = Math.max(1, ...rooms.map((r) => r.types[type]!));
      return `<li class="line">${typeLabel(type)}<span class="chips">${rooms.map((r, seat) =>
        chip(seat, String(r.types[type]), r.types[type] === most, names[seat]!)).join('')}</span></li>`;
    }).join('');
    return `<h3>Contracts</h3><ul>${contracts}</ul>
      <h3>${demandMark({ hidden: true })} In demand <span class="dim">(+${config.demandPoints} for the most rooms)</span></h3><ul>${demand}</ul>`;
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

  function render(): void {
    const snap = game.snapshot();
    const rooms = snap.view.players.map((_, seat) => roomsOf(snap, seat));
    const shown = selection.get().station ?? snap.shown;
    write('.players', rooms.map((r, seat) => playerCard(snap, seat, r, shown)).join(''));
    write('.goals', goals(snap, rooms));
    write('.log', log(snap));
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

  function click(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!button) return;
    const seat = Number(button.dataset.seat);
    const act = button.dataset.act;
    if (act === 'help') showHelp(root);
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

  el.addEventListener('click', click);
  const offGame = game.subscribe(render);
  const offSelection = selection.subscribe(render);
  render();
  return () => {
    offGame();
    offSelection();
    el.removeEventListener('click', click);
    el.innerHTML = '';
  };
};
