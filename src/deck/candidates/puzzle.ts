/**
 * Candidate deck "puzzle first": 60 different rooms, each its own small fitting problem. Notes:
 * docs/deck-candidates/puzzle.md.
 *
 * The type is told without colour by the first of these that fits:
 *   quarters: a solid 2x2 block
 *   garden:   a courtyard (a row or column of the outline has a gap)
 *   tank:     every door on one square
 *   engine:   four squares long, or a straight bar
 *   reactor:  anything else: a small bent shape
 *
 * Each row: name, outline (rows split by '/'), doors as "xy" + side, printed points, likes/dislikes ('+', '-' or '').
 */
import { ModuleType, type ModuleDef, type Side } from '../../engine/types.ts';

const { Quarters, Garden, Tank, Engine, Reactor } = ModuleType;
const SIDES: Record<string, Side> = { N: 0, E: 1, S: 2, W: 3 };

/** What each type likes and dislikes. */
const LIKES = [Garden, Tank, Garden, Reactor, Engine];
const HATES = [Engine, Reactor, Quarters, Quarters, Tank];

type Row = readonly [name: string, outline: string, doors: string, points: number, names: '+' | '-' | ''];

function build(type: ModuleType, rows: readonly Row[]): ModuleDef[] {
  return rows.map(([name, outline, doors, points, names]) => ({
    name,
    type,
    points,
    icons: names === '' ? null : { points: names === '+' ? 2 : -2, by: 'touch', types: [(names === '+' ? LIKES : HATES)[type]!] },
    cells: outline.split('/').flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: doors.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
  }));
}

const quarters = build(Quarters, [
  ['Broom Closet Suite', '##/##', '00W', 5, ''],
  ['Frat Pod', '##/##', '00N 11E 11S', 5, '+'],
  ['Corner Office, No Office', '.##/###', '10N 01W 21S', 5, ''],
  ['Capsule Motel Leftovers', '..##/####', '01W 30E 11S', 5, '-'],
  ['The Snoring Ward', '.##./####', '10N 01S 31E', 5, '-'],
  ['Repossessed Penthouse', '###/###', '00N 20N 11S', 5, ''],
  ['Lightly Haunted Dorm', '###/###', '00W 10N 21E 11S', 5, '+'],
  ['Timeshare, Week 53', '..#/.##/###', '20N 02W 22S', 5, ''],
  ['Solitary, With Window', '.#./.##/###', '10N 02W 22E', 5, '-'],
  ['Bunk Bed Surplus', '.###/###.', '30E 01W', 4, '+'],
  ['Mom\'s Orbital Basement', '.#./###/.##', '10N 01W 21E 22S', 5, '+'],
  ['Grand Central Couch', '.##/.##/##.', '10N 21E 02W 12S', 6, '-'],
]);

const gardens = build(Garden, [
  ['Forgotten Salad Bar', '#.#/###', '11S', 4, ''],
  ['Weeds (Organic)', '#.#/###', '00N 20N', 3, '+'],
  ['Tomato Gutter', '#.#/###', '00W 20E 11S', 3, '+'],
  ['Allotment Dispute', '.#.#/####', '10N 30N 01W', 4, '-'],
  ['Zucchini Overflow', '.#.#/####', '10W 31S', 3, '+'],
  ['The Compost Annex', '#..#/####', '00E 30W 11S', 7, '-'],
  ['Retired Cactus Farm', '#..#/####', '00N 30N', 4, ''],
  ['Mushroom Situation', '.###/##.#', '30E 01W 11S', 4, '+'],
  ['Hydroponic Spaghetti', '.##/..#/###', '10W 02N 22E', 5, ''],
  ['Jungle, Some Assembly', '.##/.#./###', '20N 02N 22E 11W', 5, '-'],
  ['Kudzu Containment', '.##/##./.##', '10N 20E 01W 22S', 5, '-'],
  ['Astro-Turf Remnant', '.###/##.#', '01W 31S', 3, ''],
]);

const tanks = build(Tank, [
  ['Mystery Soup Drum', '##', '00W', 6, ''],
  ['Pickle Barrel', '###', '10N', 6, '+'],
  ['Dented Thermos', '#./##', '01W', 6, '-'],
  ['Septic Lollipop', '###/.#./.#.', '12S', 7, '-'],
  ['Inflatable Cross', '.#./###/.#.', '12S', 6, '+'],
  ['Discount Hydrazine', '#../###', '00N', 6, ''],
  ['The Sloshing Hammer', '###/.#.', '11W 11E', 6, '+'],
  ['Recycled Coffee', '.##/##.', '20N 20E', 7, '-'],
  ['Expired Oxygen', '####', '30N 30E', 6, ''],
  ['Spare Bladder', '####/.#..', '11W 11S 11E', 8, '-'],
  ['Leftover Gravy Boat', '#../#../###', '00W 00N 00E', 6, '+'],
  ['Ex-Fire Extinguisher', '.##/##./.#.', '12W 12S 12E', 7, ''],
]);

const engines = build(Engine, [
  ['Two-Stroke Wonder', '###', '00W 20E', 5, ''],
  ['Octopus Exhaust', '####', '00W 10N 30E', 5, '-'],
  ['Rusty Afterburner', '...#/####', '30N 01W', 5, '+'],
  ['Sputtering Trio', '..#./####', '01W 31E 20N', 5, '+'],
  ['Wobbly Thruster', '..##/###.', '30E 01W 11N', 5, ''],
  ['Leaf Blower, Modified', '...#/...#/####', '30N 02W 22S', 5, '-'],
  ['Lawnmower of the Void', '..#./..#./####', '20N 02W 32E', 5, '+'],
  ['Backfiring Triplets', '...#/####/...#', '30N 32S 01W', 6, '-'],
  ['Surplus Booster Fork', '..#./..##/###.', '20N 31E 02W 22S', 6, '-'],
  ['The Coughing Trident', '.#../.###/##..', '10N 31E 02W', 5, ''],
  ['Jury-Rigged Pinwheel', '...#/####/#...', '30N 02S 01W 31E', 6, ''],
  ['Grandpa\'s V8 Cluster', '..#./####/.#..', '01W 31E 12S', 5, '+'],
]);

const reactors = build(Reactor, [
  ['Hamster-Wheel Core', '#./##', '00N 11E', 6, '+'],
  ['Yard-Sale Isotope', '#./##', '00E 11N', 8, ''],
  ['Fusion-ish', '#../###', '00W 21E 11S', 6, ''],
  ['Ticking Teakettle', '#../###', '00E 11N 01S', 5, '-'],
  ['Glowing Doorstop', '###/.#.', '00W 20E 11S', 6, ''],
  ['Do Not Lick', '.##/##.', '20E 01W 11S', 6, '-'],
  ['Warranty Void Core', '#../#../###', '00N 22E', 6, '-'],
  ['Uranium Piñata', '###/.#./.#.', '00W 20N 12E', 6, '-'],
  ['Slightly Critical', '..#/.##/##.', '20W 11N', 8, '+'],
  ['Tepid Fusion', '.#./.##/##.', '10N 21E 02W', 5, '+'],
  ['Microwave With Ambition', '.##/.#./##.', '20E 02W', 6, '+'],
  ['Meltdown-ish', '.#./###/.#.', '10N 01W 21E 12S', 6, ''],
]);

export const MODULES: readonly ModuleDef[] = [...quarters, ...gardens, ...tanks, ...engines, ...reactors];
