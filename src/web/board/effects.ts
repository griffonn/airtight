/** The moving parts of the board: a piece docking, a room being sealed, tomatoes growing. Purely for the eye. */
import { animate, EASE_SPRING, motionOk } from '../fx/motion.ts';
import { TYPE_COLOURS } from '../core/text.ts';
import type { Placed } from '../core/geometry.ts';
import { CELL, cellsSvg, hatchSvg, outline, placedCells } from './draw.ts';
import type { HatchInfo, Station } from './model.ts';

const DOCK_MS = 420;
const SWEEP_MS = 650;

const add = (layer: Element, html: string): SVGGElement => {
  layer.insertAdjacentHTML('beforeend', `<g>${html}</g>`);
  return layer.lastElementChild as SVGGElement;
};

/** Runs an animation and then removes the element; at once where motion is off. */
function passing(el: Element, target: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions): void {
  const run = animate(target, frames, { fill: 'both', ...options });
  if (run) run.onfinish = () => el.remove();
  else el.remove();
}

/** The piece drops into place from a little larger and away from what it joins, and overshoots. */
export function dock(layer: Element, html: string, p: Placed, hatches: readonly HatchInfo[], delay: number, done: () => void): void {
  const el = add(layer, html);
  let dx = 0, dy = 0;
  for (const h of hatches) {
    if (h.state !== 'met') continue;
    dx -= [0, 1, 0, -1][h.side]!;
    dy -= [-1, 0, 1, 0][h.side]!;
  }
  const length = Math.hypot(dx, dy) || 1;
  el.style.transformOrigin = `${(p.x + p.look.width / 2) * CELL}px ${(p.y + p.look.height / 2) * CELL}px`;
  const run = animate(el, [
    { transform: `translate(${(dx / length) * 16}px, ${(dy / length) * 16}px) scale(1.09)`, opacity: 0, filter: 'drop-shadow(0 16px 10px rgb(0 0 0 / .8))' },
    { opacity: 1, offset: 0.25 },
    { transform: 'translate(0px, 0px) scale(1)', opacity: 1, filter: 'drop-shadow(0 0 0 rgb(0 0 0 / 0))' },
  ], { duration: DOCK_MS, delay, fill: 'both', easing: EASE_SPRING });
  const end = () => {
    // Dropped meanwhile: another station, or an undo.
    if (!el.isConnected) return;
    el.remove();
    done();
  };
  if (run) run.onfinish = end;
  else end();
}

/** A puff at every hatch that now meets another, whose bars turn from yellow to green. */
export function flash(layer: Element, hatches: readonly HatchInfo[]): void {
  for (const h of hatches) {
    if (h.state !== 'met') continue;
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][h.side]!;
    const other = { x: h.x + dx!, y: h.y + dy!, side: ((h.side + 2) & 3) as HatchInfo['side'], state: 'open' as const };
    const x = (h.x + 0.5 + dx! / 2) * CELL, y = (h.y + 0.5 + dy! / 2) * CELL;
    const bars = add(layer, hatchSvg({ ...h, state: 'open' }) + hatchSvg(other));
    passing(bars, bars, [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 450 });
    const puff = add(layer, `<circle class="puff" cx="${x}" cy="${y}" r="18"/>`);
    puff.style.transformOrigin = `${x}px ${y}px`;
    passing(puff, puff, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 450 });
  }
}

let clips = 0;

/** A light sweeps over the room and its outline glows in the type's colour; then the tick pops in. */
export function seal(layer: Element, p: Placed, type: number, piece: Element | undefined): void {
  if (!motionOk()) return;
  const cells = placedCells(p);
  const id = `board-sweep-${++clips}`;
  const left = p.x * CELL, top = p.y * CELL, width = p.look.width * CELL, height = p.look.height * CELL;
  const el = add(layer, `<clipPath id="${id}">${cellsSvg(cells, '')}</clipPath>
    <g clip-path="url(#${id})"><g class="sweep"><path d="M${left} ${top}h${CELL}l${-CELL} ${height}h${-CELL}z"/></g></g>
    <path class="seal-glow" d="${outline(cells)}" style="stroke:${TYPE_COLOURS[type]}"/>`);
  animate(el.querySelector('.sweep'), [{ transform: 'translateX(0px)' }, { transform: `translateX(${width + 2 * CELL}px)` }],
    { duration: SWEEP_MS, easing: 'ease-in-out', fill: 'both' });
  passing(el, el.querySelector('.seal-glow'), [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: SWEEP_MS + 450 });
  animate(piece?.querySelector('.lock'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }],
    { duration: 300, delay: SWEEP_MS - 150, fill: 'backwards', easing: EASE_SPRING });
}

export function grow(piece: Element | undefined): void {
  animate(piece?.querySelector('.lock'), [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 500 });
}

/** A piece's hatches as they look while some of its neighbours are still on their way. */
export function beforeDocking(station: Station, i: number, coming: ReadonlyMap<number, unknown>): readonly HatchInfo[] {
  return station.hatches[i]!.map((h) => (coming.has(h.other) ? { ...h, state: 'open' as const, other: -1 } : h));
}
