import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const G = ModuleType.Garden;

/**
 * Gardens: thin beds, triangles, domes and half-rings. Hatches that face into a half-ring are sealed by building there:
 * two cells across a 2-wide opening, a straight tube across a 3-wide one, anything that fits against a single hatch.
 */
export const ROOMS = [
  room(G, 'Mouldy Window Box', ['##'], '00W'),
  room(G, 'Dripping Herb Gutter', ['###'], '00S 20S'),
  room(G, 'Suspicious Corner Planter', ['#.', '##'], '00N 11E'),
  room(G, 'Tomato Tunnel', ['####'], '00W 30E'),
  room(G, 'Cracked Cupola', ['.#.', '###'], '11S'),
  room(G, 'Long Bean Trellis', ['######'], '10N 40N'),
  room(G, 'Bent Croquet Hoop', ['####', '#..#'], '00W 30E 01E 31W'),
  room(G, 'Weedy Courtyard', ['#####', '#...#'], '20N 20S'),
  room(G, 'Overgrown Atrium', ['#####', '#...#', '#...#'], '20N 02E 42W'),
  room(G, 'Slumping Compost Heap', ['..#..', '.###.', '#####'], '20N 02W 42E'),
  room(G, 'Bruised Grow Dome', ['.##.', '####', '####', '.##.'], '01W 31E'),
  room(G, 'Algae Horseshoe', ['#####', '#####', '#...#'], '20N 02E 42W'),
  room(G, 'Oval Mushroom Orbit', ['.##.', '####', '####', '####', '.##.'], '10N 32E 14S'),
  room(G, 'Kudzu Containment Dome', ['.##.', '####', '####', '####', '####', '.##.'], '01W 31E 04W 34E'),
  room(G, 'Leaky Rice Paddy', ['######', '######', '##..##', '##..##'], '00W 50E 13E 43W'),
];
