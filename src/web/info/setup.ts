import './info.css';
import { createGame, type SavedGame } from '../core/game.ts';
import { escapeHtml, SEAT_COLOURS } from '../core/text.ts';
import { myName, setMyName } from '../core/storage.ts';
import type { SeatKind, Setup } from '../core/types.ts';
import { showHelp } from './help.ts';

type Seat = { name: string; kind: SeatKind };

const KINDS: readonly [SeatKind, string][] = [['human', 'Human'], ['easy', 'Easy bot'], ['normal', 'Normal bot'], ['hard', 'Hard bot']];
const BOT_NAMES = ['Ada', 'Boris', 'Cosmo', 'Dot'];
const defaultName = (i: number, kind: SeatKind) =>
  kind !== 'human' ? `${BOT_NAMES[i]} (bot)` : i === 0 ? 'You' : `Player ${i + 1}`;
const isDefaultName = (name: string, i: number) => KINDS.some(([kind]) => defaultName(i, kind) === name);
const randomSeed = () => Math.floor(Math.random() * 1_000_000_000);

let rematch: Setup['seats'] | null = null;
/** The next showSetup starts a fresh game with these seats straight away (call just before ui.quit()). */
export function requestRematch(seats: Setup['seats']): void {
  rematch = seats;
}

/** Replays a saved game to describe it; null if it cannot be continued. */
function inspect(saved: SavedGame): { over: boolean; text: string } | null {
  try {
    const game = createGame(saved.setup, { bot: () => new Promise(() => {}), actions: saved.actions });
    const { view, waiting } = game.snapshot();
    game.dispose();
    const names = saved.setup.seats.map((s) => s.name).join(', ');
    return { over: waiting === 'over', text: `${saved.online ? 'online · ' : ''}${waiting === 'over' ? 'finished' : `round ${view.round + 1}`} · ${names}` };
  } catch {
    return null;
  }
}

export interface SetupChoices {
  start(setup: Setup): void;
  resume(saved: SavedGame): void;
  /** Host an online game. */
  online(): void;
}

