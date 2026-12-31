import { ModuleType, type ModuleDef } from '../../engine/types.ts';

export const likes = (type: ModuleType): ModuleDef['names'] => ({ type, sign: 1 });
export const dislikes = (type: ModuleType): ModuleDef['names'] => ({ type, sign: -1 });

/**
 * A room from rows of '#' and hatches written as "xy" + side, e.g. room(2, 'Fuel Drum', ['##'], '00W').
 *
 * An engine fires from the side opposite the one hatch side that nothing answers: the checker makes sure there is one.
 */
export function room(
  type: ModuleType, name: string, picture: readonly string[], hatches: string, points: number, names: ModuleDef['names'] = null,
): ModuleDef {
  const sides = hatches.split(' ').map((h) => 'NESW'.indexOf(h[2]!));
  const exhaust = [0, 1, 2, 3].find((s) => !sides.includes(s) && sides.includes((s + 2) % 4)) as 0 | 1 | 2 | 3 | undefined;
  return {
    name, type, points, names,
    ...(type === ModuleType.Engine && exhaust !== undefined && { exhaust }),
    cells: picture.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), 'NESW'.indexOf(h[2]!) as 0 | 1 | 2 | 3] as const),
  };
}
