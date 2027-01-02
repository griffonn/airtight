/** The station board: look at any station, and place what is held on your own. */
import './board.css';
import { actionKind, actionOrientation, actionSlot, actionX, actionY } from '../../engine/actions.ts';
import { TUBES } from '../../engine/pieces.ts';
import { ActionKind, type Action, type Shape } from '../../engine/types.ts';
import { newsStart } from '../core/news.ts';
import { chooseKeys, pictureKey, pictureOf, PICTURE_CELL } from '../art/choose.ts';
import { compose, isLoaded, load, type Composed } from '../art/pictures.ts';
import { canonical, layout, originOf, oriented, type Layout, type Oriented, type Placed } from '../core/geometry.ts';
import { escapeHtml, SEAT_COLOURS, TUBE_NAMES, TYPE_COLOURS, TYPE_NAMES } from '../core/text.ts';
import { blockedMark, typeLabel } from '../marks/index.ts';
import type { Held, Snapshot } from '../core/types.ts';
import type { Mount } from '../core/ui.ts';
import { pieceDetails, previewText } from './details.ts';
import { CELL, cellsSvg, hatchSvg, latestSvg, outline, pictureSvg, pieceSvg, placedCells, thumbnail } from './draw.ts';
import { analyse, cellKey, moduleOf, type Station } from './model.ts';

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

const KEY_HTML = `
  <div><i class="swatch met"></i> hatches connected</div>
  <div><i class="swatch open"></i> open hatch</div>
  <div><i class="swatch dead"></i> faces an exhaust: can never connect</div>
  <div>${blockedMark({ hidden: true })} blocked hatch: −1 point</div>
  <div><i class="swatch exhaust"></i> exhaust: stays empty for good</div>
  <div><i class="swatch airtight"></i> ✔ airtight room</div>
  <div><i class="swatch spot"></i> where the held piece fits</div>
  <div><i class="swatch latest"></i> LATEST: what a rival placed on their last building turn</div>
  <div>On a room: top left its points, top right its type. In the middle, points for each other room of the types shown that is linked (two rooms with an arrow: by hatches, also via corridors and the hub) or shares a wall (two blocks).</div>
  <div>Types: ${TYPE_NAMES.map((_, t) => typeLabel(t)).join(' ')}</div>
  <div class="dim">+ and − buttons, wheel or pinch: zoom. Drag: pan. Holding a piece: R or right click rotates, F flips, Esc puts it down.</div>`;

