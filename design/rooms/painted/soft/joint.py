"""Joint version: soft hulls, outer corners in the own cells, inner step corners filled with a curve that lies under the neighbour.
python3 -B joint.py"""
import sys, math, os, json, glob
sys.dont_write_bytecode = True
sys.path.insert(0, '/home/user/airtight/design/rooms/painted')
import sketch, top, station
from shapely.geometry import Polygon, Point, LineString
from shapely import affinity
from PIL import Image, ImageDraw
S, PX, sym, here = top.S, top.PX, sketch.sym, sketch.here
D = .17                                          # beside a door
# corner (x, y): (length along the horizontal edge, along the vertical edge[, 1 = straight cut]). Outer and inner corners alike.
R = {
 'porch-light-cabin': sym(3, {(1, 0): (D, .4), (1, 1): (.5, .5), (0, 1): (.45, D), (0, 2): (.25, D)}),
 'suspicious-corner-planter': {(0, 0): (D, .25), (1, 0): (D, .45), (1, 1): (.5, .5), (2, 1): (.45, D), (2, 2): (.25, D), (0, 2): (.45, .45)},
 'cracked-cupola': sym(3, {(1, 0): (.35, .55), (1, 1): (.2, .2), (0, 1): (.65, .48), (0, 2): (.25, .2)}),
 'slumping-compost-heap': {(2, 0): (D, .25), (2, 1): (.25, .25), (1, 1): (.25, .25), (1, 2): (.25, .25), (0, 2): (.3, D), (0, 3): (.25, D),
                           (3, 0): (D, .45), (3, 1): (.5, .5), (4, 1): (.45, .45), (4, 2): (.5, .5), (5, 2): (.45, D), (5, 3): (.25, D)},
 'the-sloshing-wedge': {(0, 0): (.25, .25), (0, 1): (.45, .45), (1, 1): (.5, .5), (1, 2): (D, .45), (2, 2): (D, .25), (2, 1): (.2, .2),
                        (3, 1): (.25, .25), (3, 0): (.25, .25)},
 'two-stroke-wonder': sym(3, {(1, 0): (.3, .35), (1, 1): (D, .6), (0, 1): (D, .45), (0, 2): (.2, .2)}),
 'dented-funnel': sym(4, {(1, 0): (.25, .35), (1, 1): (D, .6), (0, 1): (D, .45), (0, 2): (.25, .25)}),
 'surplus-nose-cone': sym(5, {(2, 0): (D, .45), (2, 1): (.5, .5), (1, 1): (.45, D), (1, 2): (.5, D), (0, 2): (.45, .45), (0, 3): (.2, .2)}),
 'tapered-regret': sym(6, {(2, 0): (.45, .45), (2, 1): (D, .5), (1, 1): (D, .45), (1, 2): (.5, .5), (0, 2): (.45, D), (0, 3): (.25, D)}),
 'chipped-doorstop': {(1, 0): (.35, .35), (1, 1): (.5, .6), (0, 1): (.45, D), (0, 2): (.25, D), (2, 0): (.35, .5, 1), (2, 1): (.2, .2), (3, 1): (.3, D), (3, 2): (.25, D)},
 'secondhand-pyramid': sym(5, {(2, 0): (D, .45), (2, 1): (.5, .5), (1, 1): (.45, .45), (1, 2): (.5, .5), (0, 2): (.45, D), (0, 3): (.25, D)}),
}


def organic(o, key):
    p = list(S.cells_of(o).simplify(0).exterior.coords)[:-1]
    if not Polygon(p).exterior.is_ccw: p = p[::-1]
    out = []
    for a, b, c in zip(p[-1:] + p, p, p[1:] + p[:1]):
        u, v = (a[0] - b[0], a[1] - b[1]), (c[0] - b[0], c[1] - b[1])
        rx, ry, *cut = R[key][(round(b[0]), round(b[1]))]
        ra, rc = (rx, ry) if abs(u[0]) > abs(u[1]) else (ry, rx)
        la, lc = math.hypot(*u), math.hypot(*v)
        for i in range(0, 21, 20 if cut else 1):
            t = math.pi / 2 * i / 20
            s, q = ra * (1 - math.sin(t)) / la, rc * (1 - math.cos(t)) / lc
            out.append((b[0] + u[0] * s + v[0] * q, b[1] + u[1] * s + v[1] * q))
    c = list(Polygon(out).buffer(0).exterior.coords)
    return Polygon(c if Polygon(c).exterior.is_ccw else c[::-1])


