/** The deck: 75 rooms, 15 of each type. Design rules: docs/rules/deck.md. */
import type { ModuleDef } from '../../engine/types.ts';
import { ROOMS as engines } from './engines.ts';
import { ROOMS as gardens } from './gardens.ts';
import { ROOMS as quarters } from './quarters.ts';
import { ROOMS as reactors } from './reactors.ts';
import { ROOMS as tanks } from './tanks.ts';

export const MODULES: readonly ModuleDef[] = [...quarters, ...gardens, ...tanks, ...engines, ...reactors];
