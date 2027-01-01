import { ModuleType } from '../../engine/types.ts';
import { link, room, touch } from './room.ts';

const { Engine } = ModuleType;

/**
 * The front is north, the exhaust south: no hatch ever faces south, and the cells behind the tail stay empty.
 * Slim tails cost little space, wide ones a lot. Sorted by size.
 */
export const ROOMS = [
  room(Engine, 'Aerosol Thruster', ['#', '#'], '00N', 4, link(3, ModuleType.Tank)),
  room(Engine, 'Bottle Rocket', ['#', '#', '#'], '00N 00W 00E', 5, link(2, ModuleType.Quarters, ModuleType.Tank)),
  room(Engine, 'Lit Stovepipe', ['#', '#', '#', '#'], '00N 00W 00E', 7, touch(-1, ModuleType.Quarters, ModuleType.Tank, ModuleType.Garden)),
  room(Engine, 'Two-Stroke Wonder', ['.#.', '###'], '01N 21N', 6),
  room(Engine, 'Bungee-Corded Boosters', ['##', '##'], '00N 10N', 5, touch(3, ModuleType.Engine)),
  room(Engine, 'Dented Funnel', ['.##.', '####'], '01N 31N', 4, link(2, ModuleType.Reactor)),
  room(Engine, 'Leaf Blower, Modified', ['##', '##', '##'], '00N 10N', 8, touch(-2, ModuleType.Garden)),
  room(Engine, 'Muffler, No Warranty', ['#...#', '#####'], '00N 21N 40N', 6),
  room(Engine, 'Surplus Nose Cone', ['..#..', '.###.', '#####'], '20N 11W 31E', 6),
  room(Engine, 'Rusty Afterburner', ['#####', '#####'], '20N 00W 40E', 4, link(2, ModuleType.Tank, ModuleType.Reactor)),
  room(Engine, 'Long Haul Clunker', ['##', '##', '##', '##', '##', '##'], '00N 10N', 6, link(2, ModuleType.Quarters)),
  room(Engine, 'Tapered Regret', ['..##..', '.####.', '######'], '11N 41N 02W 52E', 6, link(1, ModuleType.Quarters, ModuleType.Tank, ModuleType.Reactor)),
  room(Engine, 'Big Bad Backfire', ['###', '###', '###', '###', '###'], '10N 01W 21E', 8, touch(-1, ModuleType.Quarters, ModuleType.Garden)),
  room(Engine, 'Overdue Freight Pusher', ['###', '###', '###', '###', '###', '###'], '10N 02W 22E', 7, link(1, ModuleType.Quarters, ModuleType.Reactor)),
  room(Engine, 'Salvaged Booster Block', ['#####', '#####', '#####', '#####'], '20N 01W 41E', 7, touch(2, ModuleType.Engine)),
];
