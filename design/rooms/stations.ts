/** Writes stations from real bot games to build/stations.json, to test the pictures together. Run: node design/rooms/stations.ts */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createBot } from '../../src/bots/index.ts';
import { MODULES } from '../../src/deck/station/index.ts';
import { defaultConfig } from '../../src/engine/config.ts';
import { createEngine, createRandom, dealFromSeed, Phase } from '../../src/engine/index.ts';
import { layout } from '../../src/web/core/geometry.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')) as { id: string }[];
const rooms = read('rooms.json'), hull = read('hull.json');
const engine = createEngine(defaultConfig(4, MODULES));
const stations = [];
for (let seed = 1; seed <= 6; seed++) {
  const state = engine.allocState(), bot = createBot('balanced');
  engine.newGame(state, dealFromSeed(engine.config, seed));
  const random = createRandom(seed, 100);
  for (let n = 0; engine.phase(state) !== Phase.Over && n < 1000; n++) engine.apply(state, bot.choose(engine, state, random));
  for (const player of engine.view(state).players) {
    stations.push(layout(player.pieces, MODULES).pieces.map((p) => ({
      id: p.piece.kind === 'module' ? rooms[p.piece.def]!.id : p.piece.kind === 'hub' ? 'hub' : hull[p.piece.def + 1]!.id,
      t: p.piece.orientation, x: p.x, y: p.y, cells: p.look.cells, hatches: p.look.hatches, exhaust: p.look.exhaust,
    })));
  }
}
mkdirSync(new URL('build/', import.meta.url), { recursive: true });
writeFileSync(new URL('build/stations.json', import.meta.url), JSON.stringify(stations));
console.log(stations.length, 'stations,', stations.reduce((n, s) => n + s.length, 0), 'pieces');