def check(key):
    o = top.ROOMS[key]['orientations'][0]; s, own, C = organic(o, key), S.cells_of(o), {tuple(c) for c in o['cells']}
    over = s.difference(own)
    steps = [b for b in R[key] if sum((b[0] + i, b[1] + j) in C for i in (-1, 0) for j in (-1, 0)) == 3]
    reach = max(s.exterior.distance(Point(b)) for b in steps)
    door = min(LineString([(x - dy * .33, y - dx * .33), (x + dy * .33, y + dx * .33)]).intersection(s.exterior.buffer(1e-4)).length
               for (x, y), (dx, dy) in [(S.hatch_mid(h), S.DIRS[h[2]]) for h in o['hatches']])
    assert s.is_valid and door > .659 and reach < .25, (key, door, reach)
    flat = 9
    for x, y in C:
        for dx, dy in S.DIRS:
            if (x + dx, y + dy) in C: continue
            mx, my = x + .5 + dx * .5, y + .5 + dy * .5
            e = LineString([(mx - dy * .5, my - dx * .5), (mx + dy * .5, my + dx * .5)])
            flat = min(flat, e.intersection(s.buffer(1e-4)).length)
    print(f'{key:27} past the grid corner {reach:.2f}, area outside {over.area:.3f} cells; door flat {door:.2f}; least contact {flat:.2f}')


top.outline = lambda o, key: organic(o, key) if key in R else (S.cells_of(o) if key.startswith('corridor') else S.outline(o, key))


def turn(key, t):
    o = top.ROOMS[key]['orientations'][0]; w, h = o['width'], o['height']
    return [lambda x, y: (x, y), lambda x, y: (h - y, x), lambda x, y: (w - x, h - y), lambda x, y: (y, w - x)][t]


def turned_outline(key, t):
    f = turn(key, t)
    return Polygon([f(*c) for c in top.outline(top.ROOMS[key]['orientations'][0], key).exterior.coords])


def turned(key, t):
    """Painting turned as it is, marks upright. Returns picture and pixel of the corner of cell (0, 0)."""
    room = top.ROOMS[key]; o0 = room['orientations'][0]; w, h = o0['width'], o0['height']
    im, ox, oy = top.draw(room)
    l, u, r, b = ox, oy, im.width - ox - w * PX, im.height - oy - h * PX
    im = im.rotate(-90 * t, expand=True)
    l, u = [(l, u), (b, l), (r, b), (u, r)][t]
    o = next((q for q in room['orientations'] if q['t'] == t), None) or o0
    poly = turned_outline(key, t)
    station.outline = lambda *a: poly
    for sign, x, y, width, height in station.marks(room, o) if o['t'] == t else []:
        s = Image.open(f'{station.SIGNS}/{sign}.png').convert('RGBA').resize((round(width * PX), round(height * PX)), Image.LANCZOS)
        im.alpha_composite(s, (round(l + x * PX - s.width / 2), round(u + y * PX - s.height / 2)))
    return im, l, u


def plates(board, pieces, x0, y0):
    """Hull metal where four rooms' cells meet, so that rounded corners there do not show space."""
    at = {(p['x'] + c[0], p['y'] + c[1]): i for i, p in enumerate(pieces) for c in p['cells']}
    d = ImageDraw.Draw(board)
    def rect(a, b, c, e): d.rectangle([x0 + a * PX, y0 + b * PX, x0 + c * PX, y0 + e * PX], fill='#56627a')
    for (x, y), i in at.items():
        if all(q in at for q in ((x + 1, y), (x, y + 1), (x + 1, y + 1))): rect(x + .6, y + .6, x + 1.4, y + 1.4)


