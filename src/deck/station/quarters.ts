import { ModuleType } from '../../engine/types.ts';
import { link, room, touch } from './room.ts';

const Q = ModuleType.Quarters;

/** Quarters: mostly rectangles, with hatches on several sides. The one half-ring takes a 2-cell room across its mouth. */
export const ROOMS = [
  room(Q, 'Coffin Bunk', ['##'], '00W 10E', 2, touch(3, ModuleType.Tank)),
  room(Q, 'Leaky Crew Can', ['###'], '00W 20E 10S', 2, link(2, ModuleType.Tank)),
  room(Q, 'Four-Bed Closet', ['##', '##'], '00W 10E', 3, link(3, ModuleType.Quarters)),
  room(Q, 'Night Shift Tube', ['####'], '00N 30N', 3),
  room(Q, 'Porch Light Cabin', ['.#.', '###'], '10N 01W 21E', 4, link(2, ModuleType.Reactor)),
  room(Q, 'Timeshare Duplex', ['###', '###'], '00N 20N 11S', 3, link(2, ModuleType.Quarters, ModuleType.Garden)),
  room(Q, 'Secondhand Capsule', ['####', '####'], '01W 31E 00N 30N', 6, touch(-1, ModuleType.Quarters, ModuleType.Engine, ModuleType.Reactor)),
  room(Q, 'Split-Level Sublet', ['####', '#..#', '#..#'], '00W 30E 02E 32W', 7),
  room(Q, 'Padded Panic Cube', ['###', '###', '###'], '10N 01W 21E', 4, touch(-2, ModuleType.Engine, ModuleType.Reactor)),
  room(Q, 'Two Bad Neighbours', ['#####', '#####'], '01W 41E 20N', 6, touch(-2, ModuleType.Quarters)),
  room(Q, 'Porthole Rotunda', ['.##.', '####', '####', '.##.'], '10N 01W 32E 23S', 6),
  room(Q, 'Overbooked Barracks', ['#####', '#####', '#####'], '20N 01W 41E 22S', 6, link(1, ModuleType.Quarters, ModuleType.Garden, ModuleType.Tank)),
  room(Q, 'Recalled Sleep Drum', ['.##.', '####', '####', '####', '.##.'], '01W 31E 03W 33E', 7),
  room(Q, 'Condemned Longhouse', ['######', '######', '######'], '10N 40N 12S 42S', 7, link(1, ModuleType.Tank, ModuleType.Reactor)),
  room(Q, 'Bulk-Discount Bunkhouse', ['####', '####', '####', '####', '####', '####'], '01W 31E 04W 34E', 8, link(1, ModuleType.Garden)),
];
