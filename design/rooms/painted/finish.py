"""Turns the paintings in raw/ into the pictures of the game, in board/: laid exactly over the plan, cut to its outline, with the crisp
marks back on top, and turned as they are for the other orientations. Also draws sheets/<type>.jpg.
  python3 design/rooms/painted/finish.py [id ...]"""
import json, math, os, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from paint import BACK, frame, here, out

cv2.setNumThreads(1)
top = os.path.dirname(here)
ROOMS = {r['id']: r for f in ('hull', 'rooms') for r in json.load(open(f'{top}/{f}.json'))}
META = json.load(open(f'{top}/sprites.json'))['pictures']
U = 96
back = np.array([int(BACK[i:i + 2], 16) for i in (1, 3, 5)], 'float32') / 255
read = lambda f: np.asarray(Image.open(f).convert('RGBA')).astype('float32') / 255


def edges(rgb):
    g = cv2.GaussianBlur(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), (0, 0), 2)
    return cv2.GaussianBlur(np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)), (0, 0), 2)


def plan(key):
    """A plan: picture, depth and where things are. The origin is made even, so that half the size is exact."""
    im, info = read(f'{out}/guides/{key}.webp'), json.load(open(f'{out}/guides/{key}.json'))
    depth = np.asarray(Image.open(f'{out}/guides/depth/{key}.png')).astype('float32')
    l, t = info['originX'] % 2, info['originY'] % 2
    r, b = (im.shape[1] + l) % 2, (im.shape[0] + t) % 2
    im, depth = np.pad(im, ((t, b), (l, r), (0, 0))), np.pad(depth, ((t, b), (l, r)))
    return im, depth, info, info['originX'] + l, info['originY'] + t


def height(depth, oy, u):
    """Depth without the part that comes from the place in the picture: how far a pixel rises, 0 on the floor."""
    row = (np.arange(depth.shape[0]) + .5 - oy) / u
    return depth - 30 * (row[:, None] + 1)


def marks(info, depth, ox, oy):
    """How much of each pixel a mark covers; doors and walls stand before it."""
    m = np.zeros(depth.shape, 'float32')
    for sign, x, y, w, aspect in info['marks']:
        a = np.asarray(Image.open(f'{top}/build/signs/{sign}.png').convert('RGBA').resize((round(w * 2 * U), round(w * 2 * U / aspect)), Image.LANCZOS))[..., 3] / 255
        px, py = round(ox + (x * 2 * U) - a.shape[1] / 2), round(oy + (y * 2 * U) - a.shape[0] / 2)
        m[py:py + a.shape[0], px:px + a.shape[1]] = np.maximum(m[py:py + a.shape[0], px:px + a.shape[1]], a)
    return m * cv2.GaussianBlur((height(depth, oy, 2 * U) < 2).astype('float32'), (0, 0), .7)


