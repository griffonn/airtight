/** The integer encoding described in types.ts. */
import { ActionKind, type Action } from './types.ts';

export const INDEX_SHIFT = 3;
export const T_SHIFT = 6;
export const X_SHIFT = 9;
export const Y_SHIFT = 14;

export const kindOf = (a: Action): number => a & 7;
export const indexOf = (a: Action): number => (a >>> INDEX_SHIFT) & 7;
export const orientationOf = (a: Action): number => (a >>> T_SHIFT) & 7;
export const xOf = (a: Action): number => (a >>> X_SHIFT) & 31;
export const yOf = (a: Action): number => (a >>> Y_SHIFT) & 31;
export const tagsOf = (a: Action): number => a >>> INDEX_SHIFT;

export const tagsAction = (permutation: number): Action => ActionKind.Tags | (permutation << INDEX_SHIFT);
/** A Buy or Tube action without its position. */
export const pieceKey = (kind: number, index: number, t: number): number =>
  kind | (index << INDEX_SHIFT) | (t << T_SHIFT);
