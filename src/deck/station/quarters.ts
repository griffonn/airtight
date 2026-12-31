import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const Q = ModuleType.Quarters;

/** Quarters: mostly rectangles, with hatches on several sides. The one half-ring takes a 2-cell room across its mouth. */
export const ROOMS = [
  room(Q, 'Coffin Bunk', ['##'], '00W 10E'),
  room(Q, 'Leaky Crew Can', ['###'], '00W 20E 10S'),
  room(Q, 'Four-Bed Closet', ['##', '##'], '00W 10E'),
  room(Q, 'Night Shift Tube', ['####'], '00N 30N'),
  room(Q, 'Porch Light Cabin', ['.#.', '###'], '10N 01W 21E'),
  room(Q, 'Timeshare Duplex', ['###', '###'], '00N 20N 11S'),
  room(Q, 'Secondhand Capsule', ['####', '####'], '01W 31E'),
  room(Q, 'Split-Level Sublet', ['####', '#..#', '#..#'], '00W 30E 02E 32W'),
  room(Q, 'Padded Panic Cube', ['###', '###', '###'], '10N 01W 21E'),
  room(Q, 'Two Bad Neighbours', ['#####', '#####'], '01W 41E'),
  room(Q, 'Porthole Rotunda', ['.##.', '####', '####', '.##.'], '10N 01W 32E 23S'),
  room(Q, 'Overbooked Barracks', ['#####', '#####', '#####'], '20N 01W 41E'),
  room(Q, 'Recalled Sleep Drum', ['.##.', '####', '####', '####', '.##.'], '02W 31E 33E'),
  room(Q, 'Condemned Longhouse', ['######', '######', '######'], '10N 40N 12S 42S'),
  room(Q, 'Bulk-Discount Bunkhouse', ['####', '####', '####', '####', '####', '####'], '01W 31E 04W 34E'),
];
