"""Plans seen from straight above: the top of every wall lies on the room's outline and all walls lean outwards, so nothing
covers a neighbour and a picture can be turned. Drawn flat, without Blender. Light is the same from all sides, for the same reason.
  python3 design/rooms/painted/top.py [id ...]     writes build/painted/top/<id>.png and .json (size and origin, 192 px per cell)"""
import json, math, os, sys
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
rooms_dir = os.path.dirname(here)
sys.path.insert(0, rooms_dir)
import shapes as S

OUT = f'{rooms_dir}/build/painted/top'
PX, SS = 192, 3                       # pixels per cell, and how much finer it is drawn
RIM, FOOT = .07, .30                  # from the outline: to the inner edge of the wall's top, and to the floor
PAL = json.load(open(f'{rooms_dir}/../marks/palette.json'))
FILL = {k: v['fill'] for k, v in PAL.items() if isinstance(v, dict) and 'fill' in v} | {'hull': '#a9b4c6'}
ROOMS = {r['id']: r for f in ('hull', 'rooms') for r in json.load(open(f'{rooms_dir}/{f}.json'))}


def mix(a, b, t):
    A, B = ([int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(A, B))


def rings(poly, depths):
    """The outline moved inwards by each depth."""
    return [list((poly.buffer(-d, join_style=2, mitre_limit=20) if d else poly).exterior.coords)[:-1] for d in depths]


def draw(room, fit=False):
    """The plan and its origin; `fit`: following the cells exactly, for when neighbours need the cells it bulges into."""
    o = room['orientations'][0]
    fill, ink = FILL[room['type']], '#1a2130'
    poly = S.outline(o, room['id'], fit)
    xs, ys = [p[0] for p in poly.exterior.coords], [p[1] for p in poly.exterior.coords]
    ex = [(x + a, y + b) for x, y in o['exhaust'] for a in (0, 1) for b in (0, 1)] and firing(o)
    flame = .36
    x0, y0 = min(xs) - (flame if ex and ex[0] < 0 else 0), min(ys) - (flame if ex and ex[1] < 0 else 0)
    x1, y1 = max(xs) + (flame if ex and ex[0] > 0 else 0), max(ys) + (flame if ex and ex[1] > 0 else 0)
    pad = 6 / PX
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    k = PX * SS
    im = Image.new('RGBA', (round((x1 - x0) * PX) * SS, round((y1 - y0) * PX) * SS))
    d = ImageDraw.Draw(im)
    at = lambda ps: [((x - x0) * k, (y - y0) * k) for x, y in ps]
    line = lambda ps, w, c=ink: d.line(at(ps), fill=c, width=max(1, round(w * k)), joint='curve')
    area = lambda ps, c: d.polygon(at(ps), fill=c)
    for cx, cy in (o['exhaust'] if ex else []):                  # nozzles, before the walls
        fx, fy = ex
        loc = lambda u, v: (cx + .5 - fx * .5 + fx * v - fy * u, cy + .5 - fy * .5 + fy * v + fx * u)
        area([loc(-.2, .2), loc(.2, .2), loc(.1, .34), loc(-.1, .34)], '#ff9d2e')
        area([loc(-.11, .2), loc(.11, .2), loc(.04, .28), loc(-.04, .28)], '#fff0a0')
        bell = [loc(-.14, -.02), loc(.14, -.02), loc(.25, .22), loc(-.25, .22)]
        area(bell, '#7d8796'); line(bell + bell[:1], .012)
        line([loc(-.19, .1), loc(.19, .1)], .02, '#b9c0cc')
    steps = 12
    ring = rings(poly, [0] + [RIM + (FOOT - RIM) * i / steps for i in range(steps + 1)])
    area(ring[0], mix(fill, '#ffffff', .45))
    for i in range(1, steps + 1):                                # the wall, darker towards the floor
        area(ring[i], mix(mix(fill, '#ffffff', .18), mix(fill, ink, .22), i / steps))
    area(ring[-1], mix(fill, ink, .1))
    mask = Image.new('L', im.size); ImageDraw.Draw(mask).polygon(at(ring[-1]), fill=255)
    tiles = im.copy(); t = ImageDraw.Draw(tiles)
    for n in range(-2, 2 * (max(o['width'], o['height']) + 2)):
        for ps in ([(n / 2, -2), (n / 2, 9)], [(-2, n / 2), (9, n / 2)]):
            t.line(at(ps), fill=mix(fill, ink, .28), width=round(.012 * k))
    im.paste(tiles, (0, 0), mask); d = ImageDraw.Draw(im)
    es = S.edges(poly)
    for i, e in enumerate(es):                                   # seams where the walls meet, not on curves
        p = es[i - 1][2]
        if p[0] * e[2][0] + p[1] * e[2][1] < .9:
            line([e[0], min(ring[-1], key=lambda q: math.dist(q, e[0]))], .012)
    for r, w in ((ring[0], .014), (ring[1], .012), (ring[-1], .014)):
        line(r + r[:1], w)
    for hx, hy, side in o['hatches']:
        dx, dy = S.DIRS[side]
        mx, my = S.hatch_mid((hx, hy, side))
        loc = lambda u, v: (mx - dx * v - dy * u, my - dy * v + dx * u)          # u along the wall, v into the room
        shape = lambda a, b, v0, v1: [loc(-a, v0), loc(a, v0), loc(b, v1), loc(-b, v1)]
        # An opening in the wall, not a plate on it: the top edge of the wall runs on above it, and it narrows towards the floor as the
        # wall leans, so that it fits between two corners even in a room one cell wide.
        wide = lambda v, a: a - v / 3                            # the slant of everything upright in the wall
        slab = lambda a, v0, v1: shape(wide(v0, a), wide(v1, a), v0, v1)
        steel, dark = mix(fill, '#eef1f6', .62), '#39435a'
        for ps, c in ((slab(.31, RIM, FOOT), steel), (slab(.265, RIM + .025, FOOT), mix(dark, ink, .6)), (slab(.25, RIM + .05, FOOT - .012), dark),
                      (shape(.2, .2, .02, RIM - .018), '#4fe3ff')):
            area(ps, c); line(ps + ps[:1], .009)
        line([loc(0, RIM + .05), loc(0, .17), loc(.035, .22), loc(.035, FOOT - .012)], .016, '#4fe3ff')
    return im.resize((im.width // SS, im.height // SS), Image.LANCZOS), -x0 * PX, -y0 * PX


def firing(o):
    C = {tuple(c) for c in o['cells']}
    return next(v for i, v in enumerate(S.DIRS) if all((x - v[0], y - v[1]) in C for x, y in o['exhaust'])
                and not any(h[2] == i for h in o['hatches']))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for key in sys.argv[1:] or ROOMS:
        im, ox, oy = draw(ROOMS[key])
        im.save(f'{OUT}/{key}.png')
        json.dump({'width': im.width, 'height': im.height, 'originX': ox, 'originY': oy}, open(f'{OUT}/{key}.json', 'w'))
