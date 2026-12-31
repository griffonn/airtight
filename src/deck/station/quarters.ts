import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const Q = ModuleType.Quarters;

/** Quarters: full hulls, mostly rectangles and H frames, with doors in flat walls on several sides. */
export const ROOMS = [
  room(Q, 'Coffin Bunk', ['##'], '00W 10E'),
  room(Q, 'Leaky Crew Can', ['###'], '00W 20E 10S'),
  room(Q, 'Four-Bed Closet', ['##', '##'], '00W 10E'),
  room(Q, 'Porch Light Cabin', ['.#.', '###'], '10N 01W 21E'),
  room(Q, 'Night Shift Tube', ['####'], '00N 30N'),
  room(Q, 'Secondhand Capsule', ['.##.', '####'], '01W 31E'),
  room(Q, 'Timeshare Duplex', ['###', '###'], '00N 20N 11S'),
  room(Q, 'Landlord\'s Annex', ['###', '#..', '###'], '10N 01W 12S'),
  room(Q, 'Split-Level Sublet', ['#..#', '####', '#..#'], '00W 31E 02W'),
  room(Q, 'Patched Inflatable', ['.##.', '####', '.##.'], '10N 01W 31E 12S'),
  room(Q, 'Padded Panic Cube', ['###', '###', '###'], '10N 01W 21E 12S'),
  room(Q, 'Condemned Longhouse', ['#####', '#####'], '10N 30N 11S 31S'),
  room(Q, 'Two Bad Neighbours', ['#..#', '#..#', '####', '####'], '00N 30N 02W 32E'),
  room(Q, 'Divorced Dorms', ['##.##', '#####', '##.##'], '01W 41E'),
  room(Q, 'Overbooked Barracks', ['#####', '#####', '#####'], '20N 01W 41E'),
];
