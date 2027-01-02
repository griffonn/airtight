"""Soft stepped hulls for the 11 'triangle' rooms, always inside their own cells. python3 -B sketch.py"""
import sys, math, os
sys.dont_write_bytecode = True
sys.path.insert(0, '/home/user/airtight/design/rooms/painted')
import top
from shapely.geometry import Polygon, Point, LineString, box
from PIL import Image, ImageDraw, ImageFont
S, PX = top.S, top.PX
here = os.path.dirname(os.path.abspath(__file__))
DOOR = .17            # free length beside a door (the wall is straight for .66)
FLAT = .30            # every outer cell edge keeps at least this much on the grid line

# outer corner (x, y): (length along the horizontal edge, along the vertical edge, exponent: 2 round, 1 a straight cut)
def sym(w, d):
    return d | {(w - x, y): v for (x, y), v in d.items()}
R = {
 'porch-light-cabin': sym(3, {(1, 0): (.17, .7, 2), (0, 1): (.7, .17, 2), (0, 2): (.6, .17, 2)}),
 'suspicious-corner-planter': {(0, 0): (.17, .5, 2), (1, 0): (.17, .6, 2), (2, 1): (.6, .17, 2), (2, 2): (.6, .17, 2), (0, 2): (.7, .7, 2)},
 'cracked-cupola': sym(3, {(1, 0): (.35, .7, 2), (0, 1): (.7, .5, 2), (0, 2): (.35, .2, 2)}),
 'slumping-compost-heap': {(2, 0): (.17, .35, 2), (3, 0): (.17, .7, 2), (1, 1): (.2, .2, 2), (4, 1): (.7, .7, 2), (0, 2): (.4, .17, 2),
                           (5, 2): (.7, .17, 2), (0, 3): (.35, .17, 2), (5, 3): (.7, .17, 2)},
 'the-sloshing-wedge': {(0, 0): (.25, .2, 2), (0, 1): (.7, .5, 2), (3, 0): (.7, .4, 2), (3, 1): (.4, .3, 2), (1, 2): (.17, .7, 2), (2, 2): (.17, .7, 2)},
 'two-stroke-wonder': sym(3, {(1, 0): (.35, .35, 2), (0, 1): (.17, .5, 2), (0, 2): (.2, .2, 2)}),
 'dented-funnel': sym(4, {(1, 0): (.3, .7, 2), (0, 1): (.17, .5, 2), (0, 2): (.2, .2, 2)}),
 'surplus-nose-cone': sym(5, {(2, 0): (.17, .7, 2), (1, 1): (.7, .17, 2), (0, 2): (.7, .55, 2), (0, 3): (.2, .15, 2)}),
 'tapered-regret': sym(6, {(2, 0): (.7, .7, 2), (1, 1): (.17, .7, 2), (0, 2): (.7, .17, 2), (0, 3): (.2, .17, 2)}),
 'chipped-doorstop': sym(3, {(1, 0): (.35, .5, 2), (0, 1): (.5, .17, 2), (0, 2): (.3, .17, 2)}) | {(2, 0): (.35, .6, 1)},
 'secondhand-pyramid': sym(5, {(2, 0): (.17, .17, 1), (1, 1): (.35, .35, 1), (0, 2): (.17, .17, 1), (0, 3): (.17, .17, 1)}),
}
DENT = {'dented-funnel': (1.6, 2.35, .13)}       # from, to, depth, in the top wall


def organic(o, key):
    own = S.cells_of(o)
    p = list(own.simplify(0).exterior.coords)[:-1]
    if not Polygon(p).exterior.is_ccw: p = p[::-1]
    out = []
    for a, b, c in zip(p[-1:] + p, p, p[1:] + p[:1]):
        u, v = ((a[0] - b[0]), (a[1] - b[1])), ((c[0] - b[0]), (c[1] - b[1]))
        if v[0] * u[1] - v[1] * u[0] < 0:                 # inner corner of a step: stays where it is
            out.append(b); continue
        rx, ry, n = R[key][(round(b[0]), round(b[1]))]
        la, lc = math.hypot(*u), math.hypot(*v)
        ra, rc = (rx, ry) if abs(u[0]) > abs(u[1]) else (ry, rx)
        ua, uc = (u[0] / la, u[1] / la), (v[0] / lc, v[1] / lc)
        N = 1 if n == 1 else 18
        for i in range(N + 1):
            t = math.pi / 2 * i / N                       # from the edge a-b to the edge b-c
            s, q = 1 - math.sin(t), 1 - math.cos(t)
            if n == 1: s, q = 1 - i, i
            out.append((b[0] + ua[0] * ra * s + uc[0] * rc * q, b[1] + ua[1] * ra * s + uc[1] * rc * q))
    s = Polygon(out)
    if key in DENT:
        a, b, d = DENT[key]
        s = s.difference(Polygon([(a + (b - a) * i / 24, d * math.sin(math.pi * i / 24) ** 1.5) for i in range(25)] + [(b, -1), (a, -1)]))
    return Polygon(s.exterior.coords) if s.exterior.is_ccw else Polygon(list(s.exterior.coords)[::-1])


