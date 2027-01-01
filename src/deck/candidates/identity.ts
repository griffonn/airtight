/**
 * Candidate deck "identity": 60 different rooms; each type has one rule about which way its hatches face.
 *
 * Count the directions (turning or mirroring a room does not change the answer):
 *   tank:     one way (all hatches on one side)      2 hatches, two oddballs with 1
 *   reactor:  two opposite ways                      2 hatches, some with 3
 *   quarters: two ways round a corner                2 hatches, some with 3
 *   garden:   three ways                             3 hatches
 *   engine:   all four ways                          4 hatches
 *
 * Outline, size and hatch positions vary freely. Printed points: base (quarters 5, garden 4, tank 6, engine 6,
 * reactor 6), +1 for 6 cells, -1 for 2 cells, +1 for a third hatch on reactor or quarters,
 * -1 if the room likes a type, +1 if it dislikes one; a few hand corrections.
 *
 * Each row: name, picture ('#' is a cell, rows go down), hatches as "xy" + side, printed points, named neighbor.
 */
import { ModuleType, type ModuleDef, type Side } from '../../engine/types.ts';

const { Quarters, Garden, Tank, Engine, Reactor } = ModuleType;

type Names = ModuleDef['icons'];
type Row = readonly [name: string, picture: readonly string[], hatches: string, points: number, names: Names];

const likes = (type: ModuleType): Names => ({ points: 2, by: 'touch', types: [type] });
const hates = (type: ModuleType): Names => ({ points: -2, by: 'touch', types: [type] });
const SIDES: Record<string, Side> = { N: 0, E: 1, S: 2, W: 3 };

function build(type: ModuleType, rows: readonly Row[]): ModuleDef[] {
  return rows.map(([name, picture, hatches, points, names]) => ({
    name,
    type,
    points,
    icons: names,
    cells: picture.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
  }));
}

const quarters = build(Quarters, [
  ['The Broom Closet Suite', ['.#', '##'], '10N 01W', 4, likes(Reactor)],
  ['Bunk Bed Surplus', ['##.', '.##'], '00N 21E', 5, null],
  ['Coffin-Class Cabin', ['#..', '###'], '00W 01S', 4, likes(Reactor)],
  ['Sock Drawer Studio', ['###', '.#.'], '00S 20E 11S', 5, likes(Garden)],
  ['Capsule Motel Leftovers', ['.##', '###'], '20N 01W', 4, likes(Reactor)],
  ['Gently Used Nursery', ['#..', '###', '..#'], '00W 11S', 5, null],
  ['Timeshare, Week 53', ['###', '#.#'], '00W 10S', 4, likes(Garden)],
  ['Futon of Regret', ['#..', '##.', '.##'], '00N 00W 11N', 5, likes(Reactor)],
  ['Mom\'s Orbital Basement', ['.#..', '####', '.#..'], '01N 31E', 6, null],
  ['Lightly Haunted Dorm', ['.#..', '####', '..#.'], '10N 31E', 5, likes(Reactor)],
  ['Repossessed Penthouse', ['...#', '####', '#...'], '30E 21S 31S', 6, likes(Garden)],
  ['Frat Pod', ['##..', '.###', '..#.'], '00S 31S 22W', 6, likes(Reactor)],
]);

const garden = build(Garden, [
  ['Forgotten Salad Bar', ['###'], '00W 10N 20E', 4, null],
  ['Tomato Gutter', ['###', '..#'], '00N 20E 21S', 3, likes(Quarters)],
  ['Astro-Turf Remnant', ['####'], '00W 10N 20S', 4, null],
  ['Retired Cactus Farm', ['##', '##'], '00N 10E 01W', 5, hates(Engine)],
  ['Zucchini Overflow', ['..#', '###', '..#'], '20N 01W 22E', 4, null],
  ['Mushroom Situation', ['####', '...#'], '00S 30N 31E', 3, likes(Quarters)],
  ['Allotment Dispute', ['.#.', '###', '.#.'], '10E 01S 21N', 5, hates(Engine)],
  ['Weeds (Organic)', ['.##', '###'], '10N 10W 20E', 4, null],
  ['Kudzu Containment', ['.###', '##..'], '10N 30S 01W', 4, null],
  ['The Compost Annex', ['####', '.##.'], '00W 20N 21S', 3, likes(Quarters)],
  ['Jungle, Some Assembly', ['#...', '####', '#...'], '00N 11S 02E', 5, null],
  ['Hydroponic Spaghetti', ['#.#', '###', '.#.'], '00N 21S 12W', 6, hates(Engine)],
]);

