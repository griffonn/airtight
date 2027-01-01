import { pathToFileURL } from 'node:url';
import { MODULES } from '../../src/deck/station/index.ts';
import { createEngine, defaultConfig, type Config } from '../../src/engine/index.ts';
import { loadDeck } from '../../bench/files.ts';
import { createSearch } from './search.ts';

/** First argument of every script: the build directory of build.sh. */
const load = (await import(pathToFileURL(`${process.argv[2]}/search.mjs`).href)).default;
export const search = await createSearch(load);
/** Changes to the default rules, as JSON in AIRTIGHT_CONFIG, e.g. '{"tubeCost":3}'. */
const changes = JSON.parse(process.env.AIRTIGHT_CONFIG ?? '{}') as Partial<Config>;
/** Another deck: AIRTIGHT_DECK is the path of a file exporting MODULES. */
const deck = process.env.AIRTIGHT_DECK ? await loadDeck(process.env.AIRTIGHT_DECK) : MODULES;
export const engineFor = (players: 2 | 3 | 4) => createEngine({ ...defaultConfig(players, deck), ...changes });
/** Half for winning, half for the margin, so that the search still has something to aim for when far ahead or behind. */
export const value = (mine: number, best: number) => 0.5 * Math.sign(mine - best) + 0.5 * Math.tanh((mine - best) / 15);
