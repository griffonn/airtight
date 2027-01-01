/** Right column: players, contracts, demand and the log; also the final score overlay. */
import './info.css';
import { CONTRACT_TEXT, escapeHtml, SCORE_PARTS, SEAT_COLOURS, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import type { Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { showHelp } from './help.ts';
import { newsStart, roomsOf, type Rooms } from './model.ts';
import { showOver, winners } from './over.ts';
import { requestRematch } from './setup.ts';

const ORDINAL = ['1st', '2nd', '3rd', '4th'];
const swatch = (seat: number) => `<span class="swatch" style="background:${SEAT_COLOURS[seat]}"></span>`;
const typeName = (type: number) => `<b style="color:${TYPE_COLOURS[type]}">${TYPE_NAMES[type]}</b>`;

export const mountInfo: Mount = (el, ui) => {
  const { game, selection } = ui;
  el.innerHTML = `<div class="info">
    <div class="bar">
      <button data-act="help">How to play</button>
      <button data-act="scores" hidden>Scores</button>
      <button data-act="quit">New / quit</button>
    </div>
    <div class="round"></div>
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

  function roundLine(snap: Snapshot): string {
    const { view, waiting, actor } = snap;
    const name = actor < 0 ? '' : escapeHtml(snap.setup.seats[actor]!.name);
    const doing = {
      tags: `${name}: set price tags`,
      turn: `${name}: play your turn`,
      handoff: `Pass the device to ${name}`,
      bot: view.phase === 0 ? `${name} is tagging…` : `${name} is playing…`,
      over: `Game over: ${winners(snap).map((s) => escapeHtml(snap.setup.seats[s]!.name)).join(' and ')} won`,
    }[waiting];
    return `<b>Round ${view.round + 1}</b>${view.lastRound ? ' <span class="warn">· last round</span>' : ` <span class="dim">· ${view.deckLeft} rooms left in the deck</span>`}
      <div class="doing">${actor < 0 ? '' : swatch(actor)} ${doing}</div>`;
  }

  function playerCard(snap: Snapshot, seat: number, rooms: Rooms, shown: number): string {
    const { view, actor } = snap;
    const player = view.players[seat]!;
    const score = snap.scores[seat]!;
    const position = view.order.indexOf(seat);
    let status = '';
    if (view.phase === 0) status = seat === actor ? 'tagging now' : seat < actor ? 'tags done' : 'to tag';
    else if (view.phase === 1) status = seat === actor ? 'playing now' : position < view.order.indexOf(actor) ? 'has played' : 'to play';
    else status = winners(snap).includes(seat) ? 'winner ★' : '';
    const kind = snap.setup.seats[seat]!.kind;
    return `<div class="card${seat === actor ? ' acting' : ''}${seat === shown ? ' shown' : ''}" style="--seat:${SEAT_COLOURS[seat]}">
      <button class="who" data-act="station" data-seat="${seat}" title="Show this station">
        ${swatch(seat)} <b>${escapeHtml(snap.setup.seats[seat]!.name)}</b>${kind === 'human' ? '' : ` <span class="dim">${kind}</span>`}
        <span class="status" title="Turn order this round${seat === shown ? '; their station is on the board' : ''}">${view.phase === 2 ? '' : `${ORDINAL[position]} · `}${status}${seat === shown ? ' · 👁' : ''}</span>
      </button>
      <div class="stats">
        <span title="Coins">🪙 <b>${player.coins}</b> coins</span>
        <button class="score" data-act="breakdown" data-seat="${seat}" aria-expanded="${open.has(seat)}" title="Score if the game ended now"><b>${score.total}</b> points ${open.has(seat) ? '▾' : '▸'}</button>
        <span>${rooms.count} room${rooms.count === 1 ? '' : 's'}, ${rooms.airtight} airtight</span>
        <span title="Free tubes">tubes ${player.freeTubes}</span>
        <span title="Tomatoes, 1 point each">🍅 ${player.tomatoes}</span>
      </div>
      ${open.has(seat) ? `<table class="breakdown"><caption class="dim">If the game ended now</caption>${SCORE_PARTS.map(([key, label]) =>
        `<tr><th>${label}</th><td>${score[key]}</td></tr>`).join('')}</table>` : ''}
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
        return state ? `<span class="chip${points ? ' done' : ''}" title="${names[seat]}">${swatch(seat)} ${state}</span>` : '';
      }).join('');
      return `<li><b>${CONTRACT_TEXT[contract]!.name}</b> <span class="dim">${taken ? `now worth ${config.contractLater}` : `first: ${config.contractFirst}, later: ${config.contractLater}`}</span>
        <div>${CONTRACT_TEXT[contract]!.text}</div><div class="chips">${people}</div></li>`;
    }).join('');
    const demand = snap.demand.map((type) => {
      const most = Math.max(1, ...rooms.map((r) => r.types[type]!));
      const leaders = rooms.flatMap((r, seat) => (r.types[type] === most ? [names[seat]!] : []));
      return `<li>${typeName(type)}
        <div class="chips">${rooms.map((r, seat) =>
          `<span class="chip${r.types[type] === most ? ' done' : ''}" title="${names[seat]}">${swatch(seat)} ${r.types[type]}</span>`).join('')}</div>
        <div class="dim">${leaders.length ? `Leading: ${leaders.join(', ')}` : 'Nobody has one yet'}</div></li>`;
    }).join('');
    return `<h3>Contracts</h3><ul>${contracts}</ul>
      <h3>In demand <span class="dim">(most rooms: +${config.demandPoints})</span></h3><ul>${demand}</ul>`;
  }

  function log(snap: Snapshot): string {
    const { setup, viewer, waiting } = snap;
    const anyHuman = setup.seats.some((s) => s.kind === 'human');
    const news = anyHuman && waiting !== 'over' ? newsStart(snap.log, viewer, waiting === 'turn') : snap.log.length;
    const hasNews = news > 0 && snap.log.slice(news).some((e) => e.seat !== null && e.seat !== viewer);
    const since = setup.seats[viewer]!.name === 'You' || setup.seats.filter((s) => s.kind === 'human').length === 1
      ? 'your' : `${escapeHtml(setup.seats[viewer]!.name)}'s`;
    let html = '';
    let round = -1;
    for (let i = snap.log.length - 1; i >= 0; i--) {
      const entry = snap.log[i]!;
      if (entry.round !== round) {
        round = entry.round;
        html += `<h4>Round ${round + 1}</h4>`;
      }
      const fresh = hasNews && i >= news && entry.seat !== viewer;
      html += `<p class="${entry.seat === null ? 'event' : ''}${fresh ? ' fresh' : ''}">${entry.seat === null ? '' :
        `${swatch(entry.seat)} <b>${escapeHtml(setup.seats[entry.seat]!.name)}</b> `}${escapeHtml(entry.text)}</p>`;
      if (hasNews && i === news) html += `<div class="since">▲ since ${since} last turn</div>`;
    }
    return html;
  }

  function showScores(snap: Snapshot): void {
    if (el.querySelector('dialog')) return;
    showOver(root, snap, () => {
      requestRematch(snap.setup.seats);
      ui.quit();
    }, () => ui.quit());
  }

  function render(): void {
    const snap = game.snapshot();
    const rooms = snap.view.players.map((_, seat) => roomsOf(snap, seat));
    const shown = selection.get().station ?? snap.actor;
    write('.round', roundLine(snap));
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
        || confirm('Leave this game? You can continue it from the start screen until you start another one.')) ui.quit();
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
