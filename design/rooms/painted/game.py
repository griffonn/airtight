"""Makes the pictures the game loads from the paintings in top/, in all orientations and with upright marks: ../sprites/*.webp and ../sprites.json.
A painted room has no depth picture: it is flat, seen from above. Rooms without a painting keep their rendered pictures.
  node design/rooms/signs.cjs && python3 design/rooms/painted/game.py [id ...]"""
import json, os, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image, ImageDraw
from paint import here
from station import SIGNS, cut, marks
from top import FOOT, PX, ROOMS, S, draw

cv2.setNumThreads(1)
rooms_dir = os.path.dirname(here)
SPRITES, INDEX = f'{rooms_dir}/sprites', f'{rooms_dir}/sprites.json'
U = 96
OLD = {'cracked-cupola'}              # a trial painting in a shape that goes away
META = json.load(open(INDEX))['pictures']


def inside(poly, size, ox, oy):
    """How far each pixel is inside the outline, in cells."""
    m = Image.new('L', size)
    ImageDraw.Draw(m).polygon([(x * PX + ox, y * PX + oy) for x, y in poly.exterior.coords], fill=255)
    return cv2.distanceTransform(np.pad(np.asarray(m), 1), cv2.DIST_L2, 5)[1:-1, 1:-1] / PX


def squared(key, im, ox, oy):
    """The painting with walls that follow the cells exactly: new walls and corners come from the plan, in the painting's colours."""
    o = ROOMS[key]['orientations'][0]
    plan, fx, fy = draw(ROOMS[key], fit=True)
    w, h = plan.size
    art = Image.new('RGBA', (w, h)); art.paste(im, (round(fx - ox), round(fy - oy)))
    art, plan = np.asarray(art).astype('float32'), np.asarray(plan).astype('float32')
    old, new = (inside(S.outline(o, key, f), (w, h), fx, fy) for f in (False, True))
    same = np.abs(old - new) < .02                                # the same wall in both
    floor = (old > FOOT - .01) & (new > FOOT + .01)
    jets = (old == 0) & (new == 0) & (art[..., 3] > 0) & (plan[..., 3] > 0)
    keep = ((same & (new > 0)) | floor | jets).astype('uint8')
    keep = cv2.morphologyEx(keep, cv2.MORPH_OPEN, np.ones((5, 5)))
    tone = plan[..., :3].copy()
    walls = (new <= FOOT) & (new > .08)
    for part in (new > FOOT, walls):
        near = np.abs(art[..., :3] - plan[..., :3]).max(-1) < 60          # bare wall or floor, not furniture
        use = part & (keep > 0) & (art[..., 3] > 250) & near
        if use.sum() > 200:
            gain = np.median(art[use][:, :3], 0) / np.maximum(np.median(plan[use][:, :3], 0), 1)
            tone[part] *= gain if part is not walls else gain.mean()      # bare walls keep their full colour
    rng = np.random.default_rng(1)
    wash = sum(cv2.GaussianBlur(rng.normal(size=(h, w)).astype('float32'), (0, 0), s) * s * k for s, k in ((14, .10), (4, .05), (1, .03)))
    tone = np.clip(tone * (1 + wash[..., None] * .6), 0, 255)
    soft = cv2.GaussianBlur(keep.astype('float32'), (0, 0), 1.2)[..., None]
    rgb = art[..., :3] * soft + tone * (1 - soft)
    rgb = np.where(art[..., 3:] < 128, tone, rgb)
    return Image.fromarray(np.dstack([rgb, plan[..., 3]]).astype('uint8')), fx, fy


def turn(im, ox, oy, o, t):
    """A quarter turn clockwise t times, 4 is mirrored; the size is of the first orientation."""
    l, u = ox, oy
    r, b = im.width - ox - o['width'] * PX, im.height - oy - o['height'] * PX
    if t == 4:
        return im.transpose(Image.FLIP_LEFT_RIGHT), r, u
    return im.rotate(-90 * t, expand=True), *[(l, u), (b, l), (r, b), (u, r)][t]


def save(name, im, ox, oy):
    """Half the size, with the origin on a whole pixel."""
    ox, oy = round(ox), round(oy)
    l, t = ox % 2, oy % 2
    pad = Image.new('RGBA', (im.width + l + (im.width + l) % 2, im.height + t + (im.height + t) % 2)); pad.paste(im, (l, t))
    a = np.asarray(pad).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    a = cv2.resize(a, (pad.width // 2, pad.height // 2), interpolation=cv2.INTER_AREA)
    a[..., :3] /= np.maximum(a[..., 3:] / 255, 1e-3)
    Image.fromarray(np.clip(a + .5, 0, 255).astype('uint8'), 'RGBA').save(f'{SPRITES}/{name}.webp', quality=86, method=6, alpha_quality=95)
    return {'width': pad.width // 2, 'height': pad.height // 2, 'originX': (ox + l) // 2, 'originY': (oy + t) // 2}


def make(key):
    room, entries = ROOMS[key], {}
    first = room['orientations'][0]
    im, ox, oy = cut(key)
    kinds = [('', im, ox, oy)] + ([('-fit', *squared(key, im, ox, oy))] if 'needs' in META[f'{key}-0'] else [])
    for o in room['orientations']:
        for kind, im, ox, oy in kinds:
            signs = marks(room, o, square=bool(kind))
            pic, l, u = turn(im, ox, oy, first, o['t'])
            for sign, x, y, w, h in signs:
                s = Image.open(f'{SIGNS}/{sign}.png').convert('RGBA').resize((round(w * PX), round(h * PX)), Image.LANCZOS)
                pic.alpha_composite(s, (round(l + x * PX - s.width / 2), round(u + y * PX - s.height / 2)))
            name = f"{key}-{o['t']}{kind}"
            entries[name] = save(name, pic, l, u)
            if len(kinds) > 1 and not kind:
                entries[name]['needs'] = META[name]['needs']
            if os.path.exists(f'{SPRITES}/depth/{name}.png'):
                os.remove(f'{SPRITES}/depth/{name}.png')
    return entries


if __name__ == '__main__':
    keys = [k for k in ROOMS if k not in OLD and os.path.exists(f'{here}/top/{k}.webp') and (not sys.argv[1:] or k in sys.argv[1:])]
    with Pool(3) as pool:
        for entries in pool.imap_unordered(make, keys):
            META.update(entries)
    json.dump({'cell': U, 'pictures': dict(sorted(META.items()))}, open(INDEX, 'w'), separators=(',', ':'))
    print(len(keys), 'rooms')
