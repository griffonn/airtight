import re
def sub(f,ps):
    t=open(f).read()
    for a,b in ps:
        assert t.count(a)>=1,(f,a); t=t.replace(a,b,1)
    open(f,'w').write(t)
g='src/engine/geometry/'
sub('src/engine/types.ts',[("  readonly exhaust?: Side;\n}","  readonly exhaust?: Side;\n  /** Cells cut along a diagonal: the corner that is room, 0 NW, 1 NE, 2 SE, 3 SW. */\n  readonly halves?: readonly (readonly [x: number, y: number, corner: number])[];\n}")])
sub(g+'orientations.ts',[
("  readonly cellY: Int32Array;\n","  readonly cellY: Int32Array;\n  readonly cellHalf: Int32Array;\n"),
("interface Oriented {\n","interface Oriented {\n  halves: Hatch[];\n"),
("/** The cells next to a shape on its exhaust side. */\nexport function exhaustCells(cells: readonly (readonly [x: number, y: number])[], exhaust: number): Cell[] {",
"/** Whether a cell has wall on a side; half -1 is a whole cell. */\nexport const covers = (half: number, side: number) => half < 0 || side === half || side === ((half + 3) & 3);\nexport function exhaustCells(cells: readonly (readonly [x: number, y: number])[], exhaust: number, halves: readonly (readonly [number, number, number])[] = []): Cell[] {"),
("  return cells.map(([x, y]): Cell => [x + DX[exhaust]!","  return cells.filter(([x, y]) => covers(halves.find((h) => h[0] === x && h[1] === y)?.[2] ?? -1, exhaust)).map(([x, y]): Cell => [x + DX[exhaust]!"),
("  let exhaust: number = shape.exhaust ?? -1;","  let halves: Hatch[] = (shape.halves ?? []).map(([x, y, k]) => [x, y, k]);\n  let exhaust: number = shape.exhaust ?? -1;"),
("    cells = cells.map(([x, y]) => [width - 1 - x, y]);","    cells = cells.map(([x, y]) => [width - 1 - x, y]);\n    halves = halves.map(([x, y, k]) => [width - 1 - x, y, k ^ 1]);"),
("    cells = cells.map(([x, y]) => [h - 1 - y, x]);","    cells = cells.map(([x, y]) => [h - 1 - y, x]);\n    halves = halves.map(([x, y, k]) => [h - 1 - y, x, (k + 1) & 3]);"),
("return { cells, hatches, exhaust, width, height };","return { cells, hatches, halves, exhaust, width, height };"),
("    cellY: new Int32Array(n * MAX_CELLS),","    cellY: new Int32Array(n * MAX_CELLS),\n    cellHalf: new Int32Array(n * MAX_CELLS).fill(-1),"),
("const { cells, hatches, exhaust, width, height } = orient","const { cells, hatches, halves, exhaust, width, height } = orient"),
("/${exhaust}`;","/${exhaust}/${halves.map(String).sort().join(' ')}`;"),
("        table.cellY[record * MAX_CELLS + i] = y;","        table.cellY[record * MAX_CELLS + i] = y;\n        table.cellHalf[record * MAX_CELLS + i] = halves.find((h) => h[0] === x && h[1] === y)?.[2] ?? -1;"),
("exhaustCells(cells, exhaust)","exhaustCells(cells, exhaust, halves)"),
])
sub('src/engine/validate.ts',[("exhaustCells(m.cells, m.exhaust)","exhaustCells(m.cells, m.exhaust, m.halves)")])
sub(g+'station.ts',[
("DX, DY, HALO_ROWS","covers, DX, DY, HALO_ROWS"),
("export const STATION_SIZE = TOUCH + 2 * MAX_PIECES;","""/** [corner * 32 + y]: cells holding such a half. */
export const HALF = TOUCH + 2 * MAX_PIECES;
const HALF_AT = HALF + 4 * 32; // the piece of a half: one byte per cell, for corners 0-1, then for 2-3
export const STATION_SIZE = HALF_AT + 2 * 256;
/** The piece with wall on this side of a cell, or -1. */
function wallAt(s: Int32Array, base: number, x: number, y: number, side: number): number {
  if (((s[base + OCCUPIED + y]! >>> x) & 1) === 0) return -1;
  let whole = true;
  for (let k = 0; k < 4; k++) if ((s[base + HALF + k * 32 + y]! >>> x) & 1) {
    whole = false;
    if (covers(k, side)) return halfAt(s, base, x, y, k);
  }
  return whole ? pieceAt(s, base, x, y) : -1;
}
function halfAt(s: Int32Array, base: number, x: number, y: number, k: number): number {
  const cell = (y << 5) | x;
  return (s[base + HALF_AT + (k >> 1) * 256 + (cell >> 2)]! >>> ((cell & 3) << 3)) & 255;
}"""),
("""  for (let r = 0; r < height + 2; r++) {
    const row = (oy - 1 + r) & 31;
    let near = rotateLeft(table.halo[record * HALO_ROWS + r]!, (x - 1) & 31) & s[base + OCCUPIED + row]!;
    for (; near !== 0; near &= near - 1) join(s, base + TOUCH, piece, pieceAt(s, base, lowestBit(near), row));
  }
""","""  for (let i = record * MAX_CELLS, end = i + table.cellCount[record]!; i < end; i++) {
    const cx = (x + table.cellX[i]!) & 31, cy = (oy + table.cellY[i]!) & 31, k = table.cellHalf[i]!;
    for (let side = 0; side < 4; side++) {
      if (!covers(k, side)) continue;
      const other = wallAt(s, base, (cx + DX[side]!) & 31, (cy + DY[side]!) & 31, opposite(side));
      if (other >= 0) join(s, base + TOUCH, piece, other);
    }
    if (k >= 0 && (s[base + HALF + ((k + 2) & 3) * 32 + cy]! >>> cx) & 1) join(s, base + TOUCH, piece, halfAt(s, base, cx, cy, (k + 2) & 3));
  }
"""),
("    s[base + PIECE_AT + (cell >> 2)]! |= piece << ((cell & 3) << 3);","""    const k = table.cellHalf[i]!;
    if (k >= 0) {
      s[base + HALF + k * 32 + cy]! |= 1 << cx;
      s[base + HALF_AT + (k >> 1) * 256 + (cell >> 2)]! |= piece << ((cell & 3) << 3);
    } else s[base + PIECE_AT + (cell >> 2)]! |= piece << ((cell & 3) << 3);"""),
])
sub(g+'placement.ts',[("import { CLOSED,","import { CLOSED, HALF,"),
("    overlap |= rotateRight(s[base + CLOSED + ((y + table.cellY[i]!) & 31)]!, table.cellX[i]!);","""    const row = (y + table.cellY[i]!) & 31, k = table.cellHalf[i]!;
    let closed = s[base + CLOSED + row]!;
    if (k >= 0 && SHARE) closed &= ~(s[base + HALF + ((k + 2) & 3) * 32 + row]! & ~s[base + HALF + k * 32 + row]!);
    overlap |= rotateRight(closed, table.cellX[i]!);"""),
("/** The range as","const SHARE = process.env.SHARE !== '0';\n/** The range as")])
