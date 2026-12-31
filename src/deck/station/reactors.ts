import { ModuleType, type ModuleDef } from '../../engine/types.ts';
import { room } from './room.ts';

const { Reactor } = ModuleType;

/** Rectangles, drums, horseshoes and wedges. The station runs through every one: hatches sit on two opposite sides. */
export const ROOMS: readonly ModuleDef[] = [
  room(Reactor, 'Jump-Started Battery', ['##'], '00W 10E'),
  room(Reactor, 'Blown Fuse', ['###'], '10N 10S'),
  room(Reactor, 'Salvaged Truss', ['####'], '00W 30E'),
  room(Reactor, 'Chipped Doorstop', ['.#.', '###'], '01W 21E'),
  room(Reactor, 'Daisy-Chained Power Strip', ['##', '##'], '00N 10N 01S 11S'),
  room(Reactor, 'Horseshoe Magnet', ['#...#', '#####'], '21N 21S'),
  room(Reactor, 'Spent Fuel Rack', ['####', '####'], '00W 30E'),
  room(Reactor, 'Extension Cord Junction', ['###', '###', '###'], '00W 02W 21E'),
  room(Reactor, 'Secondhand Pyramid', ['..#..', '.###.', '#####'], '02W 42E'),
  room(Reactor, 'Overwound Electromagnet', ['#####', '#####'], '00N 40N 21S'),
  room(Reactor, 'Dented Pressure Cooker', ['.###.', '#####', '#####', '.###.'], '20N 13S 33S'),
  room(Reactor, 'Bargain Bin Tokamak', ['#....#', '#....#', '######', '######'], '00E 50W 03W 53E'),
  room(Reactor, 'Gold Foil Drum', ['.####.', '######', '######', '.####.'], '10N 40N 13S 43S'),
  room(Reactor, 'Leaky Radiator', ['####', '####', '####', '####', '####'], '00W 04W 32E'),
  room(Reactor, 'Mostly International Station', ['######', '######', '######', '######'], '00W 50E'),
];
