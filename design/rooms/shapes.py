"""Plan geometry of a room: the chamber (round, octagonal, triangular or straight) inside its own cells, hatch necks,
walls and where signs go. Room coordinates: one cell = 1, x right, y down, as in the engine."""
import math
from shapely.geometry import Point, Polygon, box, LineString
from shapely.ops import unary_union

T = 0.08          # wall thickness
TALL, LOW = 0.66, 0.22
K = 0.5           # a wall 1 high is drawn 0.5 cells tall, seen 63 degrees from above; the floor is drawn square
DIRS = [(0, -1), (1, 0), (0, 1), (-1, 0)]   # N E S W

ROUND_CORNERS = {'bent-croquet-hoop', 'algae-horseshoe', 'horseshoe-magnet', 'lucky-horseshoe-sump',
                 'bargain-bin-tokamak', 'muffler-no-warranty'}


def cells_of(o):
    return unary_union([box(x, y, x + 1, y + 1) for x, y in o['cells']])


def form(o):
    """circle, octagon, triangle or straight, told from the cells."""
    C, w, h = {tuple(c) for c in o['cells']}, o['width'], o['height']
    missing = {(x, y) for x in range(w) for y in range(h)} - C
    if not missing:
        return 'straight'
    if missing == {(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)} and w > 3 and h > 3:
        return 'circle' if w == h else 'octagon'
    corners = {(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)} & missing
    return 'triangle' if corners and len(missing) * 2 <= w * h + 1 and not is_ring(C, w, h) else 'ring'


def is_ring(C, w, h):
    return sum(c in C for c in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]) == 4


def relaxed(o, room_id):
    """The room as drawn while the cells around its cut corners are free: round, octagonal or triangular.
    It may bulge into cells it does not own, and draw back a little inside its own."""
    cells, w, h = cells_of(o), o['width'], o['height']
    f = 'straight' if room_id.startswith('corridor') else form(o)
    if f == 'circle':
        r = 1.35
        s = box(r, r, w - r, h - r).buffer(r, quad_segs=20)
        # Straight along the whole cell edge at a door, else a slit opens beside the neighbour.
        mids = [(hatch_mid(d), DIRS[d[2]]) for d in o['hatches']]
        sills = [LineString([(x - dy * .5, y - dx * .5), (x + dy * .5, y + dx * .5)]) for (x, y), (dx, dy) in mids
                 if x in (0, w) or y in (0, h)]
        s = unary_union([s] + sills).convex_hull
    elif f == 'octagon':
        s = cells.convex_hull
    elif f == 'triangle':
        s = sharpened(cells.convex_hull, o)
    else:
        s = cells
        if room_id in ROUND_CORNERS:
            r = .8
            outer = [(hx, hy) for hx, hy, side in o['hatches'] if not (0 <= hx + DIRS[side][0] < w and 0 <= hy + DIRS[side][1] < h)]
            for cx, cy in ((0, 0), (w, 0), (0, h), (w, h)):
                if (min(cx, w - 1), min(cy, h - 1)) in outer:       # a door keeps its corner square
                    continue
                ox, oy = (r if cx == 0 else w - r), (r if cy == 0 else h - r)
                corner = box(min(cx, ox), min(cy, oy), max(cx, ox), max(cy, oy))
                s = s.difference(corner.difference(Point(ox, oy).buffer(r, quad_segs=10)))
    own = {tuple(c) for c in o['cells']}
    for x, y, side in o['hatches']:
        dx, dy = DIRS[side]
        d = .2 if f == 'ring' else .5                      # the floor at the door, so that it ends flat
        mx, my = x + .5 + dx * (.5 - d / 2), y + .5 + dy * (.5 - d / 2)
        if f != 'circle':                                  # its curve leaves a door's width flat to 0.01
            s = s.union(box(mx - (d / 2 if dx else .5), my - (d / 2 if dy else .5), mx + (d / 2 if dx else .5), my + (d / 2 if dy else .5)))
        if 0 <= x + dx < w and 0 <= y + dy < h and (x + dx, y + dy) not in own:
            s = s.difference(box(x + dx, y + dy, x + dx + 1, y + dy + 1))   # a door needs the cell before it
            if f == 'circle':                              # and square corners around it
                s = s.union(unary_union([box(x + dx + a, y + dy + b, x + dx + a + 1, y + dy + b + 1) for a, b in DIRS
                                         if (x + dx + a, y + dy + b) in own]))
    return clean(without_nicks(s), room_id)


def nicks(poly):
    """Corners that cut sharply into the room: slits left where a slanted wall just misses the square floor at a door."""
    p = list((poly if poly.exterior.is_ccw else Polygon(list(poly.exterior.coords)[::-1])).exterior.coords)[:-1]
    out = []
    for a, b, c in zip(p[-1:] + p, p, p[1:] + p[:1]):
        u, v = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1])
        if math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) < -math.radians(100):
            out.append(b)
    return out


def without_nicks(s):
    s = s.simplify(.002)
    bad = nicks(s)
    return Polygon([q for q in list(s.exterior.coords)[:-1] if q not in bad]) if bad else s


