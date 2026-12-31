import type { ModuleDef, ModuleType } from '../../engine/types.ts';

/**
 * A room from rows of '#' and hatches written as "xy" + side, e.g. room(2, 'Fuel Drum', ['##'], '00W').
 * Points and liked or disliked types come later, when the deck is balanced.
 */
export function room(
  type: ModuleType, name: string, picture: readonly string[], hatches: string, points = 5, names: ModuleDef['names'] = null,
): ModuleDef {
  return {
    name, type, points, names,
    cells: picture.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), 'NESW'.indexOf(h[2]!) as 0 | 1 | 2 | 3] as const),
  };
}
