import { ModuleType } from '../../engine/types.ts';
import { dislikes, likes, room } from './room.ts';

const G = ModuleType.Garden;

/**
 * Gardens: thin beds, triangles, domes and half-rings. Hatches that face into a half-ring are sealed by building there:
 * two cells across a 2-wide opening, a straight tube across a 3-wide one, anything that fits against a single hatch.
 */
export const ROOMS = [
  room(G, 'Mouldy Window Box', ['##'], '00W', 3),
  room(G, 'Dripping Herb Gutter', ['###'], '00S 20S', 3, likes(ModuleType.Quarters)),
  room(G, 'Suspicious Corner Planter', ['#.', '##'], '00N 11E', 3),
  room(G, 'Tomato Tunnel', ['####'], '00W 30E', 4, dislikes(ModuleType.Engine)),
  room(G, 'Cracked Cupola', ['.#.', '###'], '11S', 4),
  room(G, 'Long Bean Trellis', ['######'], '10N 40N 00W 50E', 4, likes(ModuleType.Tank)),
  room(G, 'Bent Croquet Hoop', ['#####', '#...#'], '00W 40E 01E 41W', 5, dislikes(ModuleType.Reactor)),
  room(G, 'Weedy Courtyard', ['#####', '#...#'], '20S 00W 40E', 5),
  room(G, 'Overgrown Atrium', ['#####', '#...#', '#...#'], '20N 02E 42W', 5, dislikes(ModuleType.Engine)),
  room(G, 'Slumping Compost Heap', ['..#..', '.###.', '#####'], '20N 02W 42E', 5),
  room(G, 'Bruised Grow Dome', ['.##.', '####', '####', '.##.'], '10N 01W 32E 23S', 6, likes(ModuleType.Quarters)),
  room(G, 'Algae Horseshoe', ['#####', '#####', '#...#'], '00W 40E 02E 42W', 6),
  room(G, 'Oval Mushroom Orbit', ['.##.', '####', '####', '####', '.##.'], '10N 32E 14S', 7, dislikes(ModuleType.Reactor)),
  room(G, 'Kudzu Containment Dome', ['.##.', '####', '####', '####', '####', '.##.'], '01W 31E 04W 34E', 7, likes(ModuleType.Tank)),
  room(G, 'Leaky Rice Paddy', ['######', '######', '##..##', '##..##'], '00W 50E 13E 43W', 9),
];
