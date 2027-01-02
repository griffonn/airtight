/** The final overlay: the score adds up part by part, then the winner is lit. */
import { escapeHtml, SCORE_PARTS, SEAT_COLOURS } from '../core/text.ts';
import type { Snapshot } from '../core/types.ts';
import { animate, motionOk } from '../fx/motion.ts';
import { scoreMark } from '../marks/index.ts';
import { openDialog } from './help.ts';

/** Time between two parts of the score. */
const STEP_MS = 420;

export function winners(snap: Snapshot): number[] {
  const best = Math.max(...snap.scores.map((s) => s.total));
  return snap.scores.flatMap((s, seat) => (s.total === best ? [seat] : []));
}

export function showOver(parent: HTMLElement, snap: Snapshot, again: (() => void) | null, leave: () => void, leaveLabel = 'New game'): HTMLDialogElement {
  const names = snap.setup.seats.map((s) => escapeHtml(s.name));
  const won = winners(snap);
  const title = won.length > 1
    ? `Shared victory: ${won.map((s) => names[s]).join(' and ')}`
    : won[0] === snap.you ? 'You win!' : `${names[won[0]!]} wins!`;
  const cls = (seat: number) => (won.includes(seat) ? ' class="win"' : '');
  // A part nobody scored in says nothing.
  const parts = SCORE_PARTS.filter(([key]) => key === 'printed' || snap.scores.some((s) => s[key] !== 0));
  const most = Math.max(1, ...snap.scores.map((s) => s.total));
  const dialog = openDialog(parent, `
    <h2>${title}</h2>
    <ul class="bars">${snap.scores.map((score, s) => `<li${cls(s)} style="--seat:${SEAT_COLOURS[s]}">
      <span class="name">${names[s]}${won.includes(s) ? ' <span class="star" aria-label="winner">★</span>' : ''}</span>
      <span class="track"><i style="transform:scaleX(${Math.max(0, score.total) / most})"></i></span>
      <b>${score.total}</b></li>`).join('')}</ul>
    <table class="scores">
      <thead><tr><th></th>${names.map((n, s) =>
        `<th${cls(s)}><span class="swatch" style="background:${SEAT_COLOURS[s]}" role="img" title="${n}" aria-label="${n}"></span></th>`).join('')}</tr></thead>
      <tbody>${parts.map(([key, label]) =>
        `<tr><th>${scoreMark(key)} ${label}</th>${snap.scores.map((score, s) => `<td${cls(s)}>${score[key]}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="actions">
      ${again ? '<button class="primary" data-again>Play again</button>' : '<span class="dim">The host can start another game.</span>'}
      <button data-new>${leaveLabel}</button>
      <button data-close>See the stations</button>
    </p>`);
  dialog.classList.add('over');
  if (again) dialog.querySelector<HTMLElement>('[data-again]')!.onclick = again;
  dialog.querySelector<HTMLElement>('[data-new]')!.onclick = leave;
  reveal(dialog, snap, parts.map(([key]) => key), most);
  return dialog;
}

/** Adds the parts up one after another; a click finishes at once. The dialog is built in its final state. */
function reveal(dialog: HTMLDialogElement, snap: Snapshot, parts: readonly (typeof SCORE_PARTS)[number][0][], most: number): void {
  if (!motionOk()) {
    dialog.classList.add('done');
    return;
  }
  const rows = [...dialog.querySelectorAll<HTMLElement>('.scores tbody tr')];
  const totals = [...dialog.querySelectorAll<HTMLElement>('.bars b')];
  const bars = [...dialog.querySelectorAll<HTMLElement>('.bars i')];
  const sums = snap.scores.map(() => 0);
  const shown = snap.scores.map(() => 0);
  let step = 0;
  let frame = 0;

  const show = (seat: number, value: number) => {
    totals[seat]!.textContent = `${Math.round(value)}`;
    bars[seat]!.style.transform = `scaleX(${Math.max(0, value) / most})`;
  };
  /** Runs totals and bars from what they show to the sums so far. */
  function run(): void {
    cancelAnimationFrame(frame);
    const from = [...shown];
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / (STEP_MS * .8)));
      sums.forEach((sum, seat) => {
        shown[seat] = from[seat]! + (sum - from[seat]!) * (1 - (1 - t) ** 3);
        show(seat, shown[seat]!);
      });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function finish(): void {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    for (const row of rows) row.classList.remove('pending');
    snap.scores.forEach((score, seat) => show(seat, score.total));
    dialog.classList.add('done');
  }
  function next(): void {
    const row = rows[step];
    if (!row) {
      finish();
      return;
    }
    row.classList.remove('pending');
    animate(row, [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 280 });
    snap.scores.forEach((score, seat) => { sums[seat]! += score[parts[step]!]; });
    step++;
    run();
  }

  for (const row of rows) row.classList.add('pending');
  snap.scores.forEach((_, seat) => show(seat, 0));
  const timer = setInterval(next, STEP_MS);
  dialog.addEventListener('click', finish, { once: true });
  dialog.addEventListener('close', finish);
}