def lay(key):
    """The painting over its plan, filling its whole outline."""
    guide, depth, info, ox, oy = plan(key)
    h, w = guide.shape[:2]
    gw, gh = info['width'], info['height']
    _, (W, H) = frame(gw + 40, gh + 40)
    x, y = (W - gw) // 2 - (ox - info['originX']), (H - gh) // 2 - (oy - info['originY'])
    a = guide[..., 3:]
    flat = np.tile(back, (H, W, 1))
    flat[y:y + h, x:x + w] = guide[..., :3] * a + back * (1 - a)
    raw = np.asarray(Image.open(f'{here}/raw/{key}.webp').convert('RGB').resize((W, H), Image.LANCZOS)).astype('float32') / 255
    score, M = cv2.findTransformECC(edges(flat), edges(raw), np.eye(2, 3, dtype='float32'), cv2.MOTION_AFFINE, (3, 200, 1e-6), None, 5)
    moved = max(np.abs(M @ [u, v, 1] - [u, v]).max() for u in (x, x + w) for v in (y, y + h))
    art = cv2.warpAffine(raw, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # Where the painted edge falls short of the outline, continue the nearest paint.
    inside = np.zeros((H, W), 'uint8'); inside[y:y + h, x:x + w] = a[..., 0] > .5
    core = cv2.erode(inside, np.ones((21, 21), 'uint8'))
    soft = cv2.GaussianBlur((np.clip(art, 0, 1) * 255).astype('uint8'), (0, 0), 1.5)
    dark = (np.abs(soft.astype(int) - (back * 255).astype(int)).max(-1) < 22).astype('uint8')
    over = 1 - dark[cv2.dilate(inside, np.ones((15, 15), 'uint8')) == 0].mean()              # painted where space should be
    n, label = cv2.connectedComponents(dark, connectivity=4)
    gone = (np.isin(label, np.unique(label[(inside == 0) & (dark > 0)])) & (core > 0)).sum() / core.sum()      # space where the room should be
    dark[core > 0] = 0
    n, label = cv2.connectedComponents(dark, connectivity=4)
    outer = np.unique(label[(inside == 0) & (dark > 0)])
    outside = cv2.dilate((np.isin(label, outer[outer > 0])).astype('uint8'), np.ones((5, 5), 'uint8')) > 0
    outside &= core == 0
    deep = (outside & (cv2.erode(inside, np.ones((7, 7), 'uint8')) > 0)).astype('uint8')
    outside |= cv2.dilate(deep, np.ones((17, 17), 'uint8')) > 0
    outside |= cv2.dilate(inside, np.ones((3, 3), 'uint8')) == 0
    _, near = cv2.distanceTransformWithLabels(outside.astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lookup = np.zeros((near.max() + 1, 3), 'float32')
    lookup[near[~outside]] = art[~outside]
    art = np.clip(np.where(outside[..., None], lookup[near], art), 0, 1)[y:y + h, x:x + w]
    # Doors: do the same edges show in the painting?
    room, doors = ROOMS[key], []
    ea, eg = edges(art), edges(flat[y:y + h, x:x + w])
    for cx, cy, side in room['orientations'][0]['hatches']:
        mx, my = ox + (cx + (.5, 1, .5, 0)[side]) * 192, oy + (cy + (0, .5, 1, .5)[side]) * 192
        box = np.s_[max(0, int(my - 75)):int(my + 75), max(0, int(mx - 75)):int(mx + 75)]
        doors.append(np.corrcoef(ea[box].ravel(), eg[box].ravel())[0, 1])
    note = f'{key}: match {score:.2f}, moved {moved:.1f} px, outside {over:.1%}, missing {gone:.1%}, worst door {min(doors):.2f}'
    bad = score < .5 or moved > 5 or over > .015 or gone > .01 or min(doors) < .5
    return art, guide, depth, info, ox, oy, note + ('   <-- LOOK' if bad else '')


def squared(key, art, guide, was, ox, oy):
    """The same painting following the cells exactly: new walls come from the plan, in the paint's colours and with ink lines."""
    fit, depth, info, fx, fy = plan(f'{key}-fit')
    h, w = fit.shape[:2]
    shift = np.float32([[1, 0, fx - ox], [0, 1, fy - oy]])
    move = lambda im: cv2.warpAffine(im, shift, (w, h), flags=cv2.INTER_NEAREST)
    old, art, both = move(guide), move(art), None
    both = (old[..., 3] > .5) & (fit[..., 3] > .5)
    new = (np.abs(move(height(was, oy, 2 * U)) - height(depth, fy, 2 * U)) > 1.1) | (old[..., 3] < .5)
    new = cv2.morphologyEx(new.astype('uint8'), cv2.MORPH_OPEN, np.ones((3, 3), 'uint8'))
    new = cv2.dilate(cv2.morphologyEx(new, cv2.MORPH_CLOSE, np.ones((21, 21), 'uint8')), np.ones((3, 3), 'uint8')) * (fit[..., 3] > 0)
    # Colours: what the painting made of the plan's walls and floor, for walls changing smoothly with their brightness.
    grey, keep = fit[..., :3].mean(-1), both & (new == 0)
    gain = lambda b: np.median(art[b], 0) / np.maximum(np.median(fit[..., :3][b], 0), .05)
    tall = height(depth, fy, 2 * U) > 2
    steps = np.linspace(*np.quantile(grey[keep & tall], (.02, .98)), 6)
    bins = [keep & tall & (grey >= lo) & (grey <= hi) for lo, hi in zip(steps, steps[1:])]
    bins = [b for b in bins if b.sum() > 200]
    mids, gains = [np.median(grey[b]) for b in bins], np.float32([gain(b) for b in bins])
    tone = fit[..., :3] * np.where(tall[..., None], np.dstack([np.interp(grey, mids, gains[:, c]) for c in range(3)]), gain(keep & ~tall))
    rng = np.random.default_rng(1)
    wash = sum(cv2.GaussianBlur(rng.normal(size=(h, w)).astype('float32'), (0, 0), s) * s * k for s, k in ((14, .10), (4, .05), (1, .03)))
    lines = height(depth, fy, 2 * U) + 200 * (fit[..., 3] > .5)
    ink = (cv2.morphologyEx(cv2.GaussianBlur(lines, (0, 0), 1), cv2.MORPH_GRADIENT, np.ones((3, 3), 'uint8')) > 4).astype('float32')
    ink = cv2.GaussianBlur(ink, (0, 0), .8)[..., None] * .75
    tone = np.clip(tone * (1 + wash[..., None]), 0, 1) * (1 - ink) + np.array([.09, .11, .16]) * ink
    soft = cv2.GaussianBlur(new.astype('float32'), (0, 0), 1)[..., None]
    soft = np.where(old[..., 3:] < .5, 1, soft)
    return art * (1 - soft) + tone * soft, fit, depth, info, fx, fy


def save(name, t, rgb, guide, depth, info, ox, oy, size):
    """Half the size, turned by t quarters clockwise (4: mirrored), with a depth that is right after the turn."""
    m = marks(info, depth, ox, oy)[..., None]
    a = guide[..., 3:]
    rgb = rgb * (1 - m) + guide[..., :3] * m
    half = lambda im: cv2.resize(im, (im.shape[1] // 2, im.shape[0] // 2), interpolation=cv2.INTER_AREA)
    alpha = half(a)
    colour = half(rgb * a) / np.maximum(alpha, 1e-3)[..., None]
    d = depth[::2, ::2]
    up = height(d, oy / 2, U)
    im = np.dstack([np.clip(colour, 0, 1), alpha])
    H, W = alpha.shape
    l, top_ = ox // 2, oy // 2
    r, b = W - l - size[0] * U, H - top_ - size[1] * U
    if t == 4:
        im, up, d, (l, top_) = im[:, ::-1], up[:, ::-1], d[:, ::-1], (r, top_)
    else:
        im, up, d = np.rot90(im, -t), np.rot90(up, -t), np.rot90(d, -t)
        l, top_ = [(l, top_), (b, l), (r, b), (top_, r)][t]
    row = (np.arange(im.shape[0]) + .5 - top_) / U
    near = np.where(d > 0, np.clip(up + 30 * (row[:, None] + 1), 1, 254), 0).round().astype('uint8')
    Image.fromarray((im * 255 + .5).astype('uint8'), 'RGBA').save(f'{here}/board/{name}.webp', quality=86, method=6, alpha_quality=95)
    Image.fromarray(near, 'L').save(f'{here}/board/depth/{name}.png', optimize=True)
    return {'width': im.shape[1], 'height': im.shape[0], 'originX': l, 'originY': top_}


def finish(key):
    art, guide, depth, info, ox, oy, note = lay(key)
    o = ROOMS[key]['orientations']
    size, entries = (o[0]['width'], o[0]['height']), {}
    fit = squared(key, art, guide, depth, ox, oy) if 'needs' in META[f'{key}-0'] else None
    for t in (q['t'] for q in o):
        name = f'{key}-{t}'
        entries[name] = save(name, t, art, guide, depth, info, ox, oy, size)
        if fit:
            entries[name]['needs'] = META[name]['needs']
            entries[f'{name}-fit'] = save(f'{name}-fit', t, *fit, size)
    return note, entries


if __name__ == '__main__':
    os.makedirs(f'{here}/board/depth', exist_ok=True); os.makedirs(f'{here}/sheets', exist_ok=True)
    have = [i for i in ROOMS if os.path.exists(f'{here}/raw/{i}.webp') and os.path.exists(f'{out}/guides/{i}.json') and (not sys.argv[1:] or i in sys.argv[1:])]
    index = f'{here}/board/sprites.json'
    pictures = json.load(open(index))['pictures'] if os.path.exists(index) else {}
    with Pool(4) as pool:
        for note, entries in pool.imap(finish, have):
            print(note)
            pictures.update(entries)
    json.dump({'cell': U, 'pictures': dict(sorted(pictures.items()))}, open(index, 'w'), separators=(',', ':'))
    font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 26)
    for kind in {ROOMS[i]['type'] for i in have}:
        ids = [i for i in ROOMS if ROOMS[i]['type'] == kind]
        sheet = Image.new('RGB', (5 * 600 + 40, math.ceil(len(ids) / 5) * 540 + 40), BACK)
        d = ImageDraw.Draw(sheet)
        for n, i in enumerate(ids):
            x, y = 20 + n % 5 * 600, 20 + n // 5 * 540
            if os.path.exists(f'{here}/board/{i}-0.webp'):
                im = Image.open(f'{here}/board/{i}-0.webp').convert('RGBA')
                im.thumbnail((560, 450), Image.LANCZOS)
                sheet.paste(im, (x + (600 - im.width) // 2, y + (470 - im.height) // 2), im)
            d.text((x + 300, y + 500), ROOMS[i]['name'], font=font, fill='#e8ecf6', anchor='mm')
        sheet.save(f'{here}/sheets/{kind}.jpg', quality=90)
