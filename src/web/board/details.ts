/** The figures: room details on hover, and what a placement would do. */
import type { ModuleDef } from '../../engine/types.ts';
import type { Placed } from '../core/geometry.ts';
import { escapeHtml, SCORE_PARTS, sealBonus, sealShort, TUBE_NAMES, TYPE_NAMES } from '../core/text.ts';
import { blockedMark, coinMark, neighbourMark, sealIcon, tomatoMark, tubeMark, typeIcon } from '../marks/index.ts';
import type { Preview, Snapshot } from '../core/types.ts';
import { linkedTo, moduleOf, roomsToHub, touching, type Station } from './model.ts';
import { chip, dot } from './strip.ts';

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
  if (def) {
    lines.push(`${typeIcon(def.type, { hidden: true })} ${TYPE_NAMES[def.type]} ${chip(`<b>${def.points}</b> pts`, `${def.points} printed points`)}`);
  }

  if (def?.icons) {
    const set = def.icons.by === 'link' ? linkedTo(station, pieces, i) : touching(station, pieces, i);
    const counted = [...set].map((j) => moduleOf(pieces[j]!, modules)).filter((m) => m && def.icons!.types.includes(m.type));
    const now = counted.length * def.icons.points;
    lines.push(`${neighbourMark(def.icons)} ${chip(`now <b>${signed(now)}</b>`, `Now worth ${signed(now)} points`, now < 0 ? 'bad' : now ? 'good' : '')}${
      counted.length ? `<div class="dim small">${counted.map((m) => escapeHtml(m!.name)).join(', ')}</div>` : ''}`);
  }

  const hatch = (state: string, words: string) =>
    (count(state) ? chip(`<i class="swatch ${state}"></i> ${count(state)}`, `${count(state)} ${words}`) : '');
  lines.push([
    chip(`<i class="swatch met"></i> ${count('met')}/${total}`, `${count('met')} of ${total} hatches connected`),
    hatch('open', 'open'),
    hatch('dead', 'facing exhaust: can never connect'),
    count('blocked') ? chip(`${blockedMark({ hidden: true, size: 13 })} ${signed(-count('blocked'))}`,
      `${count('blocked')} blocked hatches: ${signed(-count('blocked'))} points`, 'bad') : '',
  ].join(''));

  if (def) {
    const airtight = p.piece.airtight;
    const exhaust = p.look.exhaust.length;
    const bonus = `${sealIcon(def.type, { hidden: true })} ${sealShort(def.type, snap.config, exhaust)}`;
    const full = sealBonus(def.type, snap.config, def, exhaust);
    const never = count('met') + count('open') < total;
    if (airtight) lines.push(chip(`✔ ${bonus}`, `Airtight. ${def.type === 0 ? 'Quarters' : 'Bonus paid'}: ${full}`, 'good wide'));
    else if (never) lines.push(chip(`✕ <s>${bonus}</s>`, `Can never be airtight. Bonus was: ${full}`, 'bad wide'));
    else lines.push(chip(`Airtight: ${bonus}`, `Not airtight. Connect all hatches for: ${full}`, 'wide'));
    if (def.type === 0 && !never) {
      const rooms = roomsToHub(station, pieces, i);
      if (rooms !== null) {
        const points = Math.min(6, 2 * rooms);
        lines.push(chip(`${rooms} to hub · <b>${points}</b> pts`,
          `${rooms} room(s) on the way to the hub: ${points} points ${airtight ? 'at game end' : 'once airtight'}`, 'wide'));
      }
    }
    if (def.type === 1) {
      const grown = snap.tomatoes[seat]?.[i] ?? 0;
      const mark = tomatoMark({ hidden: true, size: 13 });
      lines.push(airtight ? chip(`${mark} ${grown}/${total + 1}`, `${grown} of ${total + 1} tomatoes, 1 point each`)
        : chip(`${mark} max ${total + 1}`, `Holds up to ${total + 1} tomatoes once airtight`));
    }
  }
  if (p.look.exhaust.length) {
    const n = p.look.exhaust.length;
    lines.push(chip(`<i class="swatch exhaust"></i> ${n}`, `Exhaust: ${n} cell(s) behind it stay empty for good`));
  }
  return lines.map((l) => `<div>${l}</div>`).join('');
}

/** What the ghost's action would do. `before` is the station's pieces; `ghost` would be piece number before.length. */
export function previewHtml(
  preview: Preview, snap: Snapshot, before: readonly Placed[], ghost: Placed, blockedNow: number, usesFreeTube: boolean,
): string {
  const { config, view, actor, setup } = snap;
  const { modules } = config;
  const have = view.players[actor]!.coins;
  const net = preview.coins[actor]!;
  const total = preview.score.total;
  const tube = tubeMark({ hidden: true, size: 13 });
  const chips = [
    chip(`${coinMark({ hidden: true, size: 13 })} <b>${signed(net)}</b> <small>→${have + net}</small>`,
      `Coins ${signed(net)}: ${have} becomes ${have + net}`, net > 0 ? 'good' : ''),
    ...preview.coins.map((c, seat) => (seat !== actor && c ? chip(`${dot(seat)} ${signed(c)}`, `${setup.seats[seat]!.name} ${signed(c)} coins`) : '')),
    chip(`<b>${signed(total)}</b> pts`, `Points ${signed(total)}`, total > 0 ? 'good' : total < 0 ? 'bad' : ''),
    blockedNow > 0 ? chip(`${blockedMark({ hidden: true, size: 13 })} −${blockedNow} blocked`,
      `Blocks ${blockedNow} hatch${blockedNow > 1 ? 'es' : ''} (marked on the board)`, 'bad') : '',
  ];
  for (const i of preview.sealed) {
    const p = i < before.length ? before[i]! : ghost;
    const def = moduleOf(p, modules);
    if (!def) continue;
    const exhaust = p.look.exhaust.length;
    chips.push(chip(`✔ ${sealIcon(def.type, { hidden: true, size: 13 })} ${sealShort(def.type, config, exhaust)}`,
      `Seals ${def.name}: ${sealBonus(def.type, config, def, exhaust)}`, 'good wide'));
  }
  if (usesFreeTube) chips.push(chip(`${tube} free`, 'Uses a free corridor'));
  // A free corridor or an extra action comes from sealing, and that chip says it.
  if (preview.usesAction && !preview.extraActions) chips.push(chip('1 action', 'Uses your action', 'dim'));

  const parts = SCORE_PARTS.filter(([key]) => preview.score[key]).map(([key, label]) => `${label} ${signed(preview.score[key])}`);
  return `<div class="chips">${chips.join('')}</div>${parts.length ? `<div class="dim small">${parts.join(' · ')}</div>` : ''}`;
}
