/**
 * The 60-module deck. Design rules, value formula and tables: docs/rules/deck.md.
 *
 * Each row: name, picture ('#' is a cell, rows go down), hatches as "xy" + side, printed points, named neighbor.
 * The deck does not depend on the pricing rule.
 *
 * Shape tells the type, so colour is never needed:
 *   quarters: has a 2x2 block
 *   garden:   5-6 cells, lopsided (no straight mirror line), no 2x2
 *   tank:     mirrored shape, every hatch on one cell (the valve)
 *   engine:   mirrored shape, hatches on two or more cells
 *   reactor:  a kink of 3-4 cells (small L, big L or S)
 */
import { ModuleType, type ModuleDef, type Side } from '../engine/types.ts';

const { Quarters, Garden, Tank, Engine, Reactor } = ModuleType;

type Icons = ModuleDef['icons'];
type Row = readonly [name: string, picture: readonly string[], hatches: string, points: number, icons: Icons];

const likes = (type: ModuleType): Icons => ({ points: 2, by: 'touch', types: [type] });
const hates = (type: ModuleType): Icons => ({ points: -2, by: 'touch', types: [type] });
const SIDES: Record<string, Side> = { N: 0, E: 1, S: 2, W: 3 };

function build(type: ModuleType, rows: readonly Row[]): ModuleDef[] {
  return rows.map(([name, picture, hatches, points, icons]) => ({
    name,
    type,
    points,
    icons,
    cells: picture.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
  }));
}

const quarters = build(Quarters, [
  ['The Broom Closet Suite', ['##', '##'], '00W', 4, likes(Garden)],
  ['Solitary, With Window', ['###', '###'], '11S', 6, null],
  ['Bunk Bed Surplus', ['##', '##'], '00N 11S', 4, likes(Reactor)],
  ['Capsule Motel Leftovers', ['##', '##', '#.'], '00W 10E', 5, hates(Tank)],
  ['Mom\'s Orbital Basement', ['###', '###'], '01W 21E', 5, likes(Garden)],
  ['Repossessed Penthouse', ['##..', '####'], '00N 31E', 6, hates(Engine)],
  ['Timeshare, Week 53', ['##.', '.##', '.##'], '00W 22S', 6, null],
  ['The Snoring Ward', ['##.', '###', '.#.'], '00N 21E 12S', 5, likes(Reactor)],
  ['Frat Pod', ['####', '.##.'], '00W 30E 11S', 6, hates(Tank)],
  ['Gently Used Nursery', ['##', '##', '#.'], '00N 11E 02S', 7, hates(Engine)],
  ['Lightly Haunted Dorm', ['###', '.##', '.#.'], '00W 20E 12W', 7, null],
  ['Grand Central Couch', ['###', '##.', '#..'], '00N 20E 02S 11S', 8, null],
]);

const gardens = build(Garden, [
  ['Forgotten Salad Bar', ['#...', '####'], '00N', 4, likes(Quarters)],
  ['Mushroom Situation', ['#..', '##.', '.##'], '22E', 7, hates(Engine)],
  ['The Compost Annex', ['##.', '.#.', '.##'], '00W', 7, null],
  ['Tomato Gutter', ['##..', '.###'], '00W 31E', 5, likes(Tank)],
  ['Astro-Turf Remnant', ['#..', '#..', '###'], '00N 22E', 5, null],
  ['Zucchini Overflow', ['.#..', '####'], '10N 01W', 6, hates(Reactor)],
  ['Weeds (Organic)', ['#.#.', '####'], '00N 31E', 6, hates(Engine)],
  ['Retired Cactus Farm', ['#...', '####', '...#'], '00W 32S', 6, likes(Quarters)],
  ['Kudzu Containment', ['.##', '##.', '.#.'], '10N 01W 12S', 8, hates(Reactor)],
  ['Hydroponic Spaghetti', ['##..', '.#..', '.###'], '00W 11W 32E', 7, likes(Tank)],
  ['Allotment Dispute', ['#.#', '###', '#..'], '00N 20N 02S', 6, null],
  ['Jungle, Some Assembly', ['#...', '##..', '.###'], '00N 01W 11N 32E', 9, null],
]);

