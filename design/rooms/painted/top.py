"""Plans seen from straight above: the top of every wall lies on the room's outline and all walls lean outwards, so nothing
covers a neighbour and a picture can be turned. Drawn flat, without Blender. Light is the same from all sides, for the same reason.
  python3 design/rooms/painted/top.py [id ...]     writes build/painted/top/<id>.png and .json (size and origin, 192 px per cell)"""
import json, math, os, sys
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
rooms_dir = os.path.dirname(here)
sys.path.insert(0, rooms_dir)
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
import shapes as S

OUT = f'{rooms_dir}/build/painted/top'
PX, SS = 192, 3                       # pixels per cell, and how much finer it is drawn
RIM, FOOT = .07, .30                  # from the outline: to the inner edge of the wall's top, and to the floor
CUT = .16                            # how much of a sharp corner is cut off
PAL = json.load(open(f'{rooms_dir}/../marks/palette.json'))
FILL = {k: v['fill'] for k, v in PAL.items() if isinstance(v, dict) and 'fill' in v} | {'hull': '#a9b4c6'}
ROOMS = {r['id']: r for f in ('hull', 'rooms') for r in json.load(open(f'{rooms_dir}/{f}.json'))}


def mix(a, b, t):
    A, B = ([int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(A, B))


def triangle(o):
    """A true 45 degree triangle inside the room's own cells: its slanted walls touch the inner corners of the steps."""
    w, h, own = o['width'], o['height'], {tuple(c) for c in o['cells']}
    poly = box(0, 0, w, h)
    for sx in (-1, 1):
        for sy in (-1, 1):
            if ((w - 1) * (sx > 0), (h - 1) * (sy > 0)) in own:
                continue
            steps = [sx * (x + (sx < 0)) + sy * (y + (sy < 0)) for x in range(w) for y in range(h)
                     if (x, y) not in own and (x + .5 - w / 2) * sx >= 0 and (y + .5 - h / 2) * sy >= 0]
            u = min(steps)                                          # keep sx * x + sy * y <= u
            q = (u * sx / 2, u * sy / 2)
            far, a, b = 50, (sx, sy), (-sy, sx)
            poly = poly.intersection(Polygon([(q[0] + b[0] * far, q[1] + b[1] * far), (q[0] - b[0] * far, q[1] - b[1] * far),
                                              (q[0] - b[0] * far - a[0] * far, q[1] - b[1] * far - a[1] * far), (q[0] + b[0] * far - a[0] * far, q[1] + b[1] * far - a[1] * far)]))
    # Needle-sharp corners are cut a little.
    p = list(poly.exterior.coords)[:-1]
    out = []
    for a, b, c in zip(p[-1:] + p, p, p[1:] + p[:1]):
        u, v = ((a[0] - b[0]), (a[1] - b[1])), ((c[0] - b[0]), (c[1] - b[1]))
        lu, lv = math.hypot(*u), math.hypot(*v)
        if (u[0] * v[0] + u[1] * v[1]) / lu / lv > .5:
            flat = lambda e: abs(e[0]) < 1e-6 or abs(e[1]) < 1e-6
            d = [(CUT if flat(e) else CUT * math.sqrt(2)) / n for e, n in ((u, lu), (v, lv))]
            out += [(b[0] + e[0] * k, b[1] + e[1] * k) for e, k in zip((u, v), d)]
        else:
            out.append(b)
    poly = Polygon(out)
    assert poly.area > len(o['cells']) / 2 and poly.difference(S.cells_of(o)).area < 1e-6
    return poly if poly.exterior.is_ccw else Polygon(out[::-1])


def outline(o, key):
    return triangle(o) if S.form(o) == 'triangle' else S.outline(o, key)


def tubes(o, poly):
    """Doors that the wall does not reach: a docking tube leads from there to the floor."""
    return [h for h in o['hatches'] if poly.exterior.distance(Point(S.hatch_mid(h))) > .05]


def rings(poly, depths):
    """The outline moved inwards by each depth."""
    return [list((poly.buffer(-d, join_style=2, mitre_limit=20) if d else poly).exterior.coords)[:-1] for d in depths]


def draw(room):
    o = room['orientations'][0]
    fill, ink = FILL[room['type']], '#1a2130'
    poly = outline(o, room['id'])
    far = tubes(o, poly)
    xs, ys = [p[0] for p in poly.exterior.coords] + [S.hatch_mid(h)[0] for h in far], [p[1] for p in poly.exterior.coords] + [S.hatch_mid(h)[1] for h in far]
    ex = [(x + a, y + b) for x, y in o['exhaust'] for a in (0, 1) for b in (0, 1)] and firing(o)
    if far:                                                      # the tubes are wider than the triangle
        xs, ys = xs + [0, o['width']], ys + [0, o['height']]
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
    place = lambda h: (lambda m, v: lambda a, b: (m[0] - v[0] * b - v[1] * a, m[1] - v[1] * b + v[0] * a))(S.hatch_mid(h), S.DIRS[h[2]])
    for h in far:                                                # docking tubes, under the room's own walls
        loc = place(h)
        tube = [loc(-.36, 0), loc(.36, 0), loc(.36, 1), loc(-.36, 1)]
        area(tube, '#d3dae6'); line(tube + tube[:1], .014)
        for a, b in ((-.29, -.16), (.29, .16)):
            area([loc(a, 0), loc(b, 0), loc(b, 1), loc(a, 1)], '#a9b4c6'); line([loc(a, 0), loc(a, 1)], .01)
            for v in (.42, .54, .66, .78, .9):
                line([loc(a, v), loc(b, v)], .012, '#7f8aa0')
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
    if far:                                                      # the tube's way in, through the wall up to the floor
        ground = Polygon(ring[-1])
        way = Image.new('RGBA', im.size); hole = Image.new('L', im.size); wd, hd = ImageDraw.Draw(way), ImageDraw.Draw(hole)
        for h in far:
            loc = place(h)
            end = next((v / 20 for v in range(6, 31) if ground.contains(Point(loc(0, v / 20)))), None)
            strips = [[loc(-.2, .1), loc(.2, .1), loc(.2, end + .22), loc(-.2, end + .22)]] if end else []
            if not end:                                          # the door is over a sharp corner: an airlock with a way out to the side
                side = 1 if ground.distance(Point(loc(1, .6))) < ground.distance(Point(loc(-1, .6))) else -1
                lock = [loc(-.36, 0), loc(.36, 0), loc(.36, .99), loc(-.36, .99)]
                area(lock, '#d3dae6'); line(lock + lock[:1], .014)
                inner = [loc(-.29, .07), loc(.29, .07), loc(.29, .92), loc(-.29, .92)]
                area(inner, '#a9b4c6'); line(inner + inner[:1], .01)
                strips = [[loc(-.18, .1), loc(.18, .1), loc(.18, .72), loc(-.18, .72)],
                          [loc(-.18 * side, .36), loc(.62 * side, .36), loc(.62 * side, .72), loc(-.18 * side, .72)]]
            for q in strips:
                wd.polygon(at(q), fill=mix(fill, ink, .1)); hd.polygon(at(q), fill=255)
            shape = unary_union([Polygon(q) for q in strips])
            edge = list(shape.exterior.coords)
            wd.line(at(edge), fill=ink, width=round(.016 * k), joint='curve')
        hd.polygon(at(ring[-1]), fill=0)
        im.paste(way, (0, 0), hole); d = ImageDraw.Draw(im)
    for hx, hy, side in o['hatches']:
        dx, dy = S.DIRS[side]
        mx, my = S.hatch_mid((hx, hy, side))
        loc = lambda u, v: (mx - dx * v - dy * u, my - dy * v + dx * u)          # u along the wall, v into the room
        shape = lambda a, b, v0, v1: [loc(-a, v0), loc(a, v0), loc(b, v1), loc(-b, v1)]
        for ps, c in ((shape(.33, .31, 0, FOOT + .015), '#e6e9ef'), (shape(.25, .235, .035, FOOT + .015), '#39435a'),
                      (shape(.24, .24, .0, .035), '#4fe3ff'), (shape(.23, .23, FOOT + .03, FOOT + .06), '#4fe3ff')):
            area(ps, c); line(ps + ps[:1], .01)
        line([loc(0, .05), loc(0, .13), loc(.06, .2), loc(.06, FOOT)], .022, '#4fe3ff')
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
