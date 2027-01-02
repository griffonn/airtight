"""Turns the paintings in raw/ into room pictures: laid exactly over the guide, cut to its outline, with the crisp marks back on top.
Writes sprites/<id>.webp (the board's size, as design/rooms/sprites) and sprites/<id>@2x.webp, and the sheets (before and after).
  python3 design/rooms/painted/finish.py [id id-1 ...]"""
import json, math, os, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from paint import BACK, frame, here, out

cv2.setNumThreads(1)
read = lambda f: np.asarray(Image.open(f).convert('RGBA')).astype('float32') / 255


def edges(rgb):
    g = cv2.GaussianBlur(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), (0, 0), 2)
    return cv2.GaussianBlur(np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)), (0, 0), 2)


def finish(name):
    """name: a room's id for its first orientation, id-1 to id-3 for the turned ones."""
    board = name if name[-2:] in ('-1', '-2', '-3') else f'{name}-0'
    marked, plain = read(f'{out}/sprites/{name}-marked.webp'), read(f'{out}/sprites/{name}-plain.webp')
    h, w = marked.shape[:2]
    _, (W, H) = frame(w + 40, h + 40)
    x, y = (W - w) // 2, (H - h) // 2
    back = np.array([int(BACK[i:i + 2], 16) for i in (1, 3, 5)], 'float32') / 255
    guide = np.tile(back, (H, W, 1))
    a = marked[..., 3:]
    guide[y:y + h, x:x + w] = marked[..., :3] * a + back * (1 - a)
    raw = np.asarray(Image.open(f'{here}/raw/{name}.webp').convert('RGB').resize((W, H), Image.LANCZOS)).astype('float32') / 255
    # The painting may be a few pixels off: shift and stretch it until its edges lie on those of the guide.
    score, M = cv2.findTransformECC(edges(guide), edges(raw), np.eye(2, 3, dtype='float32'), cv2.MOTION_AFFINE, (3, 200, 1e-6), None, 5)
    moved = max(np.abs(M @ [u, v, 1] - [u, v]).max() for u in (x, x + w) for v in (y, y + h))
    art = cv2.warpAffine(raw, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # Where the painted edge falls short of the outline, continue the nearest paint.
    fill = (np.clip(art, 0, 1) * 255).astype('uint8').copy()
    mask = np.zeros((H + 2, W + 2), 'uint8')
    inside = np.zeros((H, W), 'uint8'); inside[y:y + h, x:x + w] = a[..., 0] > .5
    core = cv2.erode(inside, np.ones((21, 21), 'uint8'))
    soft = cv2.GaussianBlur(fill, (0, 0), 1.5); soft[core > 0] = (255, 0, 255)
    for seed in [(2, 2), (W - 3, 2), (2, H - 3), (W - 3, H - 3)]:
        cv2.floodFill(soft, mask, seed, 0, (3,) * 3, (3,) * 3, cv2.FLOODFILL_MASK_ONLY | 4 | 255 << 8)
    outside = cv2.dilate(mask[1:-1, 1:-1], np.ones((5, 5), 'uint8')) > 0
    outside &= core == 0
    short = (outside & (inside > 0)).sum() / inside.sum()
    # Deeper notches (slanted wall ends) also lose the ink line around them, which would smear.
    deep = (outside & (cv2.erode(inside, np.ones((7, 7), 'uint8')) > 0)).astype('uint8')
    outside |= cv2.dilate(deep, np.ones((17, 17), 'uint8')) > 0
    _, near = cv2.distanceTransformWithLabels(outside.astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lookup = np.zeros((near.max() + 1, 3), 'float32')
    lookup[near[~outside]] = art[~outside]
    art = np.where(outside[..., None], lookup[near], art)[y:y + h, x:x + w]
    # The marks: what differs between the two guides, so doors still stand before them.
    diff = np.abs(marked[..., :3] - plain[..., :3]).max(-1)
    m = cv2.morphologyEx((diff > .06).astype('uint8'), cv2.MORPH_OPEN, np.ones((5, 5), 'uint8'))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), 'uint8'))
    m = cv2.GaussianBlur(m.astype('float32'), (0, 0), 1)[..., None]
    art = np.clip(art * (1 - m) + marked[..., :3] * m, 0, 1)
    full = Image.fromarray((np.dstack([art, a]) * 255 + .5).astype('uint8'), 'RGBA')
    full.save(f'{here}/sprites/{name}@2x.webp', quality=90, method=6)
    # The board's picture keeps the very outline of the rendered one.
    old = Image.open(f'{os.path.dirname(here)}/sprites/{board}.webp').convert('RGBA')
    info = json.load(open(f'{out}/info.json'))[name]
    meta = json.load(open(f'{os.path.dirname(here)}/sprites.json'))['pictures'][board]
    dx, dy = info['originX'] - 2 * meta['originX'], info['originY'] - 2 * meta['originY']
    grid = np.zeros((old.height * 2, old.width * 2, 3), 'float32')
    u, v = np.clip(np.arange(grid.shape[1]) + dx, 0, w - 1), np.clip(np.arange(grid.shape[0]) + dy, 0, h - 1)
    small = cv2.resize(art[v][:, u], old.size, interpolation=cv2.INTER_AREA)
    rgba = np.dstack([(small * 255 + .5).astype('uint8'), np.asarray(old)[..., 3]])
    Image.fromarray(rgba, 'RGBA').save(f'{here}/sprites/{board}.webp', quality=90, method=6)
    return f'{name}: match {score:.2f}, moved {moved:.1f} px, edge continued on {short:.1%}'


if __name__ == '__main__':
    os.makedirs(f'{here}/sprites', exist_ok=True)
    jobs = json.load(open(f'{here}/rooms.json'))
    with Pool(4) as pool:
        print(*pool.imap(finish, sys.argv[1:] or jobs), sep='\n')
    font = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', s)
    names = {r['id']: r['name'] for r in json.load(open(f'{os.path.dirname(here)}/rooms.json'))}
    # One sheet for the rooms with a written brief, one for those painted from their name.
    for file, ids in (('sheet', [i for i in jobs if jobs[i]]), ('sheet-by-name', [i for i in jobs if not jobs[i]])):
        sheet = Image.new('RGB', (2 * 1640, math.ceil(len(ids) / 2) * 800), BACK)
        d = ImageDraw.Draw(sheet)
        for i, name in enumerate(ids):
            for j, f in enumerate((f'{os.path.dirname(here)}/sprites/{name}-0.webp', f'{here}/sprites/{name}@2x.webp')):
                im = Image.open(f).convert('RGBA')
                k = min(780 / im.width, 690 / im.height)
                im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
                cx, cy = i % 2 * 1640 + 410 + j * 810, i // 2 * 800 + 370
                sheet.paste(im, (cx - im.width // 2, cy - im.height // 2), im)
            d.text((i % 2 * 1640 + 815, i // 2 * 800 + 755), names[name], font=font(32), fill='#e8ecf6', anchor='mm')
        sheet.save(f'{here}/{file}.jpg', quality=88)