def sharpened(hull, o):
    """Brings the short flat sides of a stepped outline to points, except where a door needs them."""
    p = list(hull.exterior.coords)[:-1]
    n = len(p)
    flat = lambda a, b: abs(a[0] - b[0]) < 1e-6 or abs(a[1] - b[1]) < 1e-6
    longest = max(math.dist(p[i], p[(i + 1) % n]) for i in range(n) if flat(p[i], p[(i + 1) % n]))
    new = list(p)
    for i in range(n):
        j = (i + 1) % n
        a, b = p[i], p[j]
        L = math.dist(a, b)
        if not flat(a, b) or L > longest - .5 or any(Point(hatch_mid(h)).distance(LineString([a, b])) < .01 for h in o['hatches']):
            continue
        before, after = not flat(p[i - 1], a), not flat(b, p[(j + 1) % n])
        at = lambda t: (a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L)
        if before and after:
            new[i], new[j] = at(L / 2 - .2), at(L / 2 + .2)
        elif before:
            new[i] = at(L - .4)
        elif after:
            new[j] = at(.4)
    return Polygon(new)


def clean(s, room_id):
    s = s.buffer(.003, join_style=2).buffer(-.003, join_style=2).simplify(.002)
    assert s.geom_type == 'Polygon' and not s.interiors, (room_id, s.geom_type)
    return Polygon(s.exterior.coords) if s.exterior.is_ccw else Polygon(list(s.exterior.coords)[::-1])


def outline(o, room_id, fit=False):
    return clean(cells_of(o), room_id) if fit else relaxed(o, room_id)


def needs(o, room_id):
    """Cells that must be free for the relaxed picture; otherwise the board uses the one that fits the cells exactly."""
    s, cells = relaxed(o, room_id), cells_of(o)
    own = {tuple(c) for c in o['cells']}
    out = set()
    over = s.difference(cells)
    for x in range(-1, o['width'] + 1):
        for y in range(-1, o['height'] + 1):
            if (x, y) not in own and over.intersection(box(x, y, x + 1, y + 1)).area > 1e-3:
                out.add((x, y))
    for x, y in own:                                 # where the room draws back from an edge, nobody may touch it
        for dx, dy in DIRS:
            if (x + dx, y + dy) in own:
                continue
            strip = box(x + max(dx, 0) - (dx > 0) * .1, y + max(dy, 0) - (dy > 0) * .1,
                        x + (1 if not dx else max(dx, 0) + (dx < 0) * .1), y + (1 if not dy else max(dy, 0) + (dy < 0) * .1))
            if strip.difference(s).area > .006:
                out.add((x + dx, y + dy))
    return sorted(out)


def edges(poly):
    """[(a, b, inward normal, how much it faces the camera)]. 1: a back wall, 0: a side wall, -1: a front wall."""
    p = list(poly.exterior.coords)[:-1]
    out = []
    for a, b in zip(p, p[1:] + p[:1]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy)
        if L < 1e-6:
            continue
        n = (-dy / L, dx / L)
        m = ((a[0] + b[0]) / 2 + n[0] * .004, (a[1] + b[1]) / 2 + n[1] * .004)
        if not poly.contains(Point(m)):
            n = (-n[0], -n[1])
        out.append((a, b, n, n[1]))
    return out


def wall_height(facing):
    t = min(1, max(0, (facing + .6) / .55))
    return LOW + (TALL - LOW) * t * t * (3 - 2 * t)


def hatch_mid(h):
    dx, dy = DIRS[h[2]]
    return h[0] + .5 + dx * .5, h[1] + .5 + dy * .5


def tall_runs(poly, hatches):
    """Stretches of tall wall along which signs and furniture can hang: lists of points on the wall's inner face."""
    inner = edges(poly)
    runs, cur = [], []
    def flat(e):
        return e[3] > .6
    k = next((i for i, e in enumerate(inner) if not flat(e)), 0)
    for e in inner[k:] + inner[:k]:
        if flat(e):
            if cur and math.dist(cur[-1][1], e[0]) > 1e-3:
                runs.append(cur); cur = []
            cur.append(e)
        elif cur:
            runs.append(cur); cur = []
    if cur:
        runs.append(cur)
    lines = []
    for r in runs:
        pts = [r[0][0]] + [e[1] for e in r]
        lines.append(LineString(pts))
    return lines


def seats(line, width, blocked, step=.05, sag_max=.17):
    """Places for a flat thing `width` wide against the wall: (centre, normal, chord polygon ends)."""
    s = width / 2
    while s <= line.length - width / 2 + 1e-6:
        a, b = line.interpolate(s - width / 2), line.interpolate(s + width / 2)
        mid = line.interpolate(s)
        L = a.distance(b)
        if L > width * .96:
            ux, uy = (b.x - a.x) / L, (b.y - a.y) / L
            n = (-uy, ux)
            if n[1] < 0:
                n = (uy, -ux)
            sag = max(0, max((-(line.interpolate(s - width / 2 + width * i / 6).x - a.x) * n[0]
                              - (line.interpolate(s - width / 2 + width * i / 6).y - a.y) * n[1]) for i in range(7)))
            out = max(0, max(((line.interpolate(s - width / 2 + width * i / 6).x - a.x) * n[0]
                              + (line.interpolate(s - width / 2 + width * i / 6).y - a.y) * n[1]) for i in range(7)))
            if sag < sag_max and out < .12 and all(mid.distance(Point(m)) > width / 2 + .33 for m in blocked):
                off = T + .005 + out
                cx, cy = (a.x + b.x) / 2 + n[0] * off, (a.y + b.y) / 2 + n[1] * off
                yield (cx, cy), n, (ux, uy)
        s += step