/** Fills `el` with the start screen. */
export function showSetup(el: HTMLElement, saved: SavedGame | null, { start, resume, online }: SetupChoices): void {
  if (rematch) {
    const seats = rematch;
    rematch = null;
    start({ seats, seed: randomSeed() });
    return;
  }
  const info = saved ? inspect(saved) : null;
  const seats: Seat[] = (info && !saved!.online ? saved!.setup.seats : [
    { name: defaultName(0, 'human'), kind: 'human' as const },
    { name: defaultName(1, 'normal'), kind: 'normal' as const },
  ]).map((s) => ({ ...s }));
  let seed = '';

  el.innerHTML = `<main class="setup">
    <h1>Airtight</h1>
    <p class="dim">Build a space station out of rooms. 2–4 players, on one device or online.</p>
    <p><button type="button" data-help>How to play</button></p>
    ${saved && !info ? '<section class="box"><p role="alert">Your saved game can’t be continued: it was made under older rules (buying a corridor now takes your action), or it is damaged. Starting a new game replaces it.</p></section>' : ''}
    ${info ? `<section class="box"><button type="button" class="${info.over ? '' : 'primary'}" data-resume>${info.over ? 'Look at the last game' : 'Continue saved game'}</button>
      <span class="dim">${escapeHtml(info.text)}</span></section>` : ''}
    <form class="box" data-online>
      <h2>Play online with friends</h2>
      <p><label>Your name <input name="me" value="${escapeHtml(myName())}" maxlength="16" required autocomplete="nickname"></label>
        <button type="submit">Create an invite link</button></p>
      <p class="dim">Your browsers connect directly to each other, so players can see each other's internet address.</p>
    </form>
    <form class="box" data-local>
      <h2>New game on this device</h2>
      <div class="seats"></div>
      <p><button type="button" data-add>+ Add player</button></p>
      <p class="dim" data-note></p>
      <details><summary>Repeat a deal</summary><p><label>Seed (optional) <input name="seed" inputmode="numeric" pattern="[0-9]{0,9}" maxlength="9" placeholder="random" title="Up to 9 digits. The same seed gives the same deal."></label></p></details>
      <p><button type="submit" class="${info && !info.over ? '' : 'primary'}">Start</button>
        ${info && !info.over ? '<span class="dim">Replaces the saved game.</span>' : ''}</p>
    </form>
  </main>`;

  const q = <T extends HTMLElement>(sel: string) => el.querySelector<T>(sel)!;

  function renderSeats(): void {
    q('.seats').innerHTML = seats.map((seat, i) => `
      <div class="seat" data-i="${i}">
        <span class="swatch" style="background:${SEAT_COLOURS[i]}"></span>
        <input name="name" value="${escapeHtml(seat.name)}" maxlength="16" aria-label="Name of player ${i + 1}">
        <select name="kind" aria-label="Who plays seat ${i + 1}">${KINDS.map(([kind, label]) =>
          `<option value="${kind}"${kind === seat.kind ? ' selected' : ''}>${label}</option>`).join('')}</select>
        <button type="button" data-remove="${i}" title="Remove player"${seats.length <= 2 ? ' disabled' : ''}>✕</button>
      </div>`).join('');
    q<HTMLButtonElement>('[data-add]').disabled = seats.length >= 4;
    note();
  }

  function note(): void {
    const humans = seats.filter((s) => s.kind === 'human').length;
    q('[data-note]').textContent = [
      humans === 0 ? 'Only bots: you just watch.' : humans > 1 ? 'Pass the device around: you are asked to hand over before secret tags.' : '',
      seats.some((s) => s.kind === 'hard') ? 'Hard bots may think for a few seconds.' : '',
    ].join(' ').trim();
  }

  renderSeats();

  q<HTMLFormElement>('[data-online]').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = q<HTMLInputElement>('[name=me]').value.trim();
    if (!name) return;
    setMyName(name);
    online();
  });

  const form = q<HTMLFormElement>('form[data-local]');
  // A browser cannot point at a wrong seed in a closed section.
  form.addEventListener('invalid', () => { q<HTMLDetailsElement>('details').open = true; }, true);
  form.addEventListener('input', (e) => {
    const field = e.target as HTMLInputElement | HTMLSelectElement;
    if (field.name === 'seed') seed = field.value;
    const row = field.closest<HTMLElement>('.seat');
    if (!row) return;
    const i = Number(row.dataset.i);
    const seat = seats[i]!;
    if (field.name === 'name') seat.name = field.value;
    if (field.name === 'kind') {
      seat.kind = field.value as SeatKind;
      if (isDefaultName(seat.name, i)) seat.name = row.querySelector<HTMLInputElement>('[name=name]')!.value = defaultName(i, seat.kind);
      note();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const used = new Set<string>();
    const several = seats.filter((s) => s.kind === 'human').length > 1;
    const finished = seats.map((seat, i) => {
      let base = seat.name.trim() || defaultName(i, seat.kind);
      // "You" says nothing when several people share the device.
      if (several && base === 'You') base = `Player ${i + 1}`;
      let name = base;
      for (let n = 2; used.has(name); n++) name = `${base} ${n}`;
      used.add(name);
      return { name, kind: seat.kind };
    });
    start({ seats: finished, seed: seed ? Number(seed) : randomSeed() });
  });
  el.querySelector<HTMLElement>('.setup')!.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button || button.closest('dialog')) return;
    if (button.matches('[data-help]')) showHelp(q('.setup'));
    else if (button.matches('[data-resume]')) resume(saved!);
    else if (button.matches('[data-add]')) {
      seats.push({ name: defaultName(seats.length, 'normal'), kind: 'normal' });
      renderSeats();
    } else if (button.dataset.remove !== undefined) {
      const at = Number(button.dataset.remove);
      // Default names and colours belong to the position, so rename those that move up.
      seats.splice(at, 1);
      for (let i = at; i < seats.length; i++) if (isDefaultName(seats[i]!.name, i + 1)) seats[i]!.name = defaultName(i, seats[i]!.kind);
      renderSeats();
    }
  });
}
