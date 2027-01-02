/** Writes rooms.json (the deck) and hull.json (the hub and the corridors): every piece in each orientation that looks different. Run: node design/rooms/export.ts */
import { writeFileSync } from 'node:fs';
import { MODULES } from '../../src/deck/station/index.ts';
import { HUB, TUBES } from '../../src/engine/pieces.ts';
import type { Shape } from '../../src/engine/types.ts';
import { canonical, oriented } from '../../src/web/core/geometry.ts';

const TYPES = ['quarters', 'garden', 'tank', 'engine', 'reactor'];
const turns = (s: Shape) => [0, 1, 2, 3, 4, 5, 6, 7].filter((t) => canonical(s, t) === t).map((t) => ({ t, ...oriented(s, t) }));
const rooms = MODULES.map((def) => ({
  id: def.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name: def.name,
  type: TYPES[def.type],
  points: def.points,
  icons: def.icons && { ...def.icons, types: def.icons.types.map((t) => TYPES[t]) },
  orientations: turns(def),
}));
writeFileSync(new URL('rooms.json', import.meta.url), `[\n${rooms.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
const hull = [['hub', HUB], ['corridor-crossing', TUBES[0]!], ['corridor-long', TUBES[1]!], ['corridor-elbow', TUBES[2]!]] as const;
writeFileSync(new URL('hull.json', import.meta.url), `[\n${hull.map(([id, s]) =>
  JSON.stringify({ id, name: id, type: 'hull', points: null, icons: null, orientations: turns(s) })).join(',\n')}\n]\n`);
console.log(`${rooms.length} rooms, ${rooms.reduce((n, r) => n + r.orientations.length, 0)} pictures`);
