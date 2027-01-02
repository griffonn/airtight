"""Floor materials, one per type, as seamless tiles of 2 x 2 cells: colour and height in build/floors/.
python3 design/rooms/floors.py"""
import json, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
N = 1024                      # pixels for two cells
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / (N / 2)      # in cells
PAL = json.load(open(f'{HERE}/../marks/palette.json'))
PAL['hull'] = {'fill': '#a9b4c6', 'ink': '#1d2433'}
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def noise(size, stretch=1.0):
    """Smooth seamless noise, about -1 to 1, with blotches of `size` cells."""
    f = np.fft.fftfreq(N, 2 / N)
    fy, fx = np.meshgrid(f, f * stretch, indexing='ij')
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-(fx ** 2 + fy ** 2) * (size * 2.2) ** 2)).real
    return n / n.std() / 2.5


def step(d, soft=.006):
    """1 where d > 0, with a soft edge."""
    return np.clip(d / soft + .5, 0, 1)


def grid(w, h, gap, shift=0):
    """Rectangular tiles: (1 on the tile and 0 in the gap, a random number per tile)."""
    row = np.floor(Y / h)
    x = X + (row % 2) * shift
    col = np.floor(x / w) % round(2 / w)
    dx, dy = np.minimum(x % w, w - x % w), np.minimum(Y % h, h - Y % h)
    return step(np.minimum(dx, dy) - gap / 2), rng.random((64, 64))[row.astype(int), col.astype(int)] - .5


def quarters():
    """Carpet tiles: short pile, its direction turned from tile to tile."""
    on, r = grid(.5, .5, .012)
    turn = (np.floor(X / .5) + np.floor(Y / .5)) % 2
    pile = np.where(turn > 0, noise(.006, .25), noise(.006, .25).T)
    shade = .93 + .07 * pile + .035 * (turn - .5) + .06 * r + .03 * noise(.3)
    return shade * (.8 + .2 * on), .5 * on + .25 * pile


def garden():
    """Drainage deck: moulded panels with rows of slots, damp patches around them."""
    on, r = grid(1, 1, .022)
    u, v = X % .25 - .125, Y % .125 - .0625
    slot = step(.014 - np.hypot(np.maximum(np.abs(u) - .062, 0), v))
    edge = np.minimum(np.minimum(X % 1, 1 - X % 1), np.minimum(Y % 1, 1 - Y % 1))
    slot = slot * (edge > .1)
    damp = np.clip(noise(.22) + .1, 0, 1)
    shade = .96 + .05 * r + .03 * noise(.01) + .03 * noise(.12) - .13 * damp
    return shade * (1 - .55 * slot) * (.62 + .38 * on), on - slot + .05 * noise(.01)


def tank():
    """Small glazed pool tiles, pale grout, light playing through water."""
    on, r = grid(.25, .25, .02)
    a, b = noise(.16), noise(.16)
    light = np.exp(-np.abs(a) * 9) * .6 + np.exp(-np.abs(b) * 9) * .6
    shade = .86 + .12 * r + .025 * noise(.05)
    return np.where(on > .5, shade, 1.03) + .11 * light, on + .05 * noise(.06)


def engine():
    """Steel tread plate in worn paint: raised bars, bolted sheets, soot and bare edges."""
    on, r = grid(1, 1, .016)
    s = .125
    i, j = np.floor(X / s), np.floor(Y / s)
    u, v = X % s - s / 2, Y % s - s / 2
    d = np.where((i + j) % 2 > 0, 1, -1)
    along, across = (u + d * v) / 2 ** .5, (u - d * v) / 2 ** .5
    bar = step(1 - (along / .05) ** 2 - (across / .014) ** 2, .35)
    ex, ey = np.minimum(X % 1, 1 - X % 1), np.minimum(Y % 1, 1 - Y % 1)
    edge = np.minimum(ex, ey)
    bar = bar * step(edge - .07)
    bolt = step(.02 - np.hypot(ex - .05, ey - .05))
    soot = np.clip(noise(.2) - .15, 0, 1)
    shade = .9 + .06 * r + .035 * noise(.012) + .05 * noise(.1) - .3 * soot
    return (shade + .13 * bar + .1 * bolt) * (.5 + .5 * on), on + .8 * bar + .8 * bolt


def reactor():
    """Hexagonal shielding plates with bevelled edges."""
    w = .5
    h = 2 / 4          # stretched a little, so that the pattern closes
    best, second, who = np.full((N, N), 9.), np.full((N, N), 9.), np.zeros((N, N))
    k = 0
    vals = rng.random(99) - .5
    for row in range(-1, 6):
        for col in range(-1, 6):
            cx, cy = (col + (row % 2) * .5) * w, row * h
            d = np.hypot(X - cx, (Y - cy) * .5 * 3 ** .5 / .5 * w / 1)
            near = d < best
            second = np.where(near, best, np.minimum(second, d))
            who = np.where(near, vals[(row % 4) * 4 + col % 4], who)
            best = np.where(near, d, best)
    gap = second - best
    on, bevel = step(gap - .018, .012), np.clip(gap / .07, 0, 1)
    shade = .9 + .06 * who + .02 * noise(.01) + .03 * noise(.2) + .03 * bevel
    return shade * (.66 + .34 * on), bevel + .03 * noise(.01)


def hull():
    """Plain deck plates."""
    on, r = grid(1, .5, .014, .5)
    return (.92 + .05 * r + .03 * noise(.01) + .04 * noise(.15)) * (.66 + .34 * on), on + .05 * noise(.01)


if __name__ == '__main__':
    os.makedirs(f'{HERE}/build/floors', exist_ok=True)
    dull = {'quarters': .30, 'garden': .30, 'tank': .22, 'engine': .34, 'reactor': .22, 'hull': .25}
    for make in (quarters, garden, tank, engine, reactor, hull):
        t = make.__name__
        shade, height = make()
        base = rgb(PAL[t]['fill']) * (1 - dull[t]) + rgb(PAL[t]['ink']) * dull[t]
        colour = np.clip(base * shade[..., None], 0, 1)
        if t == 'engine':           # the soot is brown-grey, not just darker paint
            grey = np.clip((.72 - shade) * 1.6, 0, .55)[..., None]
            colour = colour * (1 - grey) + np.array([.2, .15, .13]) * grey
        Image.fromarray((colour * 255).astype('uint8')).save(f'{HERE}/build/floors/{t}.png')
        height = (height - height.min()) / (height.max() - height.min())
        Image.fromarray((height * 255).astype('uint8')).save(f'{HERE}/build/floors/{t}-height.png')
        # The light and dark of the floor itself, which shows through the marks painted on it.
        own = np.clip(shade / np.median(shade) * .7, 0, 1)
        Image.fromarray((own * 255).astype('uint8')).save(f'{HERE}/build/floors/{t}-shade.png')
