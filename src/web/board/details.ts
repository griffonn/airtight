/** The words: room details on hover, and what a placement would do. */
import type { ModuleDef } from '../../engine/types.ts';
import type { Placed } from '../core/geometry.ts';
import { escapeHtml, iconsText, SCORE_PARTS, sealBonus, TUBE_NAMES, TYPE_NAMES } from '../core/text.ts';
import { blockedMark, neighbourMark, sealIcon, tomatoMark, typeIcon } from '../marks/index.ts';
import type { Preview, Snapshot } from '../core/types.ts';
import { linkedTo, moduleOf, roomsToHub, touching, type Station } from './model.ts';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`).replace('-', '−');

export function pieceName(p: Placed, modules: readonly ModuleDef[]): string {
  return moduleOf(p, modules)?.name ?? (p.piece.kind === 'hub' ? 'Hub' : TUBE_NAMES[p.piece.def]!);
}

export function pieceDetails(i: number, pieces: readonly Placed[], station: Station, snap: Snapshot, seat: number): string {
  const { modules } = snap.config;
  const p = pieces[i]!;
  const def = moduleOf(p, modules);
  const count = (state: string) => station.hatches[i]!.filter((h) => h.state === state).length;
  const total = station.hatches[i]!.length;
  const lines = [`<b>${escapeHtml(pieceName(p, modules))}</b>`];
  if (def) lines.push(`${typeIcon(def.type, { hidden: true })} ${TYPE_NAMES[def.type]} · ${def.points} printed points`);

  if (def?.icons) {
    const set = def.icons.by === 'link' ? linkedTo(station, pieces, i) : touching(station, pieces, i);
    const counted = [...set].map((j) => moduleOf(pieces[j]!, modules)).filter((m) => m && def.icons!.types.includes(m.type));
    lines.push(`${neighbourMark(def.icons, { hidden: true })} ${iconsText(def.icons)}<br>now: <b>${signed(counted.length * def.icons.points)}</b>${
      counted.length ? ` (${counted.map((m) => escapeHtml(m!.name)).join(', ')})` : ''}`);
  }

  const parts = [`${count('met')} of ${total} connected`];
  if (count('open')) parts.push(`${count('open')} open`);
  if (count('dead')) parts.push(`<span class="bad">${count('dead')} facing exhaust (can never connect)</span>`);
  if (count('blocked')) parts.push(`<span class="bad">${count('blocked')} blocked (${signed(-count('blocked'))} points)</span>`);
  lines.push(`Hatches: ${parts.join(', ')}`);

  if (def) {
    const airtight = p.piece.airtight;
    const bonus = `${sealIcon(def.type, { hidden: true })} ${sealBonus(def.type, snap.config, def, p.look.exhaust.length)}`;
    if (airtight) lines.push(`<span class="good">✔ Airtight</span> — ${def.type === 0 ? 'quarters' : 'bonus paid'}: ${bonus}`);
    else if (count('met') + count('open') < total) lines.push(`<span class="bad">Can never be airtight.</span> Bonus was: ${bonus}`);
    else lines.push(`Not airtight. Connect all hatches for: ${bonus}`);
    if (def.type === 0 && (airtight || count('met') + count('open') === total)) {
      const rooms = roomsToHub(station, pieces, i);
      if (rooms !== null) lines.push(`${rooms} room(s) on the way to the hub: ${Math.min(6, 2 * rooms)} points ${airtight ? 'at game end' : 'once airtight'}`);
    }
    if (def.type === 1) {
      lines.push(airtight ? `${tomatoMark({ hidden: true })} ${snap.tomatoes[seat]?.[i] ?? 0} of ${total + 1} tomatoes (1 point each)` : `Holds up to ${total + 1} tomatoes once airtight`);
    }
  }
  if (p.look.exhaust.length) lines.push(`Exhaust: ${p.look.exhaust.length} cell(s) behind it stay empty for good`);
  return lines.map((l) => `<div>${l}</div>`).join('');
}

/** What the ghost's action would do. `before` is the station's pieces; `ghost` would be piece number before.length. */
export function previewText(
  preview: Preview, snap: Snapshot, before: readonly Placed[], ghost: Placed, blockedNow: number, usesFreeTube: boolean,
): string {
  const { config, view, actor, setup } = snap;
  const { modules } = config;
  const coins = view.players[actor]!.coins;
  const net = preview.coins[actor]!;
  const head = [`Coins <b class="${net < 0 ? '' : net > 0 ? 'good' : ''}">${signed(net)}</b> (${coins} → ${coins + net})`];
  preview.coins.forEach((c, seat) => {
    if (seat !== actor && c) head.push(`${escapeHtml(setup.seats[seat]!.name)} ${signed(c)}`);
  });
  if (usesFreeTube) head.push('uses a free corridor');
  if (preview.usesAction) head.push('uses your action');

  const parts = SCORE_PARTS.filter(([key]) => preview.score[key]).map(([key, label]) => `${label} ${signed(preview.score[key])}`);
  const lines = [head.join(' · '), `Points <b>${signed(preview.score.total)}</b>${parts.length ? `: ${parts.join(', ')}` : ''}`];

  for (const i of preview.sealed) {
    const p = i < before.length ? before[i]! : ghost;
    const def = moduleOf(p, modules);
    if (def) lines.push(`<span class="good">✔ Seals ${escapeHtml(def.name)}</span>: ${sealIcon(def.type, { hidden: true })} ${sealBonus(def.type, config, def, p.look.exhaust.length)}`);
  }
  const extra: string[] = [];
  if (preview.freeTubes > 0) extra.push(`+${preview.freeTubes} free corridor`);
  if (preview.extraActions > 0) extra.push(`+${preview.extraActions} extra action`);
  if (extra.length) lines.push(`<span class="good">${extra.join(', ')}</span>`);
  if (blockedNow > 0) {
    lines.splice(1, 0, `<span class="warn">${blockedMark({ hidden: true })} Blocks ${blockedNow} hatch${blockedNow > 1 ? 'es' : ''} (${signed(-blockedNow)} point${blockedNow > 1 ? 's' : ''}) — marked on the board</span>`);
  }
  return lines.map((l) => `<div>${l}</div>`).join('');
}
