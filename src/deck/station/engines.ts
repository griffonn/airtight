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
  room(Engine, 'Muffler, No Warranty', ['####', '#..#'], '00N 30N'),
  room(Engine, 'Dented Funnel', ['.##.', '####'], '01N 31N'),
  room(Engine, 'Leaf Blower, Modified', ['###', '#.#', '#.#'], '10N'),
  room(Engine, 'Rusty Afterburner', ['.###.', '#####'], '20N 10W 30E'),
  room(Engine, 'Three-Burner Stove', ['#####', '#.#.#'], '20N 00W 40E'),
  room(Engine, 'Surplus Nose Cone', ['..#..', '.###.', '#####'], '20N 11W 31E'),
  room(Engine, 'Long Haul Clunker', ['##', '##', '##', '##', '##'], '00N 10N'),
  room(Engine, 'Salvaged Twin Boosters', ['#####', '#####', '#...#'], '20N 00W 40E'),
  room(Engine, 'Wobbly Twin', ['###', '###', '###', '#.#', '#.#'], '10N 01W 21E'),
  room(Engine, 'Big Bad Backfire', ['###', '###', '###', '###', '###'], '10N 02W 22E'),
];
