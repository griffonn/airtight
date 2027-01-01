import { ModuleType } from '../../engine/types.ts';
import { link, room, touch } from './room.ts';

const { Tank } = ModuleType;

/** Rounds, blocks, one wedge and one open sump; every hatch of a tank is on the same side. Sorted by size. */
export const ROOMS = [
  room(Tank, 'Expired Oxygen', ['#', '#'], '00N', 3, touch(2, ModuleType.Reactor)),
  room(Tank, 'Pickle Barrel', ['###'], '10S', 4, link(3, ModuleType.Garden)),
  room(Tank, 'Discount Hydrazine', ['####'], '00S 30S', 5, touch(-2, ModuleType.Engine)),
  room(Tank, 'The Sloshing Wedge', ['###', '.#.'], '11S', 5),
  room(Tank, 'Dented Thermos', ['##', '##'], '00W 01W', 5, link(2, ModuleType.Quarters)),
  room(Tank, 'Leftover Gravy Boat', ['###', '###'], '01S 21S', 4, link(2, ModuleType.Engine)),
  room(Tank, 'Lucky Horseshoe Sump', ['#...#', '#####'], '21N', 5),
  room(Tank, 'Salami Casing', ['##', '##', '##', '##'], '00W 03W', 6, touch(2, ModuleType.Tank, ModuleType.Reactor)),
  room(Tank, 'Septic Cube', ['###', '###', '###'], '02S 22S', 5, touch(-2, ModuleType.Quarters)),
  room(Tank, 'Bulging Bladder', ['#####', '#####'], '01S 41S', 6, link(2, ModuleType.Quarters, ModuleType.Garden)),
  room(Tank, 'Surplus Pressure Cooker', ['.##.', '####', '####', '.##.'], '02S 32S', 7),
  room(Tank, 'Bulk Slurry Drum', ['.###.', '#####', '#####', '.###.'], '13S 33S', 8, link(1, ModuleType.Engine, ModuleType.Reactor)),
  room(Tank, 'Double-Wide Slosh', ['###', '###', '###', '###', '###', '###'], '00W 05W', 8, touch(-1, ModuleType.Quarters, ModuleType.Engine)),
  room(Tank, 'Condemned Grain Silo', ['.##.', '####', '####', '####', '####', '.##.'], '01W 04W', 9, link(1, ModuleType.Quarters, ModuleType.Garden, ModuleType.Engine)),
  room(Tank, 'The Mother Load', ['####', '####', '####', '####', '####', '####'], '05S 35S', 9, link(1, ModuleType.Quarters, ModuleType.Engine, ModuleType.Reactor)),
];
