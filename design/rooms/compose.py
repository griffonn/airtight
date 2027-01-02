"""Puts room pictures together into stations the way the board should (nearest pixel in front, by the depth pictures), and
checks every seam for gaps and every meeting pair of doors. python3 design/rooms/compose.py [--draw 0,1] [--out dir]"""
import argparse, json, math, os
import numpy as np
from PIL import Image
import shapes as S

here = os.path.dirname(os.path.abspath(__file__))
SPRITES = f'{here}/sprites'
DIRS = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def load(key, cache={}):
    if key not in cache:
        im = np.asarray(Image.open(f'{SPRITES}/{key}.webp').convert('RGBA')).astype('float32') / 255
        cache[key] = im, np.asarray(Image.open(f'{SPRITES}/depth/{key}.png')).astype('float32')
    return cache[key]


def choose(station, meta):
    """Gives each piece its picture: the relaxed one where the cells it needs are free, else the one that fits exactly."""
    own = {(p['x'] + x, p['y'] + y): i for i, p in enumerate(station) for x, y in p['cells']}
    busy = {c: {i} for c, i in own.items()}          # cells that someone uses, and who
    for i, p in enumerate(station):
        for x, y in p['exhaust']:
            busy.setdefault((p['x'] + x, p['y'] + y), set()).add(i)
        for x, y, s in p['hatches']:
            busy.setdefault((p['x'] + x + DIRS[s][0], p['y'] + y + DIRS[s][1]), set()).add(i)
    for i, p in enumerate(station):
        p['key'] = f"{p['id']}-{p['t']}"
        needs = [(p['x'] + x, p['y'] + y) for x, y in meta['pictures'][p['key']].get('needs', [])]
        if any(busy.get(c, set()) - {i} for c in needs):
            p['key'] += '-fit'
        else:
            for c in needs:
                busy.setdefault(c, set()).add(i)


def compose(station, meta):
    u = meta['cell']
    px = lambda x, y, z=0: (x * u, (y - S.K * z) * u)
    choose(station, meta)
    parts = []
    for p in station:
        m = meta['pictures'][p['key']]
        ox, oy = px(p['x'], p['y'])
        parts.append((p, m, round(ox - m['originX']), round(oy - m['originY'])))
    x0, y0 = min(q[2] for q in parts) - 20, min(q[3] for q in parts) - 20
    W = max(q[2] + q[1]['width'] for q in parts) - x0 + 20
    H = max(q[3] + q[1]['height'] for q in parts) - y0 + 20
    layers = []
    for p, m, x, y in parts:
        im, d = load(p['key'])
        layers.append((im, np.where(im[..., 3] > 0, d + p['y'] * 30, -1e9), x - x0, y - y0))
    # Blend from far to near, pixel by pixel.
    out = np.zeros((H, W, 4), 'float32')
    stack = np.full((4, H, W), -1e9, 'float32')
    colour = np.zeros((4, H, W, 4), 'float32')
    for im, d, x, y in layers:
        h, w = d.shape
        s, c = stack[:, y:y + h, x:x + w], colour[:, y:y + h, x:x + w]
        cd, cc = d.copy(), im.copy()
        for i in range(4):
            swap = cd > s[i]
            s[i][swap], cd[swap] = cd[swap], s[i][swap].copy()
            c[i][swap], cc[swap] = cc[swap], c[i][swap].copy()
    for i in (3, 2, 1, 0):
        a = colour[i][..., 3:]
        out[..., :3] = out[..., :3] * (1 - a) + colour[i][..., :3] * a
        out[..., 3:] = out[..., 3:] * (1 - a) + a
    return out, lambda x, y, z=0: (px(x, y, z)[0] - x0, px(x, y, z)[1] - y0)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--draw', default=''); ap.add_argument('--out', default=f'{here}/build'); ap.add_argument('--part', default='0/1')
    ap.add_argument('--sprites', default=f'{here}/sprites'); ap.add_argument('--meta', default=f'{here}/sprites.json'); ap.add_argument('--only')
    arg = ap.parse_args()
    meta = json.load(open(arg.meta))
    stations = json.load(open(f'{here}/build/stations.json'))
    SPRITES = arg.sprites
    part, parts = map(int, arg.part.split('/'))
    seams = gaps = met = 0
    worst = 1
    for i, st in enumerate(stations):
        if i % parts != part or arg.only and str(i) not in arg.only.split(','):
            continue
        im, at = compose(st, meta)
        own = {}
        for j, p in enumerate(st):
            for x, y in p['cells']:
                key = (p['x'] + x, p['y'] + y)
                assert key not in own, ('two rooms in one cell', i, key)
                own[key] = j
        doors = {(p['x'] + x, p['y'] + y, s) for p in st for x, y, s in p['hatches']}
        for (x, y), j in own.items():
            for s in (1, 2):
                dx, dy = DIRS[s]
                if own.get((x + dx, y + dy), j) == j:
                    continue
                seams += 1
                for t in np.linspace(.06, .94, 12):
                    for off in (-.03, -.01, 0, .01, .03):
                        ex, ey = (x + 1 + off, y + t) if s == 1 else (x + t, y + 1 + off)
                        X, Y = at(ex, ey)
                        a = im[int(Y), int(X), 3]
                        worst = min(worst, a)
                        if a < .97:
                            gaps += 1
                met += (x, y, s) in doors and (x + dx, y + dy, (s + 2) % 4) in doors
        if str(i) in arg.draw.split(','):
            bg = np.array([16, 24, 42]) / 255
            rgb = im[..., :3] + bg * (1 - im[..., 3:])
            Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('uint8')).save(f'{arg.out}/station-{i}.jpg', quality=90)
    print(f'{seams} shared cell edges, {met} pairs of doors met; see-through spots on seams: {gaps} (least cover {worst:.2f})')