def intrusion(p, q):
    """How much p's step curves reach into what q shows."""
    if p['id'] not in R or p is q: return 0
    f = lambda r: affinity.translate(turned_outline(r['id'], r['t']), r['x'], r['y'])
    return f(p).intersection(f(q)).difference(affinity.translate(S.cells_of({'cells': p['cells']}), p['x'], p['y'])).area


def order(pieces):
    """Hard rooms last; of two soft rooms, the one that reaches into the other first."""
    soft, res = [p for p in pieces if p['id'] in R], []
    while soft:
        p = min(soft, key=lambda p: sum(intrusion(q, p) for q in soft))      # nobody should have to lie under it
        soft.remove(p); res.append(p)
    return res + [p for p in pieces if p['id'] not in R]


def build(pieces):
    xs = [p['x'] + c[0] for p in pieces for c in p['cells']]; ys = [p['y'] + c[1] for p in pieces for c in p['cells']]
    m = .6; x0, y0 = (m - min(xs)) * PX, (m - min(ys)) * PX
    board = Image.new('RGBA', (int((max(xs) - min(xs) + 1 + 2 * m) * PX), int((max(ys) - min(ys) + 1 + 2 * m) * PX)), sketch.BACK)
    plates(board, pieces, x0, y0)
    for p in order(pieces):
        im, l, u = turned(p['id'], p['t'])
        board.alpha_composite(im, (round(x0 + p['x'] * PX - l), round(y0 + p['y'] * PX - u)))
    return board


def same(p):
    o = next((q for q in top.ROOMS[p['id']]['orientations'] if q['t'] == p['t']), None)
    return bool(o) and sorted(map(tuple, o['cells'])) == sorted(map(tuple, p['cells']))


if __name__ == '__main__':
    W, H = 21 * PX, int(23 * PX)
    board = Image.new('RGBA', (W, H), sketch.BACK); d = ImageDraw.Draw(board)
    rows = [(1.0, ['porch-light-cabin', 'suspicious-corner-planter', 'cracked-cupola', 'the-sloshing-wedge', 'chipped-doorstop']),
            (4.1, ['slumping-compost-heap', 'secondhand-pyramid', 'surplus-nose-cone']), (8.3, ['tapered-regret', 'dented-funnel', 'two-stroke-wonder'])]
    for y, keys in rows:
        x = .6
        for k in keys:
            check(k); o = top.ROOMS[k]['orientations'][0]
            d.text((x * PX, (y - .6) * PX), k, fill='white', font=sketch.font(44))
            im, l, u = turned(k, 0); board.alpha_composite(im, (round(x * PX - l), round(y * PX - u))); d = ImageDraw.Draw(board)
            for cx, cy in o['cells']:
                q = [(x + cx) * PX, (y + cy) * PX]; d.rectangle(q + [q[0] + PX, q[1] + PX], outline='#ffffff38', width=2)
            x += max(o['width'] + 1.1, 3.9 if o['width'] < 4 else 0)
    d.text((.6 * PX, 12 * PX), 'Two stations from bot games: one picture per room, turned; a grey plate where four cells meet', fill='white', font=sketch.font(44))
    sts = json.load(open(glob.glob(f'{here}/../fit/**/stations.json', recursive=True)[0]))
    shown = pairs = 0; worst = 0
    for s in sts:                                                 # after ordering, does a step curve still cover a neighbour?
        s = order([p for p in s if p['id'] in R and same(p)])
        for i in range(len(s)):
            for j in range(i):
                pairs += 1; v = intrusion(s[i], s[j]); worst = max(worst, v); shown += v > .0005
    print(len(sts), 'stations;', pairs, 'pairs of soft rooms; a curve still covers the other room in', shown, 'pairs, at most', round(worst, 4), 'cell')
    sts = sorted((s for s in sts if all(same(p) for p in s if p['id'] != 'hub')), key=lambda s: -len({p['id'] for p in s if p['id'] in R}))
    x = .5
    for s in sts[:2]:
        print([(p['id'], p['t']) for p in s if p['id'] in R])
        im = build(s); k = min(9.9 * PX / im.width, 12.4 * PX / im.height); im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
        board.paste(im, (round(x * PX), int(12.6 * PX))); x += 10.2
    board.convert('RGB').resize((W // 2, H // 2), Image.LANCZOS).save(f'{here}/joint.png')
