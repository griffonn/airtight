"""A little test station from the paintings seen from above, with turned rooms and upright marks. Writes top-station-<n>.jpg and top-rooms.jpg."""
import json, os, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import box
from paint import BACK, frame, here, out
from shapely.ops import unary_union
from shapely.prepared import prep
from top import FOOT, PX, RIM, ROOMS, S, draw

back = np.array([int(BACK[i:i + 2], 16) for i in (1, 3, 5)], 'uint8')
BADGE = 328 / 400, 184 / 400         # cells
SIGNS = f'{os.path.dirname(here)}/build/signs'


def edges(rgb):
    g = cv2.GaussianBlur(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype('float32') / 255, (0, 0), 2)
    return cv2.GaussianBlur(np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)), (0, 0), 2)


def cut(key):
    """The painting laid over its plan and cut to it, with the origin in it."""
    plan, ox, oy = draw(ROOMS[key])
    _, (W, H) = frame(plan.width + 40, plan.height + 40)
    x, y = (W - plan.width) // 2, (H - plan.height) // 2
    flat = Image.new('RGB', (W, H), BACK); flat.paste(plan, (x, y), plan)
    raw = np.asarray(Image.open(f'{here}/top/{key}.webp').convert('RGB').resize((W, H), Image.LANCZOS))
    score, M = cv2.findTransformECC(edges(np.asarray(flat)), edges(raw), np.eye(2, 3, dtype='float32'), cv2.MOTION_AFFINE, (3, 200, 1e-6), None, 5)
    moved = max(np.abs(M @ [u, v, 1] - [u, v]).max() for u in (x, x + plan.width) for v in (y, y + plan.height))
    art = cv2.warpAffine(raw, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    art = art[y:y + plan.height, x:x + plan.width]
    alpha = np.asarray(plan)[..., 3]
    # A dark rim where the paint ends a little early: continue the nearest paint.
    gone = (np.abs(cv2.GaussianBlur(art, (0, 0), 1).astype(int) - back).max(-1) < 40) & (cv2.erode(alpha, np.ones((17, 17))) < 128) | (alpha < 128)
    gone = cv2.dilate(gone.astype('uint8'), np.ones((3, 3)))
    _, near = cv2.distanceTransformWithLabels(gone, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros((near.max() + 1, 3), 'uint8'); table[near[gone == 0]] = art[gone == 0]
    art = np.where(gone[..., None] > 0, table[near], art)
    # The top edge of the walls comes from the plan, tinted by the painting: the same in every room, so that walls join well.
    poly = S.outline(ROOMS[key]['orientations'][0], key)
    ring = Image.new('L', (plan.width * 2, plan.height * 2)); d = ImageDraw.Draw(ring)
    at = lambda p: [(2 * (a * PX + ox), 2 * (b * PX + oy)) for a, b in p.exterior.coords]
    d.polygon(at(poly), fill=255); d.polygon(at(poly.buffer(-RIM - .012, join_style=2)), fill=0)
    for h in ROOMS[key]['orientations'][0]['hatches']:
        (mx, my), v = S.hatch_mid(h), S.DIRS[h[2]]
        a, b = (.36, .2) if v[0] == 0 else (.2, .36)
        d.rectangle([2 * ((mx - a) * PX + ox), 2 * ((my - b) * PX + oy), 2 * ((mx + a) * PX + ox), 2 * ((my + b) * PX + oy)], fill=0)
    # Nozzles painted without their flame (two small engines): take them from the plan.
    hull = Image.new('L', plan.size); ImageDraw.Draw(hull).polygon([(a * PX + ox, b * PX + oy) for a, b in poly.exterior.coords], fill=255)
    jets = (cv2.dilate(np.asarray(hull), np.ones((5, 5))) == 0) & (alpha > 127)
    lit = lambda im: ((im[..., 0].astype(int) - im[..., 2] > 90) & jets).sum()
    if lit(art) < .3 * lit(np.asarray(plan)):
        art = np.where(jets[..., None], np.asarray(plan)[..., :3], art)
        print(f'{key}: nozzles from the plan')
    ring = np.asarray(ring.resize(plan.size, Image.LANCZOS)).astype('float32')[..., None] / 255
    grain = cv2.cvtColor(art, cv2.COLOR_RGB2GRAY).astype('float32')
    grain = np.clip(grain - cv2.GaussianBlur(grain, (0, 0), 6), -14, 14)[..., None] * .7
    art = np.clip(art * (1 - ring) + (np.asarray(plan)[..., :3] + grain) * ring, 0, 255).astype('uint8')
    print(f'{key}: match {score:.2f}, moved {moved:.1f} px')
    return Image.fromarray(np.dstack([art, alpha])), ox, oy


def free(room, o, door=FOOT + .03):
    """Where marks may lie: inside the top edge of the walls and not on a door (this deep)."""
    poly = S.outline(o, room['id'])
    doors = []
    for h in o['hatches']:
        (x, y), (dx, dy) = S.hatch_mid(h), S.DIRS[h[2]]
        a, b = (x - dx * door - dy * .33, y - dy * door - dx * .33), (x + dy * .33, y + dx * .33)
        doors.append(box(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])))
    # In tiny triangles the marks may reach over the wall into the empty part of the room's own cells.
    inside = poly.buffer(-RIM, join_style=2) if door > .1 else S.cells_of(o).buffer(-RIM, join_style=2)
    return poly, inside.difference(unary_union(doors))


