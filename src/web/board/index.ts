/** The station board: look at any station, and place what is held on your own. */
import './board.css';
import { actionKind, actionOrientation, actionSlot, actionX, actionY } from '../../engine/actions.ts';
import { TUBES } from '../../engine/pieces.ts';
import { ActionKind, type Action, type Shape } from '../../engine/types.ts';
import { chooseKeys, pictureKey, pictureOf, PICTURE_CELL } from '../art/choose.ts';
import { compose, isLoaded, load, type Composed } from '../art/pictures.ts';
import { canonical, layout, originOf, oriented, type Layout, type Oriented, type Placed } from '../core/geometry.ts';
import { escapeHtml, SEAT_COLOURS, TUBE_NAMES, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import { events, type GameEvent } from '../fx/events.ts';
import { animate, FLY_MS, motionOk } from '../fx/motion.ts';
import { blockedMark, typeLabel } from '../marks/index.ts';
import type { Held, Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { pieceDetails, previewHtml } from './details.ts';
import { CELL, cellsSvg, haloSvg, hatchSvg, latestSvg, outline, pictureSvg, pieceSvg, placedCells, spotsSvg, thumbnail } from './draw.ts';
import { beforeDocking, dock, flash, grow, seal } from './effects.ts';
import { analyse, cellKey, moduleOf, type Station } from './model.ts';
import { corridorPrice, dot, newsHtml, roomPrice } from './strip.ts';

interface Spot {
  readonly action: Action;
  readonly x: number;
  readonly y: number;
}

/** What is held, worked out against the station shown. */
interface Holding {
  readonly held: Held;
  readonly shape: Shape;
  readonly name: string;
  readonly look: Oriented;
  readonly orientation: number;
  /** Legal spots by canonical orientation; empty unless placing is possible. */
  readonly spots: ReadonlyMap<number, readonly Spot[]>;
}

/** As far as fitting goes; by hand one can go much closer, to read a large station. */
const MAX_SCALE = 1.8;
const MAX_ZOOM = 5;
const MIN_SCALE = 0.2;
const ZOOM_STEP = 1.4;
const MARGIN = 2; // cells around the station when fitting
const EASE_MS = 350;
const GLIDE_MS = 90;

const KEY_HTML = `
  <div><i class="swatch met"></i> connected</div>
  <div><i class="swatch open"></i> open hatch</div>
  <div><i class="swatch dead"></i> never connects</div>
  <div>${blockedMark({ hidden: true })} blocked: −1</div>
  <div><i class="swatch exhaust"></i> exhaust cell</div>
  <div><i class="swatch airtight"></i> ✔ airtight</div>
  <div><i class="swatch spot"></i> piece fits here</div>
  <div><i class="swatch latest"></i> rival's newest</div>
  <div class="wide">Room badges: top left points and type. Middle: points per <span title="joined by hatches, also via corridors and the hub">linked ⇆</span> or <span title="sharing a wall">touching ▮▮</span> room of the types shown.</div>
  <div class="wide types">${TYPE_NAMES.map((_, t) => typeLabel(t)).join(' ')}</div>
  <div class="wide dim">Wheel or pinch zooms, drag pans.<span class="key"> R rotate, F flip, Esc put down.</span></div>`;

const icon = (d: string) => `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  key: icon('M10 9v6M10 5v.5'),
  out: icon('M4 10h12'),
  in: icon('M4 10h12M10 4v12'),
  fit: icon('M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4'),
  rotate: icon('M15.5 7.5A6 6 0 1 0 16 11M16 3.5v4.5h-4.5'),
  flip: icon('M10 2.5v15M7 6l-5 8h5zM13 6l5 8h-5z'),
  drop: icon('M5 5l10 10M15 5L5 15'),
};

export const mountBoard: Mount = (el, ui) => {
  el.innerHTML = `
    <div class="board">
      <div class="board-main">
      <div class="board-bar"></div>
      <div class="board-view">
        <div class="board-scene">
          <svg class="under" aria-hidden="true">
            <defs><pattern id="board-hatching" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#9fb0c8" stroke-width="2"/></pattern></defs>
            <g class="world"></g>
          </svg>
          <canvas aria-hidden="true"></canvas>
          <svg class="glows" aria-hidden="true"><g class="world"><g class="halos"></g><g class="spots"></g></g></svg>
          <svg class="over">
            <g class="world"><g class="pieces"></g><g class="marks"></g><g class="dock"></g><g class="effects"></g><g class="ghost"><g class="ghost-body"></g><g class="ghost-blocks"></g></g></g>
          </svg>
        </div>
        <div class="board-away" hidden></div>
        <div class="board-tools">
          <button data-do="key" aria-pressed="false" title="Key" aria-label="Key">${ICONS.key}</button>
          <button data-do="out" title="Zoom out" aria-label="Zoom out">${ICONS.out}</button>
          <button data-do="in" title="Zoom in" aria-label="Zoom in">${ICONS.in}</button>
          <button data-do="fit" title="Fit the station to the window" aria-label="Fit the station to the window">${ICONS.fit}</button>
        </div>
        <div class="board-info" hidden></div>
        <div class="board-key" hidden>${KEY_HTML}</div>
      </div>
      </div>
      <div class="board-strip"></div>
    </div>`;
  const $ = <T extends Element = HTMLElement>(q: string) => el.querySelector<T & Element>(q)!;
  const root = $('.board');
  const bar = $('.board-bar');
  const viewBox = $('.board-view');
  const scene = $('.board-scene');
  /** From back to front: exhaust cells, the pictures of the pieces, their soft lights, and everything drawn over them. */
  const under = $<SVGGElement>('.under .world');
  const canvas = $<HTMLCanvasElement>('canvas');
  const glows = $<SVGGElement>('.glows .world');
  const halosLayer = $<SVGGElement>('.halos');
  const svg = $<SVGSVGElement>('.over');
  const world = $<SVGGElement>('.over .world');
  const spotsLayer = $<SVGGElement>('.spots');
  const piecesLayer = $<SVGGElement>('.pieces');
  const marksLayer = $<SVGGElement>('.marks');
  const dockLayer = $<SVGGElement>('.dock');
  const effectsLayer = $<SVGGElement>('.effects');
  const ghostBody = $<SVGGElement>('.ghost-body');
  const ghostBlocks = $<SVGGElement>('.ghost-blocks');
  const away = $('.board-away');
  const info = $('.board-info');
  const keyPanel = $('.board-key');
  const strip = $('.board-strip');

  let snap: Snapshot;
  let seat = 0;
  let station: Layout;
  let analysis: Station;
  let holding: Holding | null = null;
  let placing = false;

  const camera = { scale: 1, x: 0, y: 0 };
  let auto = true;
  /** The views set by hand, by seat; a station without one is fitted to the window. */
  const cameras = new Map<number, typeof camera>();
  /** Where the held piece was last pointed at, in cells. */
  let pointer: readonly [number, number] | null = null;
  let spot: Spot | null = null;
  /** Where the ghost is drawn, legal or not. */
  let ghost: Placed | null = null;
  /** What the ghost showed last, to move it from there. */
  let drawn: { piece: string; turn: number; x: number; y: number } | null = null;
  let hovered = -1;
  /** Pieces of the station shown that are still on their way in, with the wait before they dock. */
  const docking = new Map<number, number>();
  /** Rooms that became airtight and are yet to be celebrated. */
  const sealing = new Set<number>();
  /** The piece last placed by hand here: it docks at once. */
  let byHand = '';

  // ---- camera ----

  const transform = (c: typeof camera) => {
    for (const layer of [under, glows, world]) layer.setAttribute('transform', `translate(${c.x} ${c.y}) scale(${c.scale})`);
  };

  function applyCamera(): void {
    transform(camera);
    frame ||= requestAnimationFrame(paint);
  }

  let easing = 0;
  /** Where the camera is easing to. */
  let goal: typeof camera | null = null;

  /** For a hand on the view: it stays where it is seen. */
  function halt(): void {
    if (!goal) return;
    cancelAnimationFrame(easing);
    goal = null;
    applyCamera();
  }

  function moveTo(target: typeof camera, eased: boolean): void {
    halt();
    if (!eased || !motionOk()) {
      Object.assign(camera, target);
      applyCamera();
      return;
    }
    const from = { ...camera };
    const start = performance.now();
    goal = target;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / EASE_MS));
      const k = 1 - (1 - t) ** 3;
      for (const key of ['scale', 'x', 'y'] as const) camera[key] = from[key] + (target[key] - from[key]) * k;
      transform(camera);
      cancelAnimationFrame(frame);
      paint();
      if (t < 1) easing = requestAnimationFrame(step);
      else goal = null;
    };
    easing = requestAnimationFrame(step);
    // Until the first step, whoever measures a piece finds it where it is going to be.
    transform(target);
  }

  // ---- pictures ----

  let frame = 0;
  let picture: Composed | null = null;
  let pictureFor = '';
  /** Per piece of the station. */
  let keys: string[] = [];
  let gone = false;

  /** Draws the station's picture where the camera is. */
  function paint(): void {
    frame = 0;
    const { width, height } = svg.getBoundingClientRect();
    const dots = devicePixelRatio || 1;
    const w = Math.round(width * dots), h = Math.round(height * dots);
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, w, h);
    if (!picture) return;
    context.imageSmoothingQuality = 'high';
    const cell = CELL * camera.scale * dots;
    context.drawImage(picture.canvas, camera.x * dots + picture.x * cell, camera.y * dots + picture.y * cell,
      (picture.canvas.width / PICTURE_CELL) * cell, (picture.canvas.height / PICTURE_CELL) * cell);
  }

  /** Puts the pictures together again if the station changed. Pieces whose picture is still loading are drawn plainly. */
  function composeStation(): void {
    keys = chooseKeys(station.pieces, snap.config.modules);
    const parts = station.pieces.flatMap(({ x, y }, i) => (isLoaded(keys[i]!) && !docking.has(i) ? [{ key: keys[i]!, x, y }] : []));
    const now = parts.map((p) => `${p.key}@${p.x},${p.y}`).join(' ');
    if (now !== pictureFor) {
      picture = compose(parts);
      pictureFor = now;
      frame ||= requestAnimationFrame(paint);
    }
    const missing = keys.filter((key) => !isLoaded(key));
    if (missing.length) {
      void Promise.all(missing.map(load)).then((done) => {
        if (!gone && done.some(Boolean)) drawStation();
      });
    }
  }

  /** So that a room turned or put down shows at once. */
  function preload({ held, shape }: Holding): void {
    const def = held.kind === 'module' ? snap.view.shelf[held.slot]!.module : held.shape;
    for (let orientation = 0; orientation < 8; orientation++) {
      if (canonical(shape, orientation) !== orientation) continue;
      const key = pictureKey({ kind: held.kind, def, orientation }, snap.config.modules);
      for (const k of [key, `${key}-fit`]) if (pictureOf(k)) void load(k);
    }
  }

  function fit(eased: boolean): void {
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return;
    // Room around the station, widened so that every spot the held piece could go, however turned, is in sight.
    let left = station.minX - MARGIN, top = station.minY - MARGIN;
    let right = station.maxX + 1 + MARGIN, bottom = station.maxY + 1 + MARGIN;
    for (const [o, spots] of holding?.spots ?? []) {
      const look = oriented(holding!.shape, o);
      for (const s of spots) {
        left = Math.min(left, s.x - 0.5);
        top = Math.min(top, s.y - 0.5);
        right = Math.max(right, s.x + look.width + 0.5);
        bottom = Math.max(bottom, s.y + look.height + 0.5);
      }
    }
    const scale = Math.min(MAX_SCALE, width / ((right - left) * CELL), height / ((bottom - top) * CELL));
    const x = width / 2 - ((left + right) / 2) * CELL * scale;
    const y = height / 2 - ((top + bottom) / 2) * CELL * scale;
    const at = goal ?? camera;
    if (Math.abs(at.scale - scale) < 1e-4 && Math.abs(at.x - x) < 0.5 && Math.abs(at.y - y) < 0.5) return;
    moveTo({ scale, x, y }, eased);
  }

  /** The view zoomed so that the screen point (sx, sy), relative to the svg, stays where it is. */
  function zoomed(from: typeof camera, factor: number, sx: number, sy: number): typeof camera {
    const scale = Math.min(MAX_ZOOM, Math.max(MIN_SCALE, from.scale * factor));
    return { scale, x: sx - ((sx - from.x) * scale) / from.scale, y: sy - ((sy - from.y) * scale) / from.scale };
  }

  function zoom(factor: number, sx: number, sy: number): void {
    halt();
    Object.assign(camera, zoomed(camera, factor, sx, sy));
    auto = false;
    applyCamera();
  }

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = svg.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const toCells = ([sx, sy]: [number, number]): [number, number] =>
    [(sx - camera.x) / camera.scale / CELL, (sy - camera.y) / camera.scale / CELL];

  // ---- state ----

  function holdingNow(): Holding | null {
    const { held, orientation } = ui.selection.get();
    if (!held) return null;
    let shape: Shape, name: string;
    if (held.kind === 'module') {
      const item = snap.view.shelf[held.slot];
      if (!item) return null;
      const def = snap.config.modules[item.module]!;
      [shape, name] = [def, def.name];
    } else {
      [shape, name] = [TUBES[held.shape]!, TUBE_NAMES[held.shape]!];
    }
    const spots = new Map<number, Spot[]>();
    if (placing) {
      const kind = held.kind === 'module' ? ActionKind.Buy : ActionKind.Tube;
      const slot = held.kind === 'module' ? held.slot : held.shape;
      for (const action of snap.legal) {
        if (actionKind(action) !== kind || actionSlot(action) !== slot) continue;
        const o = actionOrientation(action);
        const [x, y] = originOf(station, oriented(shape, o), actionX(action), actionY(action));
        if (!spots.has(o)) spots.set(o, []);
        spots.get(o)!.push({ action, x, y });
      }
    }
    return { held, shape, name, look: oriented(shape, orientation), orientation: canonical(shape, orientation), spots };
  }

  const mean = (look: Oriented): [number, number] => [
    look.cells.reduce((a, c) => a + c[0] + 0.5, 0) / look.cells.length,
    look.cells.reduce((a, c) => a + c[1] + 0.5, 0) / look.cells.length,
  ];

  const ghostPiece = (h: Holding, x: number, y: number): Placed => {
    const kind = h.held.kind;
    const def = h.held.kind === 'module' ? snap.view.shelf[h.held.slot]!.module : h.held.shape;
    return { piece: { kind, def, orientation: h.orientation, x: 0, y: 0, airtight: false }, x, y, look: h.look };
  };

  /** Moves the ghost to suit the pointer: the legal spot under or nearest it, or the pointer itself if this turn of it fits nowhere. */
  function aim(): void {
    spot = null;
    ghost = null;
    if (!holding || !placing || !pointer) return;
    const [mx, my] = mean(holding.look);
    const [px, py] = pointer;
    let best = Infinity;
    // A spot under the pointer beats any other; among equals, the one whose middle is nearest.
    for (const s of holding.spots.get(holding.orientation) ?? []) {
      const gap = Math.min(...holding.look.cells.map(([x, y]) =>
        Math.hypot(Math.max(0, Math.abs(px - s.x - x - 0.5) - 0.5), Math.max(0, Math.abs(py - s.y - y - 0.5) - 0.5))));
      const d = gap * 1000 + Math.hypot(s.x + mx - px, s.y + my - py);
      if (d < best) [best, spot] = [d, s];
    }
    ghost = spot ? ghostPiece(holding, spot.x, spot.y) : ghostPiece(holding, Math.round(px - mx), Math.round(py - my));
  }

  const onGhost = ([px, py]: readonly [number, number]) =>
    !!ghost && placedCells(ghost).some(([x, y]) => Math.floor(px) === x && Math.floor(py) === y);

  /** A click where the piece cannot go. */
  function refuse(): void {
    animate(ghostBody, [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260, easing: 'linear' });
  }

  function place(): void {
    if (!placing) return;
    if (!spot) {
      if (ghost) refuse();
      return;
    }
    const { action } = spot;
    byHand = `${seat}:${station.pieces.length}`;
    pointer = null;
    ui.selection.set({ held: null, orientation: 0 });
    ui.game.act(action);
  }

  function turnTo(orientation: number): void {
    ui.selection.set({ orientation });
  }

  // ---- drawing ----

  /** Glides the ghost from where it was, and shows it turning. */
  function moveGhost(): void {
    const now = ghost && holding ? {
      piece: JSON.stringify(holding.held), turn: ui.selection.get().orientation,
      x: (ghost.x + ghost.look.width / 2) * CELL, y: (ghost.y + ghost.look.height / 2) * CELL,
    } : null;
    const was = drawn;
    drawn = now;
    if (!now || !was || was.piece !== now.piece) {
      if (now) animate(ghostBody, [{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
      return;
    }
    const turned = now.turn !== was.turn;
    if (!turned && now.x === was.x && now.y === was.y) return;
    const flipped = turned && now.turn >> 2 !== was.turn >> 2;
    const from = !turned ? '' : flipped ? 'scaleX(-1)' : `rotate(${((was.turn - now.turn) & 3) === 1 ? 90 : -90}deg)`;
    const to = !turned ? '' : flipped ? 'scaleX(1)' : 'rotate(0deg)';
    const about = (dx: number, dy: number, how: string) =>
      `translate(${dx}px, ${dy}px) translate(${now.x}px, ${now.y}px) ${how} translate(${-now.x}px, ${-now.y}px)`;
    for (const a of ghostBody.getAnimations()) a.cancel();
    animate(ghostBody, [{ transform: about(was.x - now.x, was.y - now.y, from) }, { transform: about(0, 0, to) }],
      { duration: turned ? 170 : GLIDE_MS });
  }

  function drawGhost(): void {
    let body = '', blocks = '';
    if (holding && ghost) {
      const pieces = [...station.pieces, ghost];
      // With an illegal ghost there is nothing sensible to say about hatches.
      const after = spot ? analyse(pieces) : null;
      const def = moduleOf(ghost, snap.config.modules);
      const hatches = after?.hatches[station.pieces.length]
        ?? ghost.look.hatches.map(([x, y, side]) => ({ x: ghost!.x + x, y: ghost!.y + y, side, state: 'open' as const }));
      // Where it is illegal it may overlap, and then the cells it needs say nothing.
      const key = spot ? chooseKeys(pieces, snap.config.modules).at(-1)! : pictureKey(ghost.piece, snap.config.modules);
      const d = outline(placedCells(ghost));
      body = `<g class="${spot ? 'fits' : 'misfit'}">${pictureSvg(key, ghost.x, ghost.y)}<path class="outline-under" d="${d}"/><path class="outline" d="${d}"/>${
        pieceSvg(ghost, { def, hatches, pictured: true })}${cellsSvg(ghost.look.exhaust.map(([x, y]) => [ghost!.x + x, ghost!.y + y]), 'exhaust')}</g>`;
      // Hatches of the station that this would block.
      after?.hatches.slice(0, -1).forEach((list, i) => {
        list.forEach((h, k) => {
          if (h.state === 'blocked' && analysis.hatches[i]![k]!.state !== 'blocked') blocks += hatchSvg(h);
        });
      });
    }
    ghostBody.innerHTML = body;
    ghostBlocks.innerHTML = blocks;
    moveGhost();
    drawStrip();
  }

  function drawStation(): void {
    const { modules } = snap.config;
    const tomatoes = snap.tomatoes[seat] ?? [];
    composeStation();
    under.innerHTML = cellsSvg(station.pieces.flatMap((p, i) => (docking.has(i) ? []
      : p.look.exhaust.map(([x, y]): [number, number] => [p.x + x, p.y + y]))), 'exhaust');
    const hatches = station.pieces.map((_, i) => beforeDocking(analysis, i, docking));
    piecesLayer.innerHTML = station.pieces.map((p, i) => pieceSvg(p, {
      def: moduleOf(p, modules), hatches: hatches[i]!, tomatoes: tomatoes[i] ?? 0, airtight: p.piece.airtight && !sealing.has(i),
      pictured: isLoaded(keys[i]!) || docking.has(i),
    })).join('');
    [...piecesLayer.children].forEach((g, i) => g.setAttribute('data-fx', `piece:${i}`));
    // Still in place for measuring, but not to be seen yet.
    for (const i of docking.keys()) piecesLayer.children[i]?.setAttribute('opacity', '0');
    halosLayer.innerHTML = hatches.flatMap((list, i) => (docking.has(i) ? [] : list.filter((h) => h.state === 'open').map(haloSvg))).join('');
    root.style.setProperty('--seat', SEAT_COLOURS[seat]!);

    const cells = new Map<string, [number, number]>();
    if (holding) {
      for (const s of holding.spots.get(holding.orientation) ?? []) {
        for (const [x, y] of holding.look.cells) cells.set(cellKey(s.x + x, s.y + y), [s.x + x, s.y + y]);
      }
    }
    spotsLayer.innerHTML = spotsSvg([...cells.values()]);

    let marks = '';
    if (seat !== snap.viewer) {
      const placed = snap.latest[seat]!.filter((i) => !docking.has(i)).map((i) => station.pieces[i]!);
      // One badge is enough: on the last room, or on the last tube if they built no room.
      const named = placed.findLast((p) => p.piece.kind === 'module') ?? placed.at(-1);
      marks = placed.map((p) => latestSvg(p, p === named, SEAT_COLOURS[seat]!)).join('');
      halosLayer.insertAdjacentHTML('beforeend', placed.map((p) =>
        `<path class="latest-glow" d="${outline(placedCells(p))}" style="stroke:${SEAT_COLOURS[seat]}"/>`).join(''));
    }
    marksLayer.innerHTML = marks;
  }

  // ---- animation ----

  function stopEffects(): void {
    docking.clear();
    sealing.clear();
    dockLayer.replaceChildren();
    effectsLayer.replaceChildren();
  }

  /** Rooms sealed by pieces that have all arrived. */
  function celebrate(): void {
    if (docking.size || !sealing.size) return;
    const rooms = [...sealing];
    sealing.clear();
    drawStation();
    for (const i of rooms) {
      const p = station.pieces[i]!;
      seal(effectsLayer, p, moduleOf(p, snap.config.modules)!.type, piecesLayer.children[i]);
    }
  }

  function startDock(i: number): void {
    const p = station.pieces[i]!;
    const key = keys[i]!;
    const html = pictureOf(key) ? pictureSvg(key, p.x, p.y)
      : pieceSvg(p, { def: moduleOf(p, snap.config.modules), hatches: [] });
    dock(dockLayer, html, p, analysis.hatches[i]!, docking.get(i)!, () => {
      docking.delete(i);
      drawStation();
      flash(effectsLayer, analysis.hatches[i]!);
      celebrate();
    });
  }

  /** What the change means for the station shown, before it is drawn; returns what to set going once it is. */
  function prepare(happened: readonly GameEvent[]): () => void {
    const fresh: number[] = [];
    const grown: number[] = [];
    if (motionOk()) {
      for (const e of happened) {
        if (!('seat' in e) || e.seat !== seat) continue;
        if (e.kind === 'room' || e.kind === 'corridor') {
          docking.set(e.piece, byHand === `${seat}:${e.piece}` ? 0 : FLY_MS);
          fresh.push(e.piece);
        } else if (e.kind === 'sealed') sealing.add(e.piece);
        else if (e.kind === 'tomato') grown.push(e.piece);
      }
    }
    return () => {
      for (const i of fresh) startDock(i);
      celebrate();
      for (const i of grown) grow(piecesLayer.children[i]);
    };
  }

  /** The station that is leaving the screen fades out over the one arriving. */
  function crossFade(): void {
    if (!motionOk()) return;
    const old = scene.cloneNode(true) as HTMLElement;
    // Only a picture: nothing should find it.
    for (const node of old.querySelectorAll('[data-fx]')) node.removeAttribute('data-fx');
    old.querySelector('.spots')!.removeAttribute('class');
    old.classList.add('leaving');
    old.setAttribute('aria-hidden', 'true');
    old.querySelector('canvas')!.getContext('2d')!.drawImage(canvas, 0, 0);
    scene.after(old);
    const fade = animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' })!;
    fade.onfinish = () => old.remove();
    animate(scene, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
  }

  function drawBar(): void {
    bar.innerHTML = snap.setup.seats.map((s, i) => `
      <button data-seat="${i}" class="tab${i === seat ? ' shown' : ''}" title="Show this station">
        ${dot(i)}${escapeHtml(s.name)}${i === snap.actor ? ' <small aria-label="playing">▶</small>' : ''}
      </button>`).join('');
    away.hidden = seat === snap.shown;
    if (away.hidden) return;
    const name = (i: number) => snap.setup.seats[i]!.name;
    const back = name(snap.shown) === 'You' ? 'yours' : escapeHtml(name(snap.shown));
    away.innerHTML = `${dot(seat)}<b>${name(seat) === 'You' ? 'Your' : `${escapeHtml(name(seat))}'s`} station</b>
      <button data-do="home"${holding && snap.waiting === 'turn' ? ' class="primary"' : ''}>Back to ${back}</button>`;
  }

  /** Why the held piece has no legal spot in any orientation: in short, and in full. */
  function why(h: Holding): [string, string?] {
    const name = (i: number) => snap.setup.seats[i]!.name;
    if (snap.waiting === 'over') return ['The game is over.'];
    if (snap.waiting !== 'turn') {
      return [snap.waiting === 'bot' || snap.waiting === 'remote' ? `Wait: ${name(snap.actor)} is playing.` : 'Place pieces on your turn.'];
    }
    if (seat !== snap.actor) return ['Not your station.', `Go back to ${name(snap.actor)}'s station to place.`];
    const me = snap.view.players[seat]!;
    if (h.held.kind === 'module') {
      if (snap.view.actionsLeft === 0) return ['Action already used.', 'You have used your action this turn, so you cannot buy now.'];
      const price = ui.game.price(h.held.slot, seat);
      if (price && !price.affordable) return [`Too expensive: ${price.net}, you have ${me.coins}.`];
    } else if (me.freeTubes === 0) {
      if (snap.view.tubeBought) return ['One corridor a turn.', 'Only one corridor can be bought per turn, and you have no free corridor.'];
      if (me.coins < snap.config.tubeCost) return [`Needs ${snap.config.tubeCost} coins, you have ${me.coins}.`];
      if (snap.config.tubeTakesAction && snap.view.actionsLeft === 0) {
        return ['Action already used.', 'You have used your action this turn, so you cannot buy a corridor now.'];
      }
    }
    return ['Fits nowhere here.', 'It fits nowhere in your station, however you turn it: no hatch can meet one without overlapping or breaking the exhaust rule.'];
  }

  function priceHtml(h: Holding): string {
    const who = seat === snap.actor ? seat : snap.actor;
    if (who < 0) return '';
    if (h.held.kind === 'tube') return corridorPrice(snap.view.players[who]!.freeTubes > 0, snap.config);
    const p = ui.game.price(h.held.slot, who);
    return p ? roomPrice(p, snap) : '';
  }

  function drawStrip(): void {
    const h = holding;
    if (!h) {
      strip.innerHTML = newsHtml(snap);
      return;
    }
    const total = [...h.spots.values()].reduce((a, s) => a + s.length, 0);
    const here = h.spots.get(h.orientation)?.length ?? 0;

    const def = h.held.kind === 'module' ? snap.config.modules[snap.view.shelf[h.held.slot]!.module]! : null;
    const colour = def ? TYPE_COLOURS[def.type]! : '#8894a8';
    const turns: string[] = [];
    for (let o = 0; o < 8; o++) {
      if (canonical(h.shape, o) !== o) continue;
      const n = h.spots.get(o)?.length ?? 0;
      const title = total ? `${n} legal spot${n === 1 ? '' : 's'} this way` : 'Orientation';
      turns.push(`<button data-turn="${o}" class="turn${o === h.orientation ? ' shown' : ''}${total && !n ? ' none' : ''}"
        title="${title}" aria-label="${title}">${thumbnail(oriented(h.shape, o), colour)}</button>`);
    }

    let message = '';
    if (!total) {
      const [short, full] = why(h);
      message = `<div class="warn" title="${escapeHtml(full ?? short)}">${escapeHtml(short)}</div>`;
    } else if (!here) {
      message = '<div class="warn">Doesn\'t fit this way. <button data-do="jump" class="primary">Turn to fit</button></div>';
    }
    let figures: string;
    if (spot && ghost) {
      const after = analyse([...station.pieces, ghost]);
      const blocked = (s: Station) => s.hatches.flat().filter((x) => x.state === 'blocked').length;
      const free = h.held.kind === 'tube' && snap.view.players[seat]!.freeTubes > 0;
      figures = previewHtml(ui.game.preview(spot.action), snap, station.pieces, ghost, blocked(after) - blocked(analysis), free);
    } else figures = `<div class="chips">${priceHtml(h)}</div>`;

    strip.innerHTML = `
      <div class="held-row">
        <b>${escapeHtml(h.name)}</b>
        <span class="held-tools">
          <button data-do="rotate" title="Rotate (R or right click)" aria-label="Rotate">${ICONS.rotate}</button>
          <button data-do="flip" title="Flip (F)" aria-label="Flip">${ICONS.flip}</button>
          <button data-do="drop" title="Put down (Esc)" aria-label="Put down">${ICONS.drop}</button>
          <button data-do="place" class="primary" ${spot ? '' : 'disabled'}>Place</button>
        </span>
        <span class="turns">${turns.join('')}</span>
      </div>
      ${message}
      ${figures}`;
  }

  function drawInfo(): void {
    info.hidden = hovered < 0 || hovered >= station.pieces.length;
    if (info.hidden) return;
    info.innerHTML = pieceDetails(hovered, station.pieces, analysis, snap, seat);
    // On the other side from the room, so as not to cover it.
    const p = station.pieces[hovered]!;
    const middle = camera.x + (p.x + p.look.width / 2) * CELL * camera.scale;
    info.classList.toggle('left', middle > svg.getBoundingClientRect().width / 2);
  }

  function render(): void {
    const next = ui.game.snapshot();
    const selected = ui.selection.get();
    const nextSeat = selected.station ?? next.shown;
    const moved = nextSeat !== seat || !station;
    const changed = next !== snap;
    const first = !station;
    const happened = changed && !first ? events(snap, next) : [];
    // An undo or another game: nothing on its way still holds.
    const undone = changed && !first && next.view.players[seat]!.pieces.length < station.pieces.length;
    snap = next;
    if (moved && !first) {
      if (!auto) cameras.set(seat, { ...(goal ?? camera) });
      crossFade();
    }
    if (moved || undone) stopEffects();
    seat = nextSeat;
    station = layout(snap.view.players[seat]!.pieces, snap.config.modules);
    analysis = analyse(station.pieces);
    placing = snap.waiting === 'turn' && seat === snap.actor;
    if (moved) {
      const kept = cameras.get(seat);
      auto = !kept;
      if (kept) moveTo(kept, !first);
      pointer = null;
      drawn = null;
    }
    if (moved || changed) hovered = -1;
    holding = holdingNow();
    if (holding) preload(holding);
    if (!holding) pointer = null;
    aim();
    const go = prepare(happened);
    drawBar();
    drawStation();
    go();
    drawGhost();
    const list = strip.querySelector('.news ol');
    if (list) list.scrollTop = list.scrollHeight;
    drawInfo();
    if (auto) fit(!first);
  }

  // ---- input ----

  const pointers = new Map<number, [number, number]>();
  let downAt: [number, number] = [0, 0];
  let dragged = false;

  const pieceAt = ([x, y]: [number, number]) => analysis.occupied.get(cellKey(Math.floor(x), Math.floor(y))) ?? -1;

  function hover(at: [number, number]): void {
    const over = pieceAt(at);
    if (over !== hovered) {
      hovered = over;
      drawInfo();
    }
  }

  function point(at: [number, number]): void {
    pointer = at;
    const before = ghost;
    const was = spot;
    aim();
    if (was !== spot || before?.x !== ghost?.x || before?.y !== ghost?.y) drawGhost();
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) {
      downAt = local(e);
      dragged = false;
    } else dragged = true;
  });

  svg.addEventListener('pointermove', (e) => {
    const now = local(e);
    const last = pointers.get(e.pointerId);
    if (!last) {
      if (e.pointerType === 'touch') return;
      const at = toCells(now);
      hover(at);
      if (holding) point(at);
      return;
    }
    if (!dragged && Math.hypot(now[0] - downAt[0], now[1] - downAt[1]) < (e.pointerType === 'touch' ? 10 : 5)) return;
    dragged = true;
    halt();
    auto = false;
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
      const span = (a: [number, number]) => Math.hypot(a[0] - other[0], a[1] - other[1]) || 1;
      zoom(span(now) / span(last), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
      camera.x += (now[0] - last[0]) / 2;
      camera.y += (now[1] - last[1]) / 2;
    } else {
      camera.x += now[0] - last[0];
      camera.y += now[1] - last[1];
    }
    pointers.set(e.pointerId, now);
    applyCamera();
  });

  svg.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId) || pointers.size || dragged || e.button !== 0) return;
    const at = toCells(local(e));
    if (e.pointerType === 'mouse') {
      hover(at);
      if (!holding) return;
      point(at);
      place(); // wherever the click was: the ghost shows what it does, and Undo takes it back
    } else if (holding && placing && onGhost(at) && spot) {
      place(); // the second tap
    } else {
      hover(at);
      if (!holding) return;
      point(at);
      if (ghost && !spot && onGhost(at)) refuse();
    }
  });
  svg.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  svg.addEventListener('pointerleave', () => {
    // The ghost stays, so that its preview can still be read and "Place here" used.
    if (hovered >= 0 && !pointers.size) {
      hovered = -1;
      drawInfo();
    }
  });

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const lines = e.deltaMode === 1 ? 20 : 1;
    zoom(Math.exp(-e.deltaY * lines * 0.0015), ...local(e));
  }, { passive: false });

  viewBox.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    // A long press also raises this; only a mouse should rotate.
    if (holding && (e as PointerEvent).pointerType !== 'touch') ui.selection.rotate();
  });

  el.addEventListener('click', onClick);
  function onClick(e: Event): void {
    const button = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!button || !el.contains(button)) return;
    const { seat: tab, turn, do: what } = button.dataset;
    if (tab !== undefined) ui.selection.set({ station: Number(tab) === snap.shown ? null : Number(tab) });
    else if (turn !== undefined) turnTo(Number(turn));
    else if (what === 'home') ui.selection.set({ station: null });
    else if (what === 'fit') {
      cameras.delete(seat);
      auto = true;
      fit(true);
    } else if (what === 'in' || what === 'out') {
      const { width, height } = svg.getBoundingClientRect();
      auto = false;
      moveTo(zoomed(goal ?? camera, what === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP, width / 2, height / 2), true);
    } else if (what === 'key') {
      keyPanel.hidden = !keyPanel.hidden;
      button.setAttribute('aria-pressed', `${!keyPanel.hidden}`);
    } else if (what === 'rotate') ui.selection.rotate();
    else if (what === 'flip') ui.selection.flip();
    else if (what === 'drop') ui.selection.set({ held: null });
    else if (what === 'place') place();
    else if (what === 'jump' && holding) {
      // The next one with a spot, turning clockwise first.
      const { orientation } = ui.selection.get();
      const order = [1, 2, 3, 0, 1, 2, 3].map((turns, i) =>
        ((orientation & 4) ^ (i >= 3 ? 4 : 0)) | ((orientation + turns) & 3));
      const found = order.find((o) => holding!.spots.has(canonical(holding!.shape, o)));
      if (found !== undefined) turnTo(found);
    }
  }

  function onKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !ui.selection.get().held) return;
    if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = e.key.toLowerCase();
    if (key === 'r') ui.selection.rotate();
    else if (key === 'f') ui.selection.flip();
    else if (key === 'escape') ui.selection.set({ held: null });
    else return;
    e.preventDefault();
  }
  window.addEventListener('keydown', onKey);

  const resize = new ResizeObserver(() => {
    if (auto) fit(false);
    else paint();
  });
  resize.observe(viewBox);

  const offs = [ui.game.subscribe(render), ui.selection.subscribe(render)];
  render();

  return () => {
    gone = true;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(easing);
    stopEffects();
    for (const off of offs) off();
    resize.disconnect();
    window.removeEventListener('keydown', onKey);
    el.removeEventListener('click', onClick);
  };
};
