import { ModuleType, type ModuleDef } from '../../engine/types.ts';
import { room } from './room.ts';

const { Reactor } = ModuleType;

/** Trusses, wings, combs, cores and rings. The station runs through every one: hatches sit on two opposite sides. */
export const ROOMS: readonly ModuleDef[] = [
  room(Reactor, 'Jump-Started Battery', ['##'], '00W 10E'),
  room(Reactor, 'Blown Fuse', ['###'], '10N 10S'),
  room(Reactor, 'Duct-Taped Tee', ['###', '.#.'], '00W 20E'),
  room(Reactor, 'Salvaged Truss', ['####'], '00W 30E'),
  room(Reactor, 'Daisy-Chained Power Strip', ['##', '##'], '00N 10N 01S 11S'),
  room(Reactor, 'Three-Way Splitter', ['.#.', '###', '.#.'], '10N 01W 21E'),
  room(Reactor, 'Horseshoe Magnet', ['#..#', '####'], '01W 31E'),
  room(Reactor, 'Overwound Electromagnet', ['###', '.#.', '###'], '10N 02S 22S'),
  room(Reactor, 'Condemned Cooling Tower', ['.###.', '#####'], '01W 41E'),
  room(Reactor, 'Spent Fuel Rack', ['####', '####'], '00W 30E'),
  room(Reactor, 'Extension Cord Junction', ['###', '###', '###'], '10N 01W 21E 12S'),
  room(Reactor, 'Gold Foil Drum', ['.###.', '#####', '.###.'], '01W 41E'),
  room(Reactor, 'Mostly International Station', ['#...#', '#...#', '#####', '#...#', '#...#'], '02W 42E 22S'),
  room(Reactor, 'Leaky Radiator', ['#.#.#', '#.#.#', '#.#.#', '#####'], '03W 43E'),
  room(Reactor, 'Bargain Bin Tokamak', ['.###.', '##.##', '#...#', '##.##', '.###.'], '20N 02W 42E 24S'),
];