def fit(area, size, cost):
    """The cheapest place for a mark of this size on a fine grid, or None."""
    if area.is_empty:
        return None
    w, h = size
    x0, y0, x1, y1 = area.bounds
    ready = prep(area)
    grid = ((x0 + w / 2 + i / 32, y0 + h / 2 + j / 32) for i in range(int((x1 - x0 - w) * 32) + 1) for j in range(int((y1 - y0 - h) * 32) + 1))
    for c, x, y in sorted((cost(*p), *p) for p in grid):
        if ready.contains(box(x - w / 2, y - h / 2, x + w / 2, y + h / 2)):
            return x, y


def marks(room, o, door=FOOT + .03):
    """[(sign, x, y, width, height)]: one badge with points and type as near to the top left as doors allow, and the bonus or penalty
    as near to the middle as it can. Always upright, whatever the turn."""
    if room['type'] == 'hull':
        return []
    poly, area = free(room, o, door)
    x0, y0, _, _ = poly.bounds
    w, h = BADGE
    at = fit(area, BADGE, lambda x, y: (x - x0) + 1.2 * (y - y0))
    if not at:
        return marks(room, o, door - .08)
    res = [(f"badge-{room['type']}-{room['points']}", *at, w, h)]
    if room['icons']:
        ic = room['icons']
        key, n = f"{ic['by']}{ic['points']}-{'-'.join(ic['types'])}", len(ic['types'])
        rest = area.difference(box(at[0] - w / 2, at[1] - h / 2, at[0] + w / 2, at[1] + h / 2).buffer(.04, join_style=2))
        c = (poly.bounds[0] + poly.bounds[2]) / 2, (poly.bounds[1] + poly.bounds[3]) / 2
        kinds = [('wide', (232 + n * 176) / 400, .56)] + ([('tight', (338 if n == 2 else 444) / 400, .56), ('stack', .84, .82)] if n > 1 else [])
        for f in (1, .9, .8, .7, .6):
            spots = [(np.hypot(p[0] - c[0], p[1] - c[1]) + .25 * (kind == 'stack'), kind, p, pw * f, ph * f) for kind, pw, ph in kinds
                     if (p := fit(rest, (pw * f, ph * f), lambda x, y: np.hypot(x - c[0], y - c[1])))]
            if spots:
                _, kind, p, pw, ph = min(spots)
                res.append((f'{key}-{kind}', *p, pw, ph))
                break
        else:                                                    # a tiny room between two doors: cover a bit of them
            return marks(room, o, door - .08)
    return res


def turned(key, t, signs=True):
    im, ox, oy = cut(key)
    room = ROOMS[key]
    w, h = (room['orientations'][0][k] * PX for k in ('width', 'height'))
    l, u, r, b = ox, oy, im.width - ox - w, im.height - oy - h
    im = im.rotate(-90 * t, expand=True)
    l, u = [(l, u), (b, l), (r, b), (u, r)][t]
    o = next(o for o in room['orientations'] if o['t'] == t)
    for sign, x, y, width, height in marks(room, o) if signs else []:
        s = Image.open(f'{SIGNS}/{sign}.png').convert('RGBA')
        s = s.resize((round(width * PX), round(height * PX)), Image.LANCZOS)
        im.alpha_composite(s, (round(l + x * PX - s.width / 2), round(u + y * PX - s.height / 2)))
    return im, l, u


def station(n):
    """Station n of build/stations.json (played by bots) with the painted rooms: top-station-<n>.jpg."""
    rooms = json.load(open(f'{os.path.dirname(here)}/build/stations.json'))[n]
    xs = [r['x'] + c[0] for r in rooms for c in r['cells'] + r['exhaust']]
    ys = [r['y'] + c[1] for r in rooms for c in r['cells'] + r['exhaust']]
    x0, y0 = min(xs) - .4, min(ys) - .4
    board = Image.new('RGBA', (round((max(xs) + 1.4 - x0) * PX), round((max(ys) + 1.4 - y0) * PX)), BACK)
    for r in rooms:
        im, l, u = turned(r['id'], r['t'])
        board.alpha_composite(im, (round((r['x'] - x0) * PX - l), round((r['y'] - y0) * PX - u)))
    board = board.convert('RGB'); board.thumbnail((2400, 2400), Image.LANCZOS)
    board.save(f'{here}/top-station-{n}.jpg', quality=88)


def small(key):
    im, _, _ = turned(key, 0)
    im.thumbnail((440, 400), Image.LANCZOS)
    return im


def sheet():
    """Every painted room with its marks: top-rooms.jpg."""
    keys = [k for k in ROOMS if os.path.exists(f'{here}/top/{k}.webp')]
    with Pool(2) as pool:
        ims = pool.map(small, keys, 1)
    page = Image.new('RGB', (9 * 460, -(-len(keys) // 9) * 450), BACK); d = ImageDraw.Draw(page)
    font = ImageFont.load_default(size=22)
    for n, (k, im) in enumerate(zip(keys, ims)):
        x, y = n % 9 * 460, n // 9 * 450
        page.paste(im, (x + (460 - im.width) // 2, y + 36 + (400 - im.height) // 2), im)
        d.text((x + 230, y + 18), ROOMS[k].get('name', k), fill='#c8d0e0', font=font, anchor='mm')
    page.save(f'{here}/top-rooms.jpg', quality=86)


if __name__ == '__main__':           # python3 design/rooms/painted/station.py [sheet] [number ...]; stations without triangles: 3 7 8 9 10 11 12 19
    if 'sheet' in sys.argv:
        sheet()
    with Pool(2) as pool:
        pool.map(station, [int(a) for a in sys.argv[1:] if a.isdigit()])
