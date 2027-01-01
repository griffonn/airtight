/** The 32-bit action encoding described in types.ts. */
import { ActionKind, type Action } from './types.ts';

export const actionKind = (a: Action) => (a & 7) as ActionKind;
/** The shelf slot of a buy, or the tube shape of a tube. */
export const actionSlot = (a: Action) => (a >>> 3) & 7;
export const actionOrientation = (a: Action) => (a >>> 6) & 7;
export const actionX = (a: Action) => (a >>> 9) & 31;
export const actionY = (a: Action) => (a >>> 14) & 31;
export const actionPermutation = (a: Action) => (a >>> 3) & 127;

export const tagsAction = (permutation: number): Action => ActionKind.Tags | (permutation << 3);
export const buyAction = (slot: number, orientation: number, x: number, y: number): Action =>
  ActionKind.Buy | (slot << 3) | (orientation << 6) | (x << 9) | (y << 14);
export const tubeAction = (shape: number, orientation: number, x: number, y: number): Action =>
  ActionKind.Tube | (shape << 3) | (orientation << 6) | (x << 9) | (y << 14);
export const SCAVENGE: Action = ActionKind.Scavenge;
export const END_TURN: Action = ActionKind.EndTurn;
