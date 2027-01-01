import { ModuleType, type ModuleDef } from '../../engine/types.ts';
import { link, room, touch } from './room.ts';

const { Reactor } = ModuleType;

/** Rectangles, drums, horseshoes and wedges. The station runs through every one: hatches sit on two opposite sides. */
export const ROOMS: readonly ModuleDef[] = [
  room(Reactor, 'Jump-Started Battery', ['##'], '00W 10E', 4, link(2, ModuleType.Engine)),
  room(Reactor, 'Blown Fuse', ['###'], '10N 10S', 4, touch(-1, ModuleType.Quarters, ModuleType.Engine, ModuleType.Reactor)),
  room(Reactor, 'Salvaged Truss', ['####'], '00W 30E', 5, link(3, ModuleType.Garden)),
  room(Reactor, 'Chipped Doorstop', ['.#.', '###'], '01W 21E', 5),
  room(Reactor, 'Daisy-Chained Power Strip', ['##', '##'], '00N 10N 01S 11S', 5, link(1, ModuleType.Quarters, ModuleType.Garden, ModuleType.Engine)),
  room(Reactor, 'Horseshoe Magnet', ['#...#', '#####'], '21N 21S', 5),
  room(Reactor, 'Spent Fuel Rack', ['####', '####'], '00W 30E 01S 31S', 6, touch(-2, ModuleType.Reactor)),
  room(Reactor, 'Extension Cord Junction', ['###', '###', '###'], '00W 02W 21E', 5, link(2, ModuleType.Quarters, ModuleType.Engine)),
  room(Reactor, 'Secondhand Pyramid', ['..#..', '.###.', '#####'], '20N 02W 42E', 5),
  room(Reactor, 'Overwound Electromagnet', ['#####', '#####'], '00N 40N 21S', 6, touch(-2, ModuleType.Quarters, ModuleType.Engine)),
  room(Reactor, 'Dented Pressure Cooker', ['.###.', '#####', '#####', '.###.'], '20N 13S 33S', 8, touch(1, ModuleType.Tank)),
  room(Reactor, 'Bargain Bin Tokamak', ['#....#', '#....#', '######', '######'], '00E 50W 03W 53E', 7),
  room(Reactor, 'Gold Foil Drum', ['.####.', '######', '######', '.####.'], '10N 40N 13S 43S', 9, touch(1, ModuleType.Garden)),
  room(Reactor, 'Leaky Radiator', ['####', '####', '####', '####', '####'], '00W 04W 32E', 7, touch(1, ModuleType.Garden, ModuleType.Tank)),
  room(Reactor, 'Mostly International Station', ['######', '######', '######', '######'], '00W 50E 03W 53E', 9, link(1, ModuleType.Quarters, ModuleType.Tank)),
];
