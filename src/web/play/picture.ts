/** A piece's picture for the shelf, with its hatches marked: doors in the front and side walls are hard to see. */
import { PICTURE_CELL as U, pictureOf } from '../art/choose.ts';
import { pictureUrl } from '../art/pictures.ts';
import type { Oriented } from '../core/geometry.ts';

/** `cell`: the most pixels a cell may take, so that small rooms look small. */
export function pieceImage(key: string, look: Oriented, cell: number): string {
  const { width, height, originX, originY } = pictureOf(key)!;
  const long = U * 0.46, thick = 12;
  const hatches = look.hatches.map(([x, y, side]) => {
    const flat = side === 0 || side === 2;
    const mx = originX + (x + [0.5, 1, 0.5, 0][side]!) * U, my = originY + (y + [0, 0.5, 1, 0.5][side]!) * U;
    const [w, h] = flat ? [long, thick] : [thick, long];
    return `<rect x="${mx - w / 2}" y="${my - h / 2}" width="${w}" height="${h}" rx="4"/>`;
  }).join('');
  return `<svg class="piece-image" viewBox="-6 -6 ${width + 12} ${height + 12}" style="max-width:${
    (width / U) * cell}px;max-height:${(height / U) * cell}px" aria-hidden="true"><image href="${pictureUrl(key)}" width="${width}" height="${height}"/>${hatches}</svg>`;
}
