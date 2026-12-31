import { ModuleType } from '../../engine/types.ts';
import { dislikes, likes, room } from './room.ts';

const { Engine } = ModuleType;

/**
 * The front is north, the exhaust south: no hatch ever faces south, and the cells behind the tail stay empty.
 * Slim tails cost little space, wide ones a lot. Sorted by size.
 */
export const ROOMS = [
  room(Engine, 'Aerosol Thruster', ['#', '#'], '00N', 4),
  room(Engine, 'Bottle Rocket', ['#', '#', '#'], '00N 00W 00E', 4, likes(ModuleType.Tank)),
  room(Engine, 'Lit Stovepipe', ['#', '#', '#', '#'], '00N 00W 00E', 4),
  room(Engine, 'Two-Stroke Wonder', ['.#.', '###'], '01N 21N', 5, dislikes(ModuleType.Garden)),
  room(Engine, 'Bungee-Corded Boosters', ['##', '##'], '00N 10N', 5),
  room(Engine, 'Dented Funnel', ['.##.', '####'], '01N 31N', 4, likes(ModuleType.Reactor)),
  room(Engine, 'Leaf Blower, Modified', ['##', '##', '##'], '00N 10N', 5, dislikes(ModuleType.Quarters)),
  room(Engine, 'Muffler, No Warranty', ['#...#', '#####'], '00N 21N 40N', 6),
  room(Engine, 'Surplus Nose Cone', ['..#..', '.###.', '#####'], '20N 11W 31E', 5, dislikes(ModuleType.Garden)),
  room(Engine, 'Rusty Afterburner', ['#####', '#####'], '20N 00W 40E', 6),
  room(Engine, 'Long Haul Clunker', ['##', '##', '##', '##', '##', '##'], '00N 10N', 6, likes(ModuleType.Tank)),
  room(Engine, 'Tapered Regret', ['..##..', '.####.', '######'], '11N 41N 02W 52E', 6),
  room(Engine, 'Big Bad Backfire', ['###', '###', '###', '###', '###'], '10N 01W 21E', 8, dislikes(ModuleType.Quarters)),
  room(Engine, 'Overdue Freight Pusher', ['###', '###', '###', '###', '###', '###'], '10N 02W 22E', 8, likes(ModuleType.Reactor)),
  room(Engine, 'Salvaged Booster Block', ['#####', '#####', '#####', '#####'], '20N 01W 41E', 8),
];
