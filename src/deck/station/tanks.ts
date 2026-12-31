import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const { Tank } = ModuleType;

/** Closed, bulky bodies (rounds, blocks, twin frames); every hatch of a tank is on the same side. Sorted by size. */
export const ROOMS = [
  room(Tank, 'Expired Oxygen', ['#', '#'], '00N'),
  room(Tank, 'Pickle Barrel', ['###'], '10S'),
  room(Tank, 'Discount Hydrazine', ['####'], '00S 30S'),
  room(Tank, 'The Sloshing Hammer', ['###', '.#.'], '11S'),
  room(Tank, 'Dented Thermos', ['##', '##'], '00W 01W'),
  room(Tank, 'Leftover Gravy Boat', ['###', '###'], '11S'),
  room(Tank, 'Lucky Horseshoe Sump', ['#..#', '####'], '00N 30N'),
  room(Tank, 'Septic Capsule', ['.#.', '###', '###', '.#.'], '13S'),
  room(Tank, 'Salami Casing', ['##', '##', '##', '##'], '00W 03W'),
  room(Tank, 'Bulging Bladder', ['.###.', '#####'], '11S 31S'),
  room(Tank, 'Condemned Grain Silo', ['.#.', '###', '###', '###', '.#.'], '14S'),
  room(Tank, 'Bulk Slurry Drum', ['.###.', '#####', '.###.'], '12S 32S'),
  room(Tank, 'Surplus Pressure Cooker', ['.##.', '####', '####', '.##.'], '02S 32S'),
  room(Tank, 'Slosh Dumbbell', ['###', '###', '.#.', '###', '###'], '00W 04W'),
  room(Tank, 'The Mother Load', ['.###.', '#####', '#####', '.###.'], '13S 33S'),
];
