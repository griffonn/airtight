/** A small drawing of a piece: its cells, hatches (bars on the edges) and exhaust cells (crossed out). */
import type { Oriented } from '../core/geometry.ts';

export function shapeSvg(look: Oriented, colour: string, cell: number): string {
  const all = [...look.cells, ...look.exhaust];
  const minX = Math.min(...all.map(([x]) => x));
  const minY = Math.min(...all.map(([, y]) => y));
  const width = (Math.max(...all.map(([x]) => x)) - minX + 1) * cell;
  const height = (Math.max(...all.map(([, y]) => y)) - minY + 1) * cell;
  const px = (v: number) => (v - minX) * cell;
  const py = (v: number) => (v - minY) * cell;
  const cells = look.cells.map(([x, y]) =>
    `<rect x="${px(x)}" y="${py(y)}" width="${cell}" height="${cell}" fill="${colour}" stroke="#0d1522" stroke-width="1"/>`);
  const exhaust = look.exhaust.map(([x, y]) => {
    const l = px(x) + 2, t = py(y) + 2, r = px(x) + cell - 2, b = py(y) + cell - 2;
    return `<path d="M${l} ${t}L${r} ${b}M${r} ${t}L${l} ${b}" stroke="#ff7b6b" stroke-width="1.5" fill="none"/>`;
  });
  // Sides: 0 N, 1 E, 2 S, 3 W.
  const hatches = look.hatches.map(([x, y, side]) => {
    const a = cell * 0.2, b = cell * 0.8;
    const l = px(x), t = py(y), r = l + cell, d = t + cell;
    const line = [
      `M${l + a} ${t}H${l + b}`, `M${r} ${t + a}V${t + b}`, `M${l + a} ${d}H${l + b}`, `M${l} ${t + a}V${t + b}`,
    ][side]!;
    return `<path d="${line}" stroke="#fff" stroke-width="3.5" fill="none"/>`;
  });
  return `<svg width="${width + 4}" height="${height + 4}" viewBox="-2 -2 ${width + 4} ${height + 4}" aria-hidden="true">${
    cells.join('')}${exhaust.join('')}${hatches.join('')}</svg>`;
}
