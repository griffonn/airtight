/**
 * The chosen marks of design/marks as HTML strings, and their file URLs for use inside SVG.
 * Every mark has a tooltip and accessible text; with `hidden`, use it only next to text that already names it.
 */
import './marks.css';
import { defaultConfig } from '../../engine/config.ts';
import type { Icons } from '../../engine/types.ts';
import { escapeHtml, sealBonus, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';

const files = import.meta.glob<string>(['../../../design/marks/types/*.svg', '../../../design/marks/icons/*.{svg,png}'],
  { eager: true, query: '?url', import: 'default' });
/** Keyed by file name without extension. */
const urls = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')), url]));
const url = (name: string) => urls.get(name)!;

const TYPE_FILES = ['quarters', 'garden', 'tank', 'engine', 'reactor'] as const;
const SEAL_FILES = ['seal-hub', 'seal-tomato', 'seal-corridor', 'seal-coins', 'seal-action'] as const;
const config = defaultConfig(2, []);

export const typeIconUrl = (type: number) => url(TYPE_FILES[type]!);
export const sealIconUrl = (type: number) => url(SEAL_FILES[type]!);
export const blockedHatchUrl = url('blocked-hatch');
export const bountyUrl = url('bounty');
export const demandUrl = url('demand');
export const contractUrl = url('contract');
/** Undefined for a value that has no drawing. */
export const neighbourMarkUrl = (icons: Icons): string | undefined =>
  urls.get(`${icons.by}-${icons.points > 0 ? 'plus' : 'minus'}${Math.abs(icons.points)}`);

export interface MarkOptions {
  /** Width and height of the drawing in px; the plate adds a little around it. */
  readonly size?: number;
  /** Replaces the usual tooltip and accessible text. */
  readonly title?: string;
  /** Skip for screen readers: the text beside it already says it. The tooltip stays. */
  readonly hidden?: boolean;
}

function mark(src: string, title: string, { size = 16, hidden = false, title: own }: MarkOptions, plate?: string): string {
  const text = escapeHtml(own ?? title);
  return `<span class="mk" title="${text}" ${hidden ? 'aria-hidden="true"' : `role="img" aria-label="${text}"`}${
    plate ? ` style="background:${plate}"` : ''}><img src="${src}" alt="" width="${size}" height="${size}"></span>`;
}

/** A room type's icon on a plate in the type's colour. */
export const typeIcon = (type: number, options: MarkOptions = {}) =>
  mark(typeIconUrl(type), TYPE_NAMES[type]!, options, TYPE_COLOURS[type]);

/** typeIcon with the type's name after it. */
export const typeLabel = (type: number, options: MarkOptions = {}) =>
  `<span class="mk-label">${typeIcon(type, { ...options, hidden: true })} ${TYPE_NAMES[type]}</span>`;

/** The bonus a room of this type pays when it becomes airtight. */
export const sealIcon = (type: number, options: MarkOptions = {}) =>
  mark(sealIconUrl(type), `Airtight ${TYPE_NAMES[type]!.toLowerCase()}: ${sealBonus(type, config)}`, options, TYPE_COLOURS[type]);

export function neighbourText(icons: Icons): string {
  const points = icons.points > 0 ? `+${icons.points}` : `−${-icons.points}`;
  const types = icons.types.map((t) => TYPE_NAMES[t]).join(' / ');
  return icons.by === 'link'
    ? `${points} for each linked ${types} room (joined by hatches, directly or through corridors and the hub)`
    : `${points} for each ${types} room that shares a wall (touching)`;
}

/** The link or touch mark with its points, then the types that count. Empty for a room without icons. */
export function neighbourMark(icons: Icons | null, { size = 22, title, hidden = false }: MarkOptions = {}): string {
  if (!icons) return '';
  const text = title ?? neighbourText(icons);
  const src = neighbourMarkUrl(icons);
  const points = icons.points > 0 ? `+${icons.points}` : `−${-icons.points}`;
  const first = src ? mark(src, text, { size: Math.max(20, size), hidden: true, title: text })
    : `<b>${points} ${icons.by === 'link' ? 'linked' : 'shares a wall'}</b>`;
  return `<span class="mk-neighbour" title="${escapeHtml(text)}" ${hidden ? 'aria-hidden="true"' : `role="img" aria-label="${escapeHtml(text)}"`}>${
    first}${icons.types.map((t) => typeIcon(t, { size, hidden: true, title: text })).join('')}</span>`;
}

export const blockedMark = (options: MarkOptions = {}) => mark(blockedHatchUrl, 'Blocked hatch: lose 1 point', options);
export const bountyMark = (options: MarkOptions = {}) =>
  mark(bountyUrl, 'Bounty: coins for buying a room that has been left on the shelf', options);
export const demandMark = (options: MarkOptions = {}) =>
  mark(demandUrl, 'Demand: end-game points for having the most rooms of a demanded type', options);
export const contractMark = (options: MarkOptions = {}) => mark(contractUrl, 'Contract: points for completing a public goal', options);
/** The pictures of two sealing bonuses, also used where coins and tomatoes are counted. */
export const coinMark = (options: MarkOptions = {}) => mark(url('seal-coins'), 'Coins', options);
export const tomatoMark = (options: MarkOptions = {}) => mark(url('seal-tomato'), 'Tomatoes, 1 point each', options);
export const tubeMark = (options: MarkOptions = {}) => mark(url('seal-corridor'), 'Corridor', options);

/** The mark for a row of the score table, beside the row's name; a gap of the same width where there is none. */
export function scoreMark(part: string, options: MarkOptions = {}): string {
  const o = { hidden: true, ...options };
  if (part === 'blocked') return blockedMark(o);
  if (part === 'quarters') return typeIcon(0, o);
  if (part === 'gardens') return tomatoMark(o);
  if (part === 'contracts') return contractMark(o);
  if (part === 'demand') return demandMark(o);
  if (part === 'coins') return coinMark(o);
  return `<span class="mk-gap" aria-hidden="true" style="width:${(o.size ?? 16) + 4}px"></span>`;
}
