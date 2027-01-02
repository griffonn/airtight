/** Names, colours and one-line explanations, so that every part of the UI says the same. */
import type { Config, Icons, ModuleDef } from '../../engine/types.ts';

export const TYPE_NAMES = ['Quarters', 'Garden', 'Tank', 'Engine', 'Reactor'] as const;
export const TYPE_COLOURS = ['#738ce8', '#43bd78', '#b0f0e2', '#e4622c', '#dcc0f6'] as const; // design/marks/palette.json
export const SEAT_COLOURS = ['#4fc3f7', '#ffb74d', '#aed581', '#f48fb1'] as const;
/** The code says tube; players read corridor. */
export const TUBE_NAMES = ['Crossing', 'Long corridor', 'Elbow'] as const;

export function sealBonus(type: number, config: Config, def?: ModuleDef, exhaustCellCount = 0): string {
  return [
    'at game end, 2 points per room on the way to the hub (max 6)',
    `a tomato now and one more each round, up to ${def ? def.hatches.length + 1 : 'hatches + 1'}`,
    '1 free corridor',
    `${config.engineCoinsPerExhaustCell} coins per exhaust cell${def ? ` (${config.engineCoinsPerExhaustCell * exhaustCellCount})` : ''}`,
    'one extra action',
  ][type]!;
}

/** sealBonus in a word or two, to stand beside its icon. */
export function sealShort(type: number, config: Config, exhaustCellCount: number): string {
  return ['hub distance', 'tomatoes', 'free corridor', `+${config.engineCoinsPerExhaustCell * exhaustCellCount}`, 'extra action'][type]!;
}

export function iconsText(icons: Icons | null): string {
  if (!icons) return '';
  const each = icons.points > 0 ? `+${icons.points}` : `${icons.points}`;
  const types = icons.types.map((t) => TYPE_NAMES[t]).join(' / ');
  return icons.by === 'link' ? `${each} for each linked ${types}` : `${each} for each ${types} that shares a wall`;
}

/** `short` is the rule in a few words, for the play screen. */
export const CONTRACT_TEXT = [
  { name: 'One of Each', short: 'All 5 room types', text: 'Have rooms of all five types.' },
  { name: 'Birds of a Feather', short: '3 of a type touching', text: 'Three rooms of one type connected by touching.' },
  { name: 'Hold Your Breath', short: '7 airtight rooms', text: 'Seven airtight rooms.' },
  { name: 'Going in Circles', short: 'A loop of 3+ rooms', text: 'A loop of hatch connections through at least three rooms.' },
  { name: 'Group Hug', short: 'A room touching 4+', text: 'One room touching four or more other rooms.' },
] as const;

export const SCORE_PARTS = [
  ['printed', 'Rooms'], ['neighbours', 'Neighbour icons'], ['blocked', 'Blocked hatches'], ['quarters', 'Airtight quarters'],
  ['gardens', 'Tomatoes'], ['contracts', 'Contracts'], ['demand', 'Demand'], ['coins', 'Coins'],
] as const;

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