def check(o, key):
    s = organic(o, key); own = S.cells_of(o); C = {tuple(c) for c in o['cells']}
    over = s.difference(own).area
    doors = min(LineString([(x - dy * .33, y - dx * .33), (x + dy * .33, y + dx * .33)]).intersection(s.exterior.buffer(1e-4)).length
                for (x, y), (dx, dy) in [(S.hatch_mid(h), S.DIRS[h[2]]) for h in o['hatches']])
    flat = 9
    for x, y in C:
        for dx, dy in S.DIRS:
            if (x + dx, y + dy) in C: continue
            mx, my = x + .5 + dx * .5, y + .5 + dy * .5
            e = LineString([(mx - dy * .5, my - dx * .5), (mx + dy * .5, my + dx * .5)])
            flat = min(flat, e.intersection(s.exterior.buffer(1e-4)).length)
    assert s.is_valid and over < 1e-9 and doors > .659, (key, over, doors)
    return over, doors, flat, s.area / own.area


top.outline = lambda o, key: organic(o, key) if key in R else S.outline(o, key, fit=True)
top.tubes = lambda o, poly: []
def rings(poly, depths):
    out = []
    for d in depths:
        q = poly.buffer(-d, quad_segs=12) if d else poly
        q = max(q.geoms, key=lambda g: g.area) if q.geom_type != 'Polygon' else q
        out.append(list(q.exterior.coords)[:-1])
    return out
top.rings = rings

BACK = '#111729'
font = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', n)


def put(board, key, x, y, t=0, grid=True):
    """Room with its cell (0,0) at pixel (x, y)."""
    o = top.ROOMS[key]['orientations'][0]
    im, ox, oy = top.draw(top.ROOMS[key])
    w, h = o['width'] * PX, o['height'] * PX
    l, u, r, b = ox, oy, im.width - ox - w, im.height - oy - h
    im = im.rotate(-90 * t, expand=True)
    l, u = [(l, u), (b, l), (r, b), (u, r)][t]
    board.alpha_composite(im, (round(x - l), round(y - u)))
    if grid:
        d = ImageDraw.Draw(board)
        for cx, cy in o['cells']:
            d.rectangle([x + cx * PX, y + cy * PX, x + cx * PX + PX, y + cy * PX + PX], outline='#ffffff70', width=2)


STATION = [('slumping-compost-heap', 0, 0, 0), ('corridor-long', 2, 1, -1), ('mouldy-window-box', 0, 0, 0), ('mouldy-window-box', 2, 3, 0),
           ('tapered-regret', 0, 5, 0), ('the-sloshing-wedge', 0, 5, -1), ('expired-oxygen', 2, 9, -1), ('porch-light-cabin', 0, 11, 1),
           ('chipped-doorstop', 1, 12, -2)]

if __name__ == '__main__':
    W, H = 21 * PX, int(20 * PX)
    board = Image.new('RGBA', (W, H), BACK); d = ImageDraw.Draw(board)
    rows = [(1.1, ['porch-light-cabin', 'suspicious-corner-planter', 'cracked-cupola', 'the-sloshing-wedge', 'chipped-doorstop']),
            (4.5, ['slumping-compost-heap', 'secondhand-pyramid', 'surplus-nose-cone']),
            (9.0, ['tapered-regret', 'dented-funnel', 'two-stroke-wonder'])]
    for y, keys in rows:
        x = .6
        for k in keys:
            o = top.ROOMS[k]['orientations'][0]
            d.text((x * PX, (y - .6) * PX), k, fill='white', font=font(44))
            put(board, k, x * PX, y * PX); d = ImageDraw.Draw(board)
            over, doors, flat, a = check(o, k)
            print(f'{k:27} outside {over:.1e}  door flat {doors:.2f}  least flat per cell edge {flat:.2f}  fills {a:.0%}')
            x += max(o['width'] + 1.1, 3.9 if o['width'] < 4 else 0)
    d.text((.6 * PX, 13.4 * PX), 'In a station, neighbours pushed into the steps (no second picture)', fill='white', font=font(44))
    for k, t, x, y in STATION:
        put(board, k, (x + 2) * PX, (y + 16.4) * PX, t, grid=False)
    board.convert('RGB').resize((W // 2, H // 2), Image.LANCZOS).save(f'{here}/sketch.png')
