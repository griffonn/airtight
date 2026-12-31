import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const Q = ModuleType.Quarters;

/** Quarters: full, solid hulls with no holes, and doors in flat walls on several sides. */
export const ROOMS = [
  room(Q, 'Coffin Bunk', ['##'], '00W 10E'),
  room(Q, 'Leaky Crew Can', ['###'], '00W 20E 10S'),
  room(Q, 'Four-Bed Closet', ['##', '##'], '00W 10E'),
  room(Q, 'Porch Light Cabin', ['.#.', '###'], '10N 01W 21E'),
  room(Q, 'Night Shift Tube', ['####'], '10N 20N'),
  room(Q, 'Secondhand Capsule', ['.##.', '####'], '01W 31E'),
  room(Q, 'Timeshare Duplex', ['###', '###'], '00N 20N 11S'),
  room(Q, 'Landlord\'s Annex', ['###', '###', '.#.'], '00W 20E 12S'),
  room(Q, 'Split-Level Sublet', ['##.##', '.###.'], '00N 40N 21S'),
  room(Q, 'Patched Inflatable', ['.##.', '####', '.##.'], '10N 20N 01W 31E'),
  room(Q, 'Padded Panic Cube', ['###', '###', '###'], '10N 01W 21E 12S'),
  room(Q, 'Condemned Condo', ['.##.', '.##.', '####', '####'], '10N 20N 03W 33E'),
  room(Q, 'Divorced Dorms', ['##.##', '#####', '##.##'], '01W 41E'),
  room(Q, 'Three Bad Neighbours', ['#.#.#', '#####', '#####'], '20N 01W 41E 22S'),
  room(Q, 'Overbooked Barracks', ['#####', '#####', '#####'], '20N 01W 41E'),
];
