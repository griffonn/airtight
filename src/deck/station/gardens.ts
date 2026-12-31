import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const G = ModuleType.Garden;

/**
 * Gardens: growing beds around empty space. Hatches that face into that space are sealed by building there: two cells
 * across the Croquet Hoop, two pieces or a three-cell room with a hatch at each end of one side in the Racetrack, a
 * T-shaped room (or two tubes) in the Atrium, one end hatch in the Mushroom Orbit and the Containment Ring.
 */
export const ROOMS = [
  room(G, 'Mouldy Window Box', ['##'], '00W'),
  room(G, 'Dripping Herb Gutter', ['###'], '00S 20S'),
  room(G, 'Suspicious Corner Planter', ['#.', '##'], '00N 11E'),
  room(G, 'Cracked Cupola', ['.#.', '###'], '11S'),
  room(G, 'Tomato Tunnel', ['####'], '00W 30E'),
  room(G, 'Compost Crossroads', ['.#.', '###', '.#.'], '10N 01W 21E'),
  room(G, 'Bent Croquet Hoop', ['####', '#..#'], '01E 31W'),
  room(G, 'Weedy Courtyard', ['#...#', '#####'], '21S'),
  room(G, 'Salvaged Salad Wheel', ['###', '#.#', '###'], '10N 01W 21E 12S'),
  room(G, 'Bruised Grow Dome', ['.#.', '###', '###', '.#.'], '10N 02W 22E'),
  room(G, 'Algae Racetrack', ['#####', '#...#', '#####'], '01E 41W 02W 42E'),
  room(G, 'Overgrown Atrium', ['#####', '#...#', '#...#', '##.##'], '20N 20S 02E 42W'),
  room(G, 'Oval Mushroom Orbit', ['.##.', '####', '#..#', '####', '.##.'], '10N 02E 14S'),
  room(G, 'Ferris Wheel Farm', ['.###.', '##.##', '#...#', '##.##', '.###.'], '20N 24N'),
  room(G, 'Kudzu Containment Ring', ['#####', '#...#', '#...#', '#...#', '#####'], '02W 42E 24N'),
];