export const mountBoard: Mount = (el, ui) => {
  el.innerHTML = `
    <div class="board">
      <div class="board-main">
      <div class="board-bar"></div>
      <div class="board-view">
        <svg class="under" aria-hidden="true">
          <defs><pattern id="board-hatching" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#9fb0c8" stroke-width="2"/></pattern></defs>
          <g class="world"></g>
        </svg>
        <canvas aria-hidden="true"></canvas>
        <svg class="over">
          <g class="world"><g class="spots"></g><g class="pieces"></g><g class="ghost"></g></g>
        </svg>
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
  /** From back to front: exhaust cells, the pictures of the pieces, and everything drawn over them. */
  const under = $<SVGGElement>('.under .world');
  const canvas = $<HTMLCanvasElement>('canvas');
  const svg = $<SVGSVGElement>('.over');
  const world = $<SVGGElement>('.over .world');
  const spotsLayer = $<SVGGElement>('.spots');
  const piecesLayer = $<SVGGElement>('.pieces');
  const ghostLayer = $<SVGGElement>('.ghost');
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
  let hovered = -1;

  // ---- camera ----

  function applyCamera(): void {
    for (const layer of [under, world]) layer.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.scale})`);
    frame ||= requestAnimationFrame(paint);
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
    const parts = station.pieces.flatMap(({ x, y }, i) => (isLoaded(keys[i]!) ? [{ key: keys[i]!, x, y }] : []));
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

  function fit(): void {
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
    camera.scale = Math.min(MAX_SCALE, width / ((right - left) * CELL), height / ((bottom - top) * CELL));
    camera.x = width / 2 - ((left + right) / 2) * CELL * camera.scale;
    camera.y = height / 2 - ((top + bottom) / 2) * CELL * camera.scale;
    applyCamera();
  }

  /** Zooms keeping the screen point (sx, sy), relative to the svg, where it is. */
  function zoom(factor: number, sx: number, sy: number): void {
    const scale = Math.min(MAX_ZOOM, Math.max(MIN_SCALE, camera.scale * factor));
    camera.x = sx - ((sx - camera.x) * scale) / camera.scale;
    camera.y = sy - ((sy - camera.y) * scale) / camera.scale;
    camera.scale = scale;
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

  function place(): void {
    if (!spot || !placing) return;
    const { action } = spot;
    pointer = null;
    ui.selection.set({ held: null, orientation: 0 });
    ui.game.act(action);
  }

  function turnTo(orientation: number): void {
    ui.selection.set({ orientation });
  }

  // ---- drawing ----

  function drawGhost(): void {
    if (!holding || !ghost) {
      ghostLayer.innerHTML = '';
    } else {
      const pieces = [...station.pieces, ghost];
      // With an illegal ghost there is nothing sensible to say about hatches.
      const after = spot ? analyse(pieces) : null;
      const def = moduleOf(ghost, snap.config.modules);
      const hatches = after?.hatches[station.pieces.length]
        ?? ghost.look.hatches.map(([x, y, side]) => ({ x: ghost!.x + x, y: ghost!.y + y, side, state: 'open' as const }));
      // Where it is illegal it may overlap, and then the cells it needs say nothing.
      const key = spot ? chooseKeys(pieces, snap.config.modules).at(-1)! : pictureKey(ghost.piece, snap.config.modules);
      let html = `<g class="${spot ? 'fits' : 'misfit'}">${pictureSvg(key, ghost.x, ghost.y)}<path class="outline" d="${
        outline(placedCells(ghost))}"/>${pieceSvg(ghost, { def, hatches, pictured: true })}${cellsSvg(ghost.look.exhaust.map(([x, y]) => [ghost!.x + x, ghost!.y + y]), 'exhaust')}</g>`;
      // Hatches of the station that this would block.
      after?.hatches.slice(0, -1).forEach((list, i) => {
        list.forEach((h, k) => {
          if (h.state === 'blocked' && analysis.hatches[i]![k]!.state !== 'blocked') html += hatchSvg(h);
        });
      });
      ghostLayer.innerHTML = html;
    }
    drawStrip();
  }

  function drawStation(): void {
    const { modules } = snap.config;
    const tomatoes = snap.tomatoes[seat] ?? [];
    composeStation();
    under.innerHTML = cellsSvg(analysis.exhaust.values(), 'exhaust');
    piecesLayer.innerHTML = station.pieces.map((p, i) => pieceSvg(p, {
      def: moduleOf(p, modules), hatches: analysis.hatches[i]!, tomatoes: tomatoes[i] ?? 0, airtight: p.piece.airtight,
      pictured: isLoaded(keys[i]!),
    })).join('');
    root.style.setProperty('--seat', SEAT_COLOURS[seat]!);

    const cells = new Map<string, [number, number]>();
    if (holding) {
      for (const s of holding.spots.get(holding.orientation) ?? []) {
        for (const [x, y] of holding.look.cells) cells.set(cellKey(s.x + x, s.y + y), [s.x + x, s.y + y]);
      }
    }
    spotsLayer.innerHTML = cellsSvg(cells.values(), 'spot');

    if (seat !== snap.viewer) {
      const placed = snap.latest[seat]!.map((i) => station.pieces[i]!);
      // One badge is enough: on the last room, or on the last tube if they built no room.
      const named = placed.findLast((p) => p.piece.kind === 'module') ?? placed.at(-1);
      piecesLayer.insertAdjacentHTML('beforeend', placed.map((p) => latestSvg(p, p === named)).join(''));
    }
  }

  function drawBar(): void {
    const tabs = snap.setup.seats.map((s, i) => `
      <button data-seat="${i}" class="tab${i === seat ? ' shown' : ''}" title="Show this station">
        <i style="background:${SEAT_COLOURS[i]}"></i>${escapeHtml(s.name)}${i === snap.actor ? ' <small>▶ playing</small>' : ''}
      </button>`).join('');
    const away = snap.actor >= 0 && seat !== snap.shown;
    bar.innerHTML = `${tabs}
      ${away ? '<button data-do="home" class="primary">Back to active</button>' : ''}
      <span class="spacer"></span>
      <button data-do="key" aria-pressed="${!keyPanel.hidden}">Key</button>
      <button data-do="out" title="Zoom out" aria-label="Zoom out">−</button>
      <button data-do="in" title="Zoom in" aria-label="Zoom in">+</button>
      <button data-do="fit" title="Fit the station to the window">Fit</button>`;
  }

  /** Why the held piece has no legal spot in any orientation. */
  function why(h: Holding): string {
    const name = (i: number) => escapeHtml(snap.setup.seats[i]!.name);
    if (snap.waiting === 'over') return 'The game is over.';
    if (snap.waiting !== 'turn') return snap.waiting === 'bot' || snap.waiting === 'remote' ? `Wait: ${name(snap.actor)} is playing.` : 'Pieces are placed during a turn.';
    if (seat !== snap.actor) {
      return `You are looking at ${name(seat)}'s station. <button data-do="home" class="primary">Back to ${name(snap.actor)}'s to place</button>`;
    }
    const me = snap.view.players[seat]!;
    if (h.held.kind === 'module') {
      if (snap.view.actionsLeft === 0) return 'You have used your action this turn, so you cannot buy now.';
      const price = ui.game.price(h.held.slot, seat);
      if (price && !price.affordable) return `You cannot afford it: it costs ${price.net}, you have ${me.coins}.`;
    } else if (me.freeTubes === 0) {
      if (snap.view.tubeBought) return 'Only one corridor can be bought per turn, and you have no free corridor.';
      if (me.coins < snap.config.tubeCost) return `A corridor costs ${snap.config.tubeCost} coins; you have ${me.coins}.`;
      if (snap.config.tubeTakesAction && snap.view.actionsLeft === 0) return 'You have used your action this turn, so you cannot buy a corridor now.';
    }
    return 'It fits nowhere in your station, however you turn it: no hatch can meet one without overlapping or breaking the exhaust rule.';
  }

  function priceText(h: Holding): string {
    const who = seat === snap.actor ? seat : snap.actor;
    if (who < 0) return '';
    if (h.held.kind === 'tube') {
      return (snap.view.players[who]!.freeTubes > 0 ? 'Uses a free corridor.' : `Costs ${snap.config.tubeCost} coins${snap.config.tubeTakesAction ? ' and your action' : ''}.`);
    }
    const p = ui.game.price(h.held.slot, who);
    if (!p) return '';
    return `Price <b>${p.net}</b>: ${p.rival} to ${escapeHtml(snap.setup.seats[p.owner]!.name)} + ${p.own} to the bank${p.bounty ? ` − ${p.bounty} bounty` : ''}`;
  }

  /** What others did since the viewer's last turn, oldest first. */
  function newsHtml(): string {
    const { log, viewer, waiting, setup } = snap;
    if (waiting === 'over' || !setup.seats.some((s) => s.kind === 'human')) return '';
    const news = log.slice(newsStart(log, viewer, waiting === 'turn'))
      .filter((e) => e.seat !== viewer && !(e.seat === null && e.text === 'Round 1 begins.'));
    if (!news.length) return '';
    const lines = news.map((e) => {
      if (e.seat === null) return `<li class="event">${escapeHtml(e.text)}</li>`;
      const mine = e.paid?.to === viewer && e.paid.coins;
      return `<li${mine ? ' class="pays"' : ''}><button data-seat="${e.seat}" title="Show this station"><i style="background:${
        SEAT_COLOURS[e.seat]}"></i>${escapeHtml(setup.seats[e.seat]!.name)}</button> ${escapeHtml(e.text)}${
        mine ? ` <b>(+${mine} coins to ${viewer === snap.you ? 'you' : escapeHtml(setup.seats[viewer]!.name)})</b>` : ''}</li>`;
    });
    return `<div class="news"><b>Since ${viewer !== snap.you && setup.seats.filter((s) => s.kind === 'human').length > 1
      ? `${escapeHtml(setup.seats[viewer]!.name)}'s` : 'your'} last turn</b><ol>${lines.join('')}</ol></div>`;
  }

  function drawStrip(): void {
    const h = holding;
    if (!h) {
      strip.innerHTML = `${newsHtml()}<div class="dim">${snap.waiting === 'turn' && seat === snap.actor
        ? 'Point at a room on the board to see its details.'
        : 'Point at (or tap) a room to see its details.'}</div>`;
      return;
    }
    const total = [...h.spots.values()].reduce((a, s) => a + s.length, 0);
    const here = h.spots.get(h.orientation)?.length ?? 0;

    const colour = h.held.kind === 'module' ? TYPE_COLOURS[snap.config.modules[snap.view.shelf[h.held.slot]!.module]!.type]! : '#8894a8';
    const turns: string[] = [];
    for (let o = 0; o < 8; o++) {
      if (canonical(h.shape, o) !== o) continue;
      const n = h.spots.get(o)?.length ?? 0;
      turns.push(`<button data-turn="${o}" class="turn${o === h.orientation ? ' shown' : ''}${total && !n ? ' none' : ''}"
        title="${total ? `${n} legal spot${n === 1 ? '' : 's'} this way` : 'Orientation'}">${thumbnail(oriented(h.shape, o), colour)}${total ? `<small>${n}</small>` : ''}</button>`);
    }

    let message: string;
    if (!total) {
      message = `<div class="warn">${why(h)}</div>`;
    } else if (!here) {
      message = '<div class="warn">No legal spot this way round. <button data-do="jump" class="primary">Turn it so it fits</button></div>';
    } else if (spot && ghost) {
      const after = analyse([...station.pieces, ghost]);
      const blocked = (s: Station) => s.hatches.flat().filter((x) => x.state === 'blocked').length;
      const free = h.held.kind === 'tube' && snap.view.players[seat]!.freeTubes > 0;
      message = previewText(ui.game.preview(spot.action), snap, station.pieces, ghost, blocked(after) - blocked(analysis), free);
    } else {
      message = `<div>${here} legal spot${here === 1 ? '' : 's'} this way round (shaded). ${matchMedia('(pointer: coarse)').matches ? 'Tap one to try it there.' : 'Point at the board; click to place.'}</div>`;
    }

    strip.innerHTML = `
      <div class="held-row">
        <b>${escapeHtml(h.name)}</b>
        <button data-do="rotate" title="R or right click">⟳ Rotate<span class="key"> (R)</span></button>
        <button data-do="flip" title="F">⇋ Flip<span class="key"> (F)</span></button>
        <button data-do="drop" title="Esc">✕ Put down<span class="key"> (Esc)</span></button>
        <button data-do="place" class="primary" ${spot ? '' : 'disabled'}>Place here</button>
        <span class="turns">${turns.join('')}</span>
      </div>
      ${spot && total && here ? '' : `<div class="dim">${priceText(h)}</div>`}
      ${message}`;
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
    snap = next;
    if (moved && station && !auto) cameras.set(seat, { ...camera });
    seat = nextSeat;
    station = layout(snap.view.players[seat]!.pieces, snap.config.modules);
    analysis = analyse(station.pieces);
    placing = snap.waiting === 'turn' && seat === snap.actor;
    if (moved) {
      const kept = cameras.get(seat);
      auto = !kept;
      if (kept) {
        Object.assign(camera, kept);
        applyCamera();
      }
      pointer = null;
    }
    if (moved || changed) hovered = -1;
    holding = holdingNow();
    if (holding) preload(holding);
    if (!holding) pointer = null;
    aim();
    drawBar();
    drawStation();
    drawGhost();
    const list = strip.querySelector('.news ol');
    if (list) list.scrollTop = list.scrollHeight;
    drawInfo();
    if (auto) fit();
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
      if (holding) point(at);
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
      fit();
    } else if (what === 'in' || what === 'out') {
      const { width, height } = svg.getBoundingClientRect();
      zoom(what === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP, width / 2, height / 2);
    } else if (what === 'key') {
      keyPanel.hidden = !keyPanel.hidden;
      drawBar();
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
    if (auto) fit();
    else paint();
  });
  resize.observe(viewBox);

  const offs = [ui.game.subscribe(render), ui.selection.subscribe(render)];
  render();

  return () => {
    gone = true;
    cancelAnimationFrame(frame);
    for (const off of offs) off();
    resize.disconnect();
    window.removeEventListener('keydown', onKey);
    el.removeEventListener('click', onClick);
  };
};
