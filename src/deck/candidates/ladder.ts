/**
 * "Safe or risky": 60 different rooms. Each type runs from safe and modest to risky and rewarding, but the risk comes
 * from a different place on each card: more hatches, a sprawling outline, hatches in awkward places, a neighbour it
 * wants or cannot stand. Notes: docs/deck-candidates/ladder.md.
 *
 * Outline and hatches tell the type, so colour is never needed:
 *   quarters: has a 2x2 block
 *   gardens:  six squares, crooked (no straight mirror line), no 2x2
 *   reactors: three to five squares, crooked
 *   tanks:    mirrored, every hatch on one square
 *   engines:  mirrored, hatches on two or more squares
 */
import { ModuleType, type ModuleDef, type Side } from '../../engine/types.ts';

const { Quarters: Q, Garden: G, Tank: T, Engine: E, Reactor: R } = ModuleType;

/** Name, outline (rows go down), hatches as "xy" + side, printed points, liked (+) or disliked (-) type. */
type Room = readonly [name: string, outline: string, hatches: string, points: number, about?: readonly [1 | -1, ModuleType]];

const SIDES: Record<string, Side> = { N: 0, E: 1, S: 2, W: 3 };

const build = (type: ModuleType, rooms: readonly Room[]): ModuleDef[] => rooms.map(([name, outline, hatches, points, about]) => ({
  name,
  type,
  points,
  icons: about ? { points: 2 * about[0], by: 'touch', types: [about[1]] } : null,
  cells: outline.split(' ').flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
  hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
}));

const quarters = build(Q, [
  ['Broom Closet Suite', '## ##', '00W 10E', 5],
  ['Economy Coffin Bunk', '## ##', '00W 00N', 3, [1, G]],
  ['Gently Used Nursery', '## ## #.', '00N 02S', 5, [-1, E]],
  ['Solitary, With Window', '### ###', '00W 20E', 5],
  ['Timeshare, Week 53', '##. .## .##', '00W 10E 22S', 5],
  ['Repossessed Penthouse', '##.. ####', '00N 01W 31E', 4, [1, T]],
  ['The Snoring Ward', '##. ### .#.', '00N 21E 12S', 6, [-1, R]],
  ['Frat Deck', '#### .##.', '00W 30N 21S', 6, [-1, T]],
  ['Lightly Haunted Dorm', '### .## .#.', '00N 20E 12S', 4, [1, E]],
  ['Grand Central Couch', '### ##. #..', '00N 20E 02S 11S', 6],
  ['Couchsurfer Junction', '##. ### #..', '00W 10N 21E 02S', 4, [1, R]],
  ['Mom\'s Orbital Basement', '###. .###', '00N 11S 31E 31S', 7, [-1, G]],
]);

const gardens = build(G, [
  ['Forgotten Salad Bar', '#... #### ...#', '00N 32S', 4],
  ['Weeds (Organic)', '#.#. ####', '01S 31S', 3, [1, Q]],
  ['Lonely Bonsai Deck', '#.. ### .#. .#.', '00N 13S', 4, [-1, E]],
  ['Zucchini Overflow', '#.# ### ..#', '00W 22S', 2, [1, R]],
  ['Hydroponic Spaghetti', '##.. .#.. .###', '00W 10N 32E', 4],
  ['Astro-Turf Remnant', '###. ..## ..#.', '00N 31E 22S', 5, [-1, Q]],
  ['Mushroom Situation', '#... ##.. .###', '00N 11N 32E', 3, [1, T]],
  ['Allotment Dispute', '.#.. #### ..#.', '10N 01W 22S', 5, [-1, T]],
  ['Tomato Gutter', '#... ###. ..##', '00W 00N 01S 32E', 4],
  ['Kudzu Containment', '##. .#. .## ..#', '00W 10E 12W 23S', 6],
  ['Jungle, Some Assembly', '.#. ### #.. #..', '10N 01W 21E 03S', 4, [1, E]],
  ['Compost Cascade', '..# ### #.. #..', '20N 01W 21E 03S', 7, [-1, R]],
]);

const tanks = build(T, [
  ['Mystery Soup Drum', '##', '00W', 6],
  ['Recycled Coffee', '### .#.', '11S', 5, [1, Q]],
  ['Lucky Horseshoe Sump', '#.# ###', '11S', 7, [-1, E]],
  ['Inflatable Cross', '.#. ### .#.', '12S', 6],
  ['Dented Thermos', '###', '20N 20E', 5, [1, G]],
  ['Septic Lollipop', '### .#. .#.', '12W 12E', 7, [-1, R]],
  ['Discount Hydrazine', '####', '00N 00W', 7, [-1, Q]],
  ['Leftover Gravy Boat', '#..# ####', '00W 00N', 6],
  ['Pickle Barrel', '#.# ### .#.', '12W 12S', 5, [1, E]],
  ['Expired Oxygen', '####', '00N 00W 00S', 7],
  ['Ex-Fire Extinguisher', '.#. ### .#.', '10W 10N 10E', 6, [1, R]],
  ['The Sloshing Hammer', '### .#.', '11W 11S 11E', 8, [-1, G]],
]);

const engines = build(E, [
  ['Two-Stroke Wonder', '##', '00W 10E', 5],
  ['Leaf Blower, Modified', '### .#.', '00W 20E', 4, [1, T]],
  ['Wobbly Thruster', '#.# ###', '00N 20N', 5],
  ['Grandpa\'s V8 Cluster', '#..# ####', '00N 30N', 6, [-1, Q]],
  ['Sputtering Trio', '###', '00W 10N 20E', 4, [1, Q]],
  ['The Coughing Trident', '### .#. .#.', '00W 20E 12S', 5],
  ['Surplus Booster Fork', '#.# ### .#.', '00N 20N 12S', 6, [-1, G]],
  ['Lawnmower of the Void', '.#. ### .#.', '10N 01W 21E', 4, [1, G]],
  ['Backfiring Horseshoe', '#.# ###', '00W 21E 11S', 6, [-1, T]],
  ['Jury-Rigged Pinwheel', '.#. ### .#.', '10N 01W 21E 12S', 5],
  ['Octopus Exhaust', '####', '00N 10S 20N 30S', 7, [-1, R]],
  ['Rusty Afterburner', '#..# ####', '00W 30E 11S 21S', 5, [1, R]],
]);

const reactors = build(R, [
  ['Hamster-Wheel Core', '#. ##', '00N 11E', 5],
  ['Glowing Doorstop', '.## ##.', '10N 01S', 5, [-1, Q]],
  ['Fusion-ish', '#.. ###', '00W 21E', 4, [1, Q]],
  ['Yard-Sale Isotope', '#.. #.. ###', '00N 22E', 5],
  ['Warranty Void Core', '#. ##', '00W 01S 11E', 6, [-1, G]],
  ['Do Not Lick', '.## ##.', '20E 01W 01S', 4, [1, T]],
  ['Ticking Teakettle', '#... ####', '00N 11S 31E', 5],
  ['Tepid Fusion', '##.. .###', '00W 11S 31N', 4, [1, G]],
  ['Critical-ish Noodle', '.## ##. .#.', '10N 01W 12S', 6, [-1, T]],
  ['Uranium Piñata', '#.. ###', '00N 01W 21N 21S', 6, [-1, E]],
  ['Meltdown-ish', '##. .#. .##', '00W 10N 12W 22E', 5, [1, E]],
  ['Microwave on Overtime', '.## ##.', '10N 20E 01W 11S', 6],
]);

export const MODULES: readonly ModuleDef[] = [...quarters, ...gardens, ...tanks, ...engines, ...reactors];
