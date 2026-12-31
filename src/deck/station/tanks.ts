import { ModuleType } from '../../engine/types.ts';
import { dislikes, likes, room } from './room.ts';

const { Tank } = ModuleType;

/** Rounds, blocks, one wedge and one open sump; every hatch of a tank is on the same side. Sorted by size. */
export const ROOMS = [
  room(Tank, 'Expired Oxygen', ['#', '#'], '00N', 3),
  room(Tank, 'Pickle Barrel', ['###'], '10S', 4, dislikes(ModuleType.Quarters)),
  room(Tank, 'Discount Hydrazine', ['####'], '00S 30S', 4),
  room(Tank, 'The Sloshing Wedge', ['###', '.#.'], '11S', 5, likes(ModuleType.Garden)),
  room(Tank, 'Dented Thermos', ['##', '##'], '00W 01W', 4),
  room(Tank, 'Leftover Gravy Boat', ['###', '###'], '01S 21S', 4, likes(ModuleType.Engine)),
  room(Tank, 'Lucky Horseshoe Sump', ['#...#', '#####'], '00N 21N 40N', 6, dislikes(ModuleType.Reactor)),
  room(Tank, 'Salami Casing', ['##', '##', '##', '##'], '00W 03W', 5),
  room(Tank, 'Septic Cube', ['###', '###', '###'], '02S 22S', 5, likes(ModuleType.Garden)),
  room(Tank, 'Bulging Bladder', ['#####', '#####'], '01S 41S', 6),
  room(Tank, 'Surplus Pressure Cooker', ['.##.', '####', '####', '.##.'], '02S 32S', 6, dislikes(ModuleType.Quarters)),
  room(Tank, 'Bulk Slurry Drum', ['.###.', '#####', '#####', '.###.'], '02S 23S 42S', 8),
  room(Tank, 'Double-Wide Slosh', ['###', '###', '###', '###', '###', '###'], '00W 05W', 8, dislikes(ModuleType.Reactor)),
  room(Tank, 'Condemned Grain Silo', ['.##.', '####', '####', '####', '####', '.##.'], '01W 04W', 9, likes(ModuleType.Engine)),
  room(Tank, 'The Mother Load', ['####', '####', '####', '####', '####', '####'], '05S 35S', 9),
];
