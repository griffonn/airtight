"""Puts the painted rooms together into one station, to see them on the board beside the rendered corridors: station.jpg.
  python3 design/rooms/painted/station.py"""
import json, os, random, sys, time
here = os.path.dirname(os.path.abspath(__file__))
top = os.path.dirname(here)
sys.path.insert(0, top)
import numpy as np
from PIL import Image
import compose as C

STEP = C.DIRS
meta = json.load(open(f'{top}/sprites.json'))
painted = [i for i, text in json.load(open(f'{here}/rooms.json')).items() if text]      # the first ten
rooms = [r for r in json.load(open(f'{top}/rooms.json')) if r['id'] in painted]
hull = json.load(open(f'{top}/hull.json'))
hub, tubes = next(r for r in hull if r['id'] == 'hub'), [r for r in hull if r['id'] != 'hub']


def put(st, r, o, x, y):
    p = {'id': r['id'], 't': o['t'], 'x': x, 'y': y, **{k: o[k] for k in ('cells', 'hatches', 'exhaust')}}
    p['own'] = {(x + a, y + b) for a, b in o['cells']}
    p['clear'] = {(x + a, y + b) for a, b in o['exhaust']} | {(x + a, y + b) for a, b in meta['pictures'][f"{r['id']}-{o['t']}"].get('needs', [])}
    p['doors'] = {(x + a, y + b, s) for a, b, s in o['hatches']}
    links = 0
    for q in st:
        if p['own'] & (q['own'] | q['clear']) or p['clear'] & (q['own'] | q['clear']):
            return None
        for one, two in ((p, q), (q, p)):
            for a, b, s in one['doors']:
                c = (a + STEP[s][0], b + STEP[s][1])
                if c in two['own']:
                    if (*c, (s + 2) % 4) not in two['doors']:
                        return None                       # a blocked hatch
                    links += one is p
                elif c in two['clear']:
                    return None
    return p, links


def grow(rng):
    st = [put([], hub, hub['orientations'][0], 0, 0)[0]]
    left, spare = rooms[:], 7
    while True:
        best = []
        doors = [(a + STEP[s][0], b + STEP[s][1], (s + 2) % 4) for q in st for a, b, s in q['doors']]
        for r in left + (tubes if spare else []):
            for o in r['orientations'][:None if r in tubes else 1]:
                for a, b, s in o['hatches']:
                    for c, d, e in doors:
                        if s == e and (got := put(st, r, o, c - a, d - b)):
                            best.append((got[1] + (2 if r not in tubes else 0) + rng.random() * 2, r, got[0]))
        if not best:
            break
        _, r, p = max(best, key=lambda b: b[0])
        st.append(p)
        if r in left: left.remove(r)
        else: spare -= 1
        if not left: break
    xs, ys = zip(*(c for q in st for c in q['own']))
    return len(left), (max(xs) - min(xs)) * (max(ys) - min(ys)), st


rng, end, best = random.Random(4), time.time() + 25, None
while time.time() < end:
    got = grow(rng)
    if best is None or got[:2] < best[:2]:
        best = got
print(10 - best[0], 'of 10 rooms,', len(best[2]), 'pieces')
load = C.load
def painting(key, cache={}):
    if key not in cache:
        im, d = load(key)
        f = f'{here}/sprites/{key}.webp'
        cache[key] = (np.asarray(Image.open(f).convert('RGBA')).astype('float32') / 255 if os.path.exists(f) else im), d
    return cache[key]
for name, how in (('station', painting), ('station-before', load)):
    C.load = how
    im, _ = C.compose([dict(p) for p in best[2]], meta)
    rgb = im[..., :3] + np.array([16, 24, 42]) / 255 * (1 - im[..., 3:])
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('uint8')).save(f'{here}/{name}.jpg' if how is painting else f'{top}/build/{name}.jpg', quality=90)
