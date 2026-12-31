import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const G = ModuleType.Garden;

/**
 * Gardens: thin growing beds around empty space. Hatches that face into that space are sealed by building there:
 * two cells across the Croquet Hoop, a stake in each slot of the Trellis, a straight tube in the Atrium and the
 * Racetrack, a T-shaped room up into the Bell Jar, anything with an end hatch inside the Ferris Farm.
 */
export const ROOMS = [
  room(G, 'Mouldy Window Box', ['##'], '00W'),
  room(G, 'Dripping Herb Gutter', ['###'], '00S 20S'),
  room(G, 'Cracked Cupola', ['.#.', '###'], '11S'),
  room(G, 'Suspicious Seed Tray', ['##', '##'], '00N 10N'),
  room(G, 'Tomato Tunnel', ['####'], '00W 30E'),
  room(G, 'Weedy Courtyard', ['#.#', '###'], '11S'),
  room(G, 'Compost Crossroads', ['.#.', '###', '.#.'], '10N 01W 21E'),
  room(G, 'Bent Croquet Hoop', ['####', '#..#'], '01E 31W'),
  room(G, 'Salvaged Salad Wheel', ['###', '#.#', '###'], '10N 01W 21E 12S'),
  room(G, 'Rusty Trellis', ['#.#.#', '#####'], '11N 31N 21S'),
  room(G, 'Leaky Bell Jar', ['..#..', '.###.', '##.##', '#...#'], '20N 21S 03E 43W'),
  room(G, 'Algae Racetrack', ['#####', '#...#', '#####'], '20S 01E 41W 22S'),
  room(G, 'Overgrown Atrium', ['#####', '#...#', '#...#', '##.##'], '20N 01E 41W'),
  room(G, 'Ferris Wheel Farm', ['.###.', '##.##', '#...#', '##.##', '.###.'], '20N 24N'),
  room(G, 'Kudzu Lattice', ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'], '10N 30N 23S'),
];
