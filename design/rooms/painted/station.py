"""A little test station from the paintings seen from above, with turned rooms and upright marks. Writes top-station.jpg and top-turned.jpg."""
import json, os
import cv2
import numpy as np
from PIL import Image
from shapely.geometry import Point, box
from paint import BACK, frame, here, out
from top import FOOT, PX, ROOMS, S, draw

back = np.array([int(BACK[i:i + 2], 16) for i in (1, 3, 5)], 'uint8')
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
    print(f'{key}: match {score:.2f}, moved {moved:.1f} px')
    return Image.fromarray(np.dstack([art, alpha])), ox, oy


def marks(room, o):
    """[(sign, x, y, width)]: points top left, type top right, plate in the middle; always upright, whatever the turn."""
    if room['type'] == 'hull':
        return []
    poly = S.outline(o, room['id'])
    floor = poly.buffer(-.16, join_style=2)
    for h in o['hatches']:
        (x, y), (dx, dy) = S.hatch_mid(h), S.DIRS[h[2]]
        floor = floor.difference(box(*sorted([x - dx * .4 - dy * .35, x + dy * .35 + dx * .1])[:1], min(y - dy * .4, y + dy * .1, y - dx * .35, y + dx * .35),
                                     max(x - dx * .4, x + dx * .1, x + dy * .35, x - dy * .35), max(y - dy * .4, y + dy * .1, y - dx * .35, y + dx * .35)))
    spots = [(i / 16, j / 16) for i in range(o['width'] * 16 + 1) for j in range(o['height'] * 16 + 1) if floor.contains(Point(i / 16, j / 16).buffer(.25))]
    a = min(spots, key=lambda p: (p[1] * 1.5 + p[0], p[1]))
    b = min((p for p in spots if np.hypot(p[0] - a[0], p[1] - a[1]) > .55), key=lambda p: (p[1] * 1.5 - p[0], p[1]))
    res = [(f"points-{room['points']}", *a, .5), (f"type-{room['type']}", *b, .5)]
    if room['icons']:
        ic = room['icons']
        key = f"{ic['by']}{ic['points']}-{'-'.join(ic['types'])}"
        c = poly.centroid
        wide = (232 + len(ic['types']) * 176) / 400 * .56
        res.append((f'{key}-wide', c.x, c.y, wide * (1.25 if poly.area > 11 else 1)))
    return res


def turned(key, t, signs=True):
    im, ox, oy = cut(key)
    room = ROOMS[key]
    w, h = (room['orientations'][0][k] * PX for k in ('width', 'height'))
    l, u, r, b = ox, oy, im.width - ox - w, im.height - oy - h
    im = im.rotate(-90 * t, expand=True)
    l, u = [(l, u), (b, l), (r, b), (u, r)][t]
    o = next(o for o in room['orientations'] if o['t'] == t)
    for sign, x, y, width in marks(room, o) if signs else []:
        s = Image.open(f'{SIGNS}/{sign}.png').convert('RGBA')
        s = s.resize((round(width * PX), round(width * PX * s.height / s.width)), Image.LANCZOS)
        im.alpha_composite(s, (round(l + x * PX - s.width / 2), round(u + y * PX - s.height / 2)))
    return im, l, u


if __name__ == '__main__':
    place = [('corridor-long', 0, 0, 0), ('overbooked-barracks', 1, 0, -5), ('cracked-cupola', 1, 3, -1), ('rusty-afterburner', 1, -2, -2)]
    board = Image.new('RGBA', (9 * PX, 9 * PX), BACK)
    for key, t, x, y in place:
        im, l, u = turned(key, t)
        board.alpha_composite(im, (round((x + 3.3) * PX - l), round((y + 5.5) * PX - u)))
    board.convert('RGB').save(f'{here}/top-station.jpg', quality=90)
