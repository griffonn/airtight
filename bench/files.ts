/** Decks and weights given as files on a command line. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { weightsFor, type Weights } from '../src/bots/weights.ts';
import type { ModuleDef } from '../src/engine/types.ts';

export async function loadDeck(path: string): Promise<readonly ModuleDef[]> {
  const { MODULES } = await import(pathToFileURL(resolve(path)).href);
  if (!Array.isArray(MODULES)) throw new Error(`${path} exports no MODULES`);
  return MODULES;
}

/** A state of tune.ts, a file like weights.json, or bare weights. */
export function loadWeights(path: string, players: number): Weights {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  return { ...weightsFor(players), ...(data.mean ?? data[players] ?? data) };
}
