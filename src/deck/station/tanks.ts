import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const { Tank } = ModuleType;

/** Closed, bulky bodies; every hatch of a tank is on the same side. Sorted by size. */
export const ROOMS = [
  room(Tank, 'Expired Oxygen', ['#', '#'], '00N'),
  room(Tank, 'Pickle Barrel', ['###'], '10S'),
  room(Tank, 'Discount Hydrazine', ['####'], '10S 20S'),
  room(Tank, 'The Sloshing Hammer', ['###', '.#.'], '11S'),
  room(Tank, 'Dented Thermos', ['##', '##'], '00W 01W'),
  room(Tank, 'Lucky Horseshoe Sump', ['#.#', '###'], '00N 20N'),
  room(Tank, 'Inflatable Cross', ['.#.', '###', '.#.'], '12S'),
  room(Tank, 'Leftover Gravy Boat', ['###', '###'], '00N 20N'),
  room(Tank, 'Septic Lollipop', ['###', '###', '.#.'], '12S'),
  room(Tank, 'Bulging Bladder', ['.###.', '#####'], '11S 31S'),
  room(Tank, 'Condemned Grain Silo', ['.#.', '###', '###', '###'], '13S'),
  room(Tank, 'Triple-Decker Sump', ['#.#.#', '#####', '#####'], '12S 32S'),
  room(Tank, 'Slosh Dumbbell', ['###', '###', '.#.', '###', '###'], '00W 04W'),
  room(Tank, 'Twin Septic Silos', ['##.##', '##.##', '##.##', '.###.'], '10N 30N'),
  room(Tank, 'The Mother Load', ['.###.', '#####', '#####', '.###.'], '13S 33S'),
];