const tanks = build(Tank, [
  ['Mystery Soup Drum', ['##'], '00W', 6, null],
  ['Recycled Coffee', ['###'], '00W', 7, hates(Quarters)],
  ['Expired Oxygen', ['####'], '00W', 7, likes(Garden)],
  ['The Sloshing Hammer', ['###', '.#.'], '11S', 6, likes(Engine)],
  ['Septic Lollipop', ['###', '.#.', '.#.'], '12S', 9, hates(Reactor)],
  ['Lucky Horseshoe Sump', ['#.#', '###'], '11S', 8, null],
  ['Inflatable Cross', ['.#.', '###', '.#.'], '12S', 8, null],
  ['Dented Thermos', ['##'], '00W 00N', 5, likes(Engine)],
  ['Pickle Barrel', ['###'], '10N 10S', 7, hates(Reactor)],
  ['Discount Hydrazine', ['####'], '00W 00S', 6, hates(Quarters)],
  ['Leftover Gravy Boat', ['#.#', '###'], '00N 00W', 6, likes(Garden)],
  ['Ex-Fire Extinguisher', ['###', '.#.'], '11W 11E', 7, null],
]);

const engines = build(Engine, [
  ['Two-Stroke Wonder', ['##'], '00W 10E', 4, likes(Tank)],
  ['Lawnmower of the Void', ['###', '.#.'], '00W 20E', 6, hates(Garden)],
  ['Rusty Afterburner', ['####'], '00W 30N', 5, likes(Reactor)],
  ['Wobbly Thruster', ['#.#', '###'], '00N 20N', 7, hates(Quarters)],
  ['Leaf Blower, Modified', ['###', '.#.', '.#.'], '00W 12S', 7, null],
  ['Sputtering Trio', ['###'], '00W 10N 20E', 5, likes(Tank)],
  ['Backfiring Triplets', ['###', '.#.'], '00N 20N 11S', 6, hates(Garden)],
  ['Surplus Booster Fork', ['#.#', '###', '.#.'], '00N 20N 12S', 7, null],
  ['The Coughing Trident', ['###', '.#.', '.#.'], '00W 20E 12S', 6, likes(Reactor)],
  ['Grandpa\'s V8 Cluster', ['#..#', '####'], '00N 30N 11S', 7, hates(Quarters)],
  ['Jury-Rigged Pinwheel', ['.#.', '###', '.#.'], '10N 01W 21E 12S', 8, null],
  ['Octopus Exhaust', ['####'], '00W 10N 20S 30E', 7, null],
]);

const reactors = build(Reactor, [
  ['Microwave With Ambition', ['#.', '##'], '00N', 4, hates(Tank)],
  ['Glowing Doorstop', ['.##', '##.'], '01W', 4, null],
  ['Hamster-Wheel Core', ['#.', '##'], '00N 11E', 3, likes(Engine)],
  ['Fusion-ish', ['#..', '###'], '00W 21E', 3, likes(Quarters)],
  ['Do Not Lick', ['.##', '##.'], '20E 01S', 4, hates(Garden)],
  ['Yard-Sale Isotope', ['#..', '###'], '00N 11S', 4, null],
  ['Slightly Critical', ['.##', '##.'], '10N 11S', 5, hates(Tank)],
  ['Warranty Void Core', ['#.', '##'], '00W 01S 11E', 4, hates(Garden)],
  ['Tepid Fusion', ['#..', '###'], '00N 01W 21E', 4, likes(Engine)],
  ['Uranium Piñata', ['.##', '##.'], '20N 01W 11S', 4, likes(Quarters)],
  ['Ticking Teakettle', ['#..', '###'], '00W 11N 21S', 5, null],
  ['Meltdown-ish', ['.##', '##.'], '10N 20E 01W 11S', 5, null],
]);

export const MODULES: readonly ModuleDef[] = [...quarters, ...gardens, ...tanks, ...engines, ...reactors];
