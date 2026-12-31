import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const { Tank } = ModuleType;

/** Rounds, blocks, one wedge and one open sump; every hatch of a tank is on the same side. Sorted by size. */
export const ROOMS = [
  room(Tank, 'Expired Oxygen', ['#', '#'], '00N'),
  room(Tank, 'Pickle Barrel', ['###'], '10S'),
  room(Tank, 'Discount Hydrazine', ['####'], '00S 30S'),
  room(Tank, 'The Sloshing Wedge', ['###', '.#.'], '11S'),
  room(Tank, 'Dented Thermos', ['##', '##'], '00W 01W'),
  room(Tank, 'Leftover Gravy Boat', ['###', '###'], '11S'),
  room(Tank, 'Lucky Horseshoe Sump', ['#...#', '#####'], '11N 31N'),
  room(Tank, 'Salami Casing', ['##', '##', '##', '##'], '00W 03W'),
  room(Tank, 'Septic Cube', ['###', '###', '###'], '12S'),
  room(Tank, 'Bulging Bladder', ['#####', '#####'], '01S 41S'),
  room(Tank, 'Surplus Pressure Cooker', ['.##.', '####', '####', '.##.'], '02S 32S'),
  room(Tank, 'Bulk Slurry Drum', ['.###.', '#####', '#####', '.###.'], '13S 33S'),
  room(Tank, 'Double-Wide Slosh', ['###', '###', '###', '###', '###', '###'], '00W 05W'),
  room(Tank, 'Condemned Grain Silo', ['.##.', '####', '####', '####', '####', '.##.'], '01W 04W'),
  room(Tank, 'The Mother Load', ['####', '####', '####', '####', '####', '####'], '05S 35S'),
];
