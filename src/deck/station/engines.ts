import { ModuleType } from '../../engine/types.ts';
import { room } from './room.ts';

const { Engine } = ModuleType;

/**
 * The front is north, the exhaust south: no hatch ever faces south, and the cells behind the tail stay empty.
 * Slim tails cost little space, flared ones a lot. Sorted by size.
 */
export const ROOMS = [
  room(Engine, 'Aerosol Thruster', ['#', '#'], '00N'),
  room(Engine, 'Bottle Rocket', ['#', '#', '#'], '00N 00W 00E'),
  room(Engine, 'Lit Stovepipe', ['#', '#', '#', '#'], '00N'),
  room(Engine, 'Two-Stroke Wonder', ['###', '.#.'], '00N 20N'),
  room(Engine, 'Bungee-Corded Boosters', ['##', '##'], '00N 10N'),
  room(Engine, 'Leaf Blower, Modified', ['.#.', '.#.', '###'], '10N'),
  room(Engine, 'Wobbly Twin', ['.#.', '###', '#.#'], '10N 01W 21E'),
  room(Engine, 'Muffler, No Warranty', ['####', '#..#'], '10N 20N'),
  room(Engine, 'Three-Burner Stove', ['#####', '#.#.#'], '20N 00W 40E'),
  room(Engine, 'Rusty Afterburner', ['.##.', '.##.', '####'], '10N 20N'),
  room(Engine, 'Repo\'d Space Tug', ['###', '###', '.#.', '###'], '10N 01W 21E'),
  room(Engine, 'Salvaged Twin Boosters', ['.#.#.', '.###.', '.#.#.', '##.##'], '10N 30N'),
  room(Engine, 'Surplus Missile', ['..#..', '..#..', '.###.', '#####', '#...#'], '20N 12W 32E'),
  room(Engine, 'The Coughing Trident', ['..#..', '#.#.#', '#####', '#.#.#'], '20N 01N 41N'),
  room(Engine, 'Big Bad Backfire', ['..#..', '.###.', '#####', '.#.#.', '##.##'], '20N 11W 31E'),
];
