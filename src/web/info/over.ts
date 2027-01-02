/** The final overlay. */
import { escapeHtml, SCORE_PARTS, SEAT_COLOURS } from '../core/text.ts';
import type { Snapshot } from '../core/types.ts';
import { scoreMark } from '../marks/index.ts';
import { openDialog } from './help.ts';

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
  const dialog = openDialog(parent, `
    <h2>${title}</h2>
    <p class="dim">Game over after round ${snap.view.round + 1}.</p>
    <table class="scores">
      <thead><tr><th></th>${names.map((n, s) =>
        `<th${cls(s)}><span class="swatch" style="background:${SEAT_COLOURS[s]}"></span> ${n}${won.includes(s) ? ' ★' : ''}</th>`).join('')}</tr></thead>
      <tbody>${SCORE_PARTS.map(([key, label]) =>
        `<tr><th>${scoreMark(key)} ${label}</th>${snap.scores.map((score, s) => `<td${cls(s)}>${score[key]}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><th>Total</th>${snap.scores.map((score, s) => `<td${cls(s)}>${score.total}</td>`).join('')}</tr></tfoot>
    </table>
    <p class="actions">
      ${again ? '<button class="primary" data-again>Play again, same seats</button>' : '<span class="dim">The host can start another game.</span>'}
      <button data-new>${leaveLabel}</button>
      <button data-close>Look at the stations</button>
    </p>`);
  if (again) dialog.querySelector<HTMLElement>('[data-again]')!.onclick = again;
  dialog.querySelector<HTMLElement>('[data-new]')!.onclick = leave;
  return dialog;
}