const tank = build(Tank, [
  ['Mystery Soup Drum', ['##'], '00W', 6, null],
  ['Dented Thermos', ['.#', '##'], '10E 11E', 5, likes(Garden)],
  ['Spare Spit Tank', ['###'], '00N 10N', 6, null],
  ['Flat Cola Keg', ['##.', '.##'], '00W 11W', 7, null],
  ['Recycled Coffee', ['#..', '###'], '00N 21N', 5, likes(Garden)],
  ['Pickle Barrel', ['.#.', '###'], '10N 01N', 6, null],
  ['Leftover Gravy Vat', ['###', '..#', '..#'], '10N 20N', 7, null],
  ['Sloshing Sausage', ['..#', '###', '#..'], '20E 02E', 5, likes(Garden)],
  ['Expired Oxygen', ['####', '..#.'], '00N 30N', 6, null],
  ['Discount Hydrazine', ['####', '#..#'], '10S 01S', 7, null],
  ['Grey Water Torpedo', ['#..', '###', '#.#'], '11N 21N', 7, null],
  ['Gently Leaking Silo', ['.###', '##..', '.#..'], '01S', 7, null],
]);

const engine = build(Engine, [
  ['Two-Stroke Wonder', ['##'], '00N 00W 10E 10S', 4, likes(Tank)],
  ['Backfiring Triplets', ['###'], '00N 00W 20E 20S', 6, null],
  ['Rusty Afterburner', ['##', '##'], '00N 10E 01W 11S', 7, hates(Garden)],
  ['Sputtering Manifold', ['####'], '00W 10N 20S 30E', 6, null],
  ['Wobbly Thruster', ['###', '.#.'], '00W 10N 20E 11S', 6, null],
  ['Leaf Blower, Modified', ['.###', '##..'], '10W 20N 30E 11S', 5, likes(Tank)],
  ['Grandpa\'s V8 Cluster', ['###', '#..', '#..'], '00N 10S 01W 02E', 6, null],
  ['Octopus Exhaust', ['..#.', '####'], '20N 20E 01S 01W', 7, hates(Garden)],
  ['Jury-Rigged Pinwheel', ['.#.', '###', '#..'], '10W 01N 21S 02E', 6, null],
  ['Surplus Booster Cross', ['.###', '.#..', '##..'], '20N 11W 02S 12E', 6, likes(Tank)],
  ['The Coughing Comet', ['##.', '.##', '.##'], '10N 11W 21E 12S', 7, null],
  ['Lawnmower of the Void', ['###', '##.', '#..'], '10N 20E 01W 11S', 7, hates(Garden)],
]);

const reactor = build(Reactor, [
  ['Microwave With Ambition', ['##'], '00W 10E', 7, hates(Quarters)],
  ['Hamster-Wheel Core', ['#.', '##'], '00N 11S', 6, null],
  ['Tepid Fusion', ['##', '##'], '00N 01S', 7, hates(Quarters)],
  ['Yard-Sale Isotope', ['.##', '##.'], '10N 11S', 5, likes(Engine)],
  ['Slightly Critical', ['####'], '00W 30E', 7, hates(Quarters)],
  ['Glowing Doorstop', ['#..', '##.', '.##'], '00E 01W', 6, null],
  ['Warranty Void Core', ['####', '...#'], '20S 30N', 5, likes(Engine)],
  ['Do Not Lick', ['.#.', '###', '.#.'], '10E 10W 12E', 8, hates(Quarters)],
  ['Meltdown-ish', ['..#', '###', '.#.'], '20W 01W 12E', 7, null],
  ['Uranium Piñata', ['.#.#', '####'], '01N 21S', 8, hates(Quarters)],
  ['Ticking Teakettle', ['####', '..##'], '10S 20N 21S', 7, likes(Engine)],
  ['Grandma\'s Pile', ['.###', '###.'], '20N 30N 01S', 9, hates(Quarters)],
]);

export const MODULES: readonly ModuleDef[] = [...quarters, ...garden, ...tank, ...engine, ...reactor];
