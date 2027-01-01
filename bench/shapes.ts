/**
 * Checks and draws the shapes of rooms: node bench/shapes.ts out.png file.ts [more.ts ...]
 * Each file exports ROOMS or MODULES. Checked: size, one piece, hatches on outer edges, mirror symmetry of outline and
 * hatches together (straight or diagonal), a regular outline (outline.ts), no design twice within a type, and for engines a side that no hatch faces, opposite a hatch: the
 * exhaust. Exits with 1 if anything is wrong.
 */
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { outlineOf } from './outline.ts';
import { DX, DY, exhaustCells, MAX_BREADTH, MAX_CELLS, MAX_SIZE } from '../src/engine/geometry/orientations.ts';
import { ModuleType, type ModuleDef } from '../src/engine/types.ts';

const TYPES = ['Quarters', 'Garden', 'Tank', 'Engine', 'Reactor'];
const COLOURS = ['#5b8fd9', '#55ab63', '#d09a38', '#d65f4c', '#9a6fcb'];
const [, , out, ...files] = process.argv;
const rooms: ModuleDef[] = [];
for (const file of files) {
  const loaded = await import(pathToFileURL(resolve(file)).href);
  rooms.push(...(loaded.ROOMS ?? loaded.MODULES));
}

type Hatch = readonly [number, number, number];
interface Look { cells: (readonly [number, number])[]; hatches: Hatch[]; w: number; h: number }
const lookOf = (m: ModuleDef): Look => ({
  cells: [...m.cells], hatches: [...m.hatches],
  w: 1 + Math.max(...m.cells.map((c) => c[0])), h: 1 + Math.max(...m.cells.map((c) => c[1])),
});
const key = ({ cells, hatches }: Look) => `${cells.map(String).sort().join(' ')}/${hatches.map(String).sort().join(' ')}`;
const mirror = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [w - 1 - x, y]), hatches: hatches.map(([x, y, s]) => [w - 1 - x, y, s & 1 ? s ^ 2 : s]), w, h,
});
const turn = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [h - 1 - y, x]), hatches: hatches.map(([x, y, s]) => [h - 1 - y, x, (s + 1) & 3]), w: h, h: w,
});
/** Swaps rows and columns: the mirror along a diagonal. */
const flip = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [y, x]), hatches: hatches.map(([x, y, s]) => [y, x, 3 - s]), w: h, h: w,
});
const design = (look: Look) => {
  const keys: string[] = [];
  for (let i = 0; i < 4; i++) {
    keys.push(key(look), key(mirror(look)));
    look = turn(look);
  }
  return keys.sort()[0]!;
};

/** Whether a hatch looks into the opening of a half-ring, that is, into its own box. */
function looksInside(m: ModuleDef, [x, y, s]: Hatch): boolean {
  const { w, h } = lookOf(m);
  const [cx, cy] = [x + DX[s]!, y + DY[s]!];
  return cx >= 0 && cy >= 0 && cx < w && cy < h;
}

function problems(m: ModuleDef): string[] {
  const found: string[] = [];
  const look = lookOf(m);
  const cells = new Set(m.cells.map(String));
  if (m.cells.length < 2 || m.cells.length > MAX_CELLS || Math.max(look.w, look.h) > MAX_SIZE || Math.min(look.w, look.h) > MAX_BREADTH) found.push('size');
  const reached = new Set([String(m.cells[0])]);
  for (const cell of reached) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (let s = 0; s < 4; s++) if (cells.has(`${x + DX[s]!},${y + DY[s]!}`)) reached.add(`${x + DX[s]!},${y + DY[s]!}`);
  }
  if (reached.size !== cells.size) found.push('not in one piece');
  for (const [x, y, s] of m.hatches) {
    if (!(s >= 0) || !cells.has(`${x},${y}`) || cells.has(`${x + DX[s]!},${y + DY[s]!}`)) found.push(`hatch ${x}${y}${'NESW'[s]}`);
  }
  if (new Set(m.hatches.map(String)).size !== m.hatches.length || m.hatches.length < 1 || m.hatches.length > 4) found.push('hatches');
  const turned = turn(look);
  const same = (a: Look, b: Look) => key(a) === key(b);
  if (!same(look, mirror(look)) && !same(turned, mirror(turned)) && !same(look, flip(look)) && !same(turned, flip(turned))) {
    found.push('not symmetrical');
  }
  if (outlineOf(m) === null) found.push('irregular outline');
  if (outlineOf(m) === 'half-ring' && !m.hatches.some((h) => looksInside(m, h))) found.push('half-ring without an inner hatch');
  if (m.type === ModuleType.Engine) {
    const faced = new Set(m.hatches.map((h) => h[2] as number));
    if (![0, 1, 2, 3].some((s) => !faced.has(s) && faced.has(s ^ 2))) found.push('no exhaust side');
    const behind = new Set(exhaustCells(m.cells, m.exhaust ?? -1).map(String));
    if (m.hatches.some(([x, y, s]) => behind.has(`${x + DX[s]!},${y + DY[s]!}`))) found.push('hatch faces its own exhaust space');
  }
  if (m.icons) {
    const { points, by } = m.icons;
    if (by === 'link' && points < 0) found.push('a link that costs points');
    if (Math.abs(points) > 3) found.push('icons worth more than 3');
    if (by === 'link' && m.hatches.length < 2 && m.icons.types.length > 1) found.push('one hatch for several links');
    if (m.cells.length >= 12 && points > 2) found.push('a large room with a large bonus');
  }
  return found;
}

