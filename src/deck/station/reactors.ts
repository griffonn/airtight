import { ModuleType, type ModuleDef } from '../../engine/types.ts';
import { dislikes, likes, room } from './room.ts';

const { Reactor } = ModuleType;

/** Rectangles, drums, horseshoes and wedges. The station runs through every one: hatches sit on two opposite sides. */
export const ROOMS: readonly ModuleDef[] = [
  room(Reactor, 'Jump-Started Battery', ['##'], '00W 10E', 4),
  room(Reactor, 'Blown Fuse', ['###'], '10N 10S', 4, dislikes(ModuleType.Tank)),
  room(Reactor, 'Salvaged Truss', ['####'], '00W 30E', 5),
  room(Reactor, 'Chipped Doorstop', ['.#.', '###'], '01W 21E', 5, likes(ModuleType.Engine)),
  room(Reactor, 'Daisy-Chained Power Strip', ['##', '##'], '00N 10N 01S 11S', 5),
  room(Reactor, 'Horseshoe Magnet', ['#...#', '#####'], '21N 21S', 5, likes(ModuleType.Quarters)),
  room(Reactor, 'Spent Fuel Rack', ['####', '####'], '00W 30E 01S 31S', 6, dislikes(ModuleType.Garden)),
  room(Reactor, 'Extension Cord Junction', ['###', '###', '###'], '00W 02W 21E', 5),
  room(Reactor, 'Secondhand Pyramid', ['..#..', '.###.', '#####'], '20N 02W 42E', 5, likes(ModuleType.Engine)),
  room(Reactor, 'Overwound Electromagnet', ['#####', '#####'], '00N 40N 21S', 6),
  room(Reactor, 'Dented Pressure Cooker', ['.###.', '#####', '#####', '.###.'], '20N 13S 33S', 8, dislikes(ModuleType.Tank)),
  room(Reactor, 'Bargain Bin Tokamak', ['#....#', '#....#', '######', '######'], '00E 50W 03W 53E', 7),
  room(Reactor, 'Gold Foil Drum', ['.####.', '######', '######', '.####.'], '10N 40N 13S 43S', 9, dislikes(ModuleType.Garden)),
  room(Reactor, 'Leaky Radiator', ['####', '####', '####', '####', '####'], '00W 04W 32E', 7, likes(ModuleType.Quarters)),
  room(Reactor, 'Mostly International Station', ['######', '######', '######', '######'], '00W 50E 03W 53E', 9),
];
