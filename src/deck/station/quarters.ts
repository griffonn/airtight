import { ModuleType } from '../../engine/types.ts';
import { dislikes, likes, room } from './room.ts';

const Q = ModuleType.Quarters;

/** Quarters: mostly rectangles, with hatches on several sides. The one half-ring takes a 2-cell room across its mouth. */
export const ROOMS = [
  room(Q, 'Coffin Bunk', ['##'], '00W 10E', 3),
  room(Q, 'Leaky Crew Can', ['###'], '00W 20E 10S', 3, likes(ModuleType.Garden)),
  room(Q, 'Four-Bed Closet', ['##', '##'], '00W 10E', 4),
  room(Q, 'Night Shift Tube', ['####'], '00N 30N', 3, likes(ModuleType.Reactor)),
  room(Q, 'Porch Light Cabin', ['.#.', '###'], '10N 01W 21E', 4),
  room(Q, 'Timeshare Duplex', ['###', '###'], '00N 20N 11S', 4, dislikes(ModuleType.Tank)),
  room(Q, 'Secondhand Capsule', ['####', '####'], '01W 31E 00N 30N', 5, dislikes(ModuleType.Engine)),
  room(Q, 'Split-Level Sublet', ['####', '#..#', '#..#'], '00W 30E 02E 32W', 5),
  room(Q, 'Padded Panic Cube', ['###', '###', '###'], '10N 01W 21E', 4, likes(ModuleType.Reactor)),
  room(Q, 'Two Bad Neighbours', ['#####', '#####'], '01W 41E 20N', 6),
  room(Q, 'Porthole Rotunda', ['.##.', '####', '####', '.##.'], '10N 01W 32E 23S', 7, likes(ModuleType.Garden)),
  room(Q, 'Overbooked Barracks', ['#####', '#####', '#####'], '20N 01W 41E 22S', 7),
  room(Q, 'Recalled Sleep Drum', ['.##.', '####', '####', '####', '.##.'], '01W 31E 03W 33E', 7, dislikes(ModuleType.Engine)),
  room(Q, 'Condemned Longhouse', ['######', '######', '######'], '10N 40N 12S 42S', 8, dislikes(ModuleType.Tank)),
  room(Q, 'Bulk-Discount Bunkhouse', ['####', '####', '####', '####', '####', '####'], '01W 31E 04W 34E', 9),
];