const iconsOf = ({ icons }: ModuleDef) => (icons ? [icons.by, icons.points, ...[...icons.types].sort()].join(' ') : null);

let wrong = 0;
const seen = new Map<string, string>();
const names = new Set<string>();
for (const m of rooms) {
  const list = problems(m);
  const id = `${m.type} ${design(lookOf(m))}`;
  if (seen.has(id)) list.push(`same design as ${seen.get(id)}`);
  if (names.has(m.name)) list.push('name used twice');
  const twin = rooms.find((o) => o !== m && o.type === m.type && iconsOf(o) !== null && iconsOf(o) === iconsOf(m));
  if (twin) list.push(`same icons as ${twin.name}`);
  seen.set(id, m.name);
  names.add(m.name);
  if (list.length > 0) {
    wrong++;
    console.log(`${TYPES[m.type]} "${m.name}": ${list.join(', ')}`);
  }
}
const count = (list: readonly number[]) => [...new Set(list)].sort((a, b) => a - b).map((n) => `${n}:${list.filter((v) => v === n).length}`).join(' ');
TYPES.forEach((name, type) => {
  const mine = rooms.filter((m) => m.type === type);
  if (mine.length === 0) return;
  const outlines = new Set(mine.map((m) => design({ ...lookOf(m), hatches: [] })));
  console.log(`${name}: ${mine.length} rooms, ${outlines.size} outlines; cells ${count(mine.map((m) => m.cells.length))}; `
    + `hatches ${count(mine.map((m) => m.hatches.length))}; `
    + ['rectangle', 'circle', 'triangle', 'half-ring'].map((o) => `${o} ${mine.filter((m) => outlineOf(m) === o).length}`).join(', '));
});
console.log(`${rooms.length} rooms, ${wrong} with problems`);

const S = 26;
function draw(m: ModuleDef): string {
  const { w, h } = lookOf(m);
  const cells = new Set(m.cells.map(String));
  const has = (x: number, y: number) => cells.has(`${x},${y}`);
  let hull = '';
  let marks = '';
  const box = (x: number, y: number, bw: number, bh: number, round = 0) => `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${round}"/>`;
  for (const [x, y] of m.cells) {
    hull += box(x * S + 3, y * S + 3, S - 6, S - 6, 7);
    if (has(x + 1, y)) hull += box(x * S + S / 2, y * S + 3, S, S - 6);
    if (has(x, y + 1)) hull += box(x * S + 3, y * S + S / 2, S - 6, S);
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) hull += box(x * S + S / 2, y * S + S / 2, S, S);
    marks += `<circle cx="${x * S + S / 2}" cy="${y * S + S / 2}" r="4.5" fill="${COLOURS[m.type]}"/>`;
  }
  for (const [x, y, s] of m.hatches) {
    const [hx, hy, hw, hh] = [[5, -3, 16, 7], [S - 4, 5, 7, 16], [5, S - 4, 16, 7], [-3, 5, 7, 16]][s]!;
    marks += `<rect x="${x * S + hx!}" y="${y * S + hy!}" width="${hw}" height="${hh}" rx="2" fill="#ffc83d"/>`;
  }
  for (const [x, y] of exhaustCells(m.cells, m.exhaust ?? -1)) {
    marks += `<rect x="${x * S + 4}" y="${y * S + 4}" width="${S - 8}" height="${S - 8}" rx="5" fill="none" stroke="#e8836f" stroke-dasharray="3 3"/>`;
  }
  const left = m.exhaust === 3 ? -S : 0;
  const top = m.exhaust === 0 ? -S : 0;
  const width = w * S + (m.exhaust !== undefined && m.exhaust & 1 ? S : 0) + 8;
  const height = h * S + (m.exhaust !== undefined && !(m.exhaust & 1) ? S : 0) + 8;
  return `<svg width="${width}" height="${height}" viewBox="${left - 4} ${top - 4} ${width} ${height}"><g fill="#dfe5ee">${hull}</g>${marks}</svg>`;
}
const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let html = '<body style="margin:0;padding:20px;background:#0d1522;color:#e8edf5;font:14px sans-serif;width:1060px">'
  + '<div style="color:#9fb0c8;margin-bottom:10px">All rooms at the same scale. Yellow bars are hatches. Dashed squares behind engines must stay empty.</div>';
TYPES.forEach((name, type) => {
  const mine = rooms.filter((m) => m.type === type).sort((a, b) => a.cells.length - b.cells.length);
  if (mine.length === 0) return;
  html += `<h2 style="margin:14px 0 6px;color:${COLOURS[type]}">${name}</h2><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">`;
  for (const m of mine) {
    html += `<div style="background:#16223a;border-radius:8px;height:262px;text-align:center;padding-top:7px"><b>${text(m.name)}</b>`
      + `<div style="font-size:11px;color:#9fb0c8">${m.cells.length} squares, ${m.hatches.length} hatch${m.hatches.length > 1 ? 'es' : ''}</div>`
      + `<div style="height:216px;display:flex;align-items:center;justify-content:center">${draw(m)}</div></div>`;
  }
  html += '</div>';
});
const playwright = await import(pathToFileURL(execSync('node -p "require.resolve(\'playwright\')"').toString().trim()).href);
const browser = await (playwright.default ?? playwright).chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 600 }, deviceScaleFactor: 2 });
await page.setContent(html);
await page.screenshot({ path: out!, fullPage: true });
await browser.close();
process.exitCode = wrong > 0 ? 1 : 0;
