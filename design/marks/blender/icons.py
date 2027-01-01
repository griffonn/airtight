"""256x256 transparent bonus/penalty game tokens, one per name in ../bonus/meanings.json.

    python icons.py [name ...]

Icons live in the XY plane (x right, y up, z towards the camera), roughly within -1..1.
The dark outline is added after rendering, from the alpha channel, so all icons get the same one.
"""
import json
import math
import sys

import numpy as np
from PIL import Image
from shapely.geometry import LineString, Point, Polygon, box as rect
from shapely.ops import unary_union

import bpy
from mathutils import Vector

from common import HERE, camera, cyl, mat, mesh, obj, render, reset, rgb, sphere, sun, torus, tube

OUT, RES = 256, 512
OUTLINE_PX = 11          # at 256 px
INK = "#0e1428"

M = {}


def materials():
    def gloss(c, rough=0.24, metal=0.0):
        return mat(c, rough, metal, coat=0.5)

    M.update(
        gold=gloss("#ffc01c", 0.26, 0.35), gold_lt=gloss("#ffdf66", 0.24, 0.25), gold_dk=gloss("#d98a00", 0.3, 0.35),
        red=gloss("#ee3527"), red_dk=gloss("#a81a14"), green=gloss("#2fbf63"), green_dk=gloss("#16863f"),
        cream=gloss("#fff3d6", 0.3), white=gloss("#ffffff", 0.2), cyan=gloss("#22bfe0"),
        steel=gloss("#b7c6e2", 0.25, 0.55), steel_dk=gloss("#6d7fa6", 0.3, 0.5), navy=gloss(INK, 0.35),
        wood=gloss("#e0a052", 0.45), wood_dk=gloss("#9a5a2a", 0.5), sack=gloss("#d99a4e", 0.55),
    )


def prism(shape, material, z=0.0, depth=0.24, bev=0.07):
    """Extrude a shapely (multi)polygon into a rounded slab centred on z."""
    core = shape.buffer(-bev, join_style="round")
    cu = bpy.data.curves.new("p", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = max(0.001, depth / 2 - bev), bev, 5
    for poly in getattr(core, "geoms", [core]):
        for ring in (poly.exterior, *poly.interiors):
            pts = list(ring.coords)[:-1]
            sp = cu.splines.new("POLY")
            sp.points.add(len(pts) - 1)
            for p, (x, y) in zip(sp.points, pts):
                p.co = (x, y, 0, 1)
            sp.use_cyclic_u = True
    return obj("p", cu, material, loc=(0, 0, z))


def disc(x, y, r):
    return Point(x, y).buffer(r, 48)


def ring(x, y, r, w):
    return disc(x, y, r).difference(disc(x, y, r - w))


def star(x, y, r, r2, n, turn=0.0):
    return Polygon([(x + (r if i % 2 == 0 else r2) * math.cos(turn + math.pi / 2 + i * math.pi / n),
                     y + (r if i % 2 == 0 else r2) * math.sin(turn + math.pi / 2 + i * math.pi / n))
                    for i in range(2 * n)])


def rrect(cx, cy, w, h, r):
    return rect(cx - w / 2 + r, cy - h / 2 + r, cx + w / 2 - r, cy + h / 2 - r).buffer(r, 16)


def bar(x0, y0, x1, y1, w, cap="round"):
    return LineString([(x0, y0), (x1, y1)]).buffer(w / 2, cap_style=cap)


# ------------------------------------------------------------------ the twelve marks
def seal_hub():
    """Map pin (distance) with the hub in its head, and a dotted trail."""
    cx, cy, r = 0.17, 0.33, 0.66
    pin = unary_union([disc(cx, cy, r), Polygon([(cx - r * 0.9, cy - r * 0.45), (cx, -0.97),
                                                 (cx + r * 0.9, cy - r * 0.45)])])
    prism(pin, M["cyan"], depth=0.36, bev=0.12)
    prism(disc(cx, cy, 0.36), M["cream"], z=0.2, depth=0.12, bev=0.05)
    prism(disc(cx, cy, 0.18), M["navy"], z=0.27, depth=0.08, bev=0.025)
    for x, y, s in ((-0.72, -0.78, 0.22), (-0.86, -0.25, 0.14)):
        sphere(s, M["gold"], (x, y, 0), (1, 1, 0.7))


def seal_tomato():
    for x, s in ((-0.24, 0.72), (0.24, 0.72), (0, 0.78)):
        sphere(s, M["red"], (x, -0.16, -0.02 if x else 0.0), (1, 0.98, 0.72), sub=5)
    leaf = star(0, 0.42, 0.66, 0.19, 5, math.pi)
    prism(Polygon([(x, 0.42 + (y - 0.42) * 0.74) for x, y in leaf.exterior.coords]), M["green"],
          z=0.6, depth=0.16, bev=0.035)
    tube([(0.0, 0.45, 0.62), (0.03, 0.72, 0.72), (0.17, 0.93, 0.74)], 0.09, M["green_dk"])


def seal_tube():
    """A short length of pipe with collars, turned so that the opening shows."""
    axis = Vector((0.66, 0.5, 0.56)).normalized()
    q = axis.to_track_quat("Z", "Y")

    def part(shape, material, off, depth, bev):
        o = prism(shape, material, depth=depth, bev=bev)
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = q
        o.location = axis * off
        return o

    part(ring(0, 0, 0.46, 0.17), M["cyan"], 0.0, 1.8, 0.04)
    for off in (0.86, -0.86):
        part(ring(0, 0, 0.6, 0.29), M["cream"], off, 0.3, 0.07)
    part(disc(0, 0, 0.34), M["navy"], 0.62, 0.06, 0.01)


def coin(x, y, r, z):
    prism(disc(x, y, r), M["gold"], z=z, depth=0.26, bev=0.07)
    prism(ring(x, y, r * 0.86, r * 0.14), M["gold_lt"], z=z + 0.13, depth=0.08, bev=0.03)
    prism(star(x, y, r * 0.55, r * 0.2, 4), M["cream"], z=z + 0.14, depth=0.1, bev=0.025)


def seal_coins():
    coin(-0.28, 0.27, 0.68, -0.25)
    coin(0.23, -0.22, 0.74, 0.12)


def seal_action():
    bolt = Polygon([(0.08, 1.02), (0.7, 1.02), (0.26, 0.24), (0.74, 0.24), (-0.34, -1.04), (-0.04, -0.14),
                    (-0.6, -0.14)])
    prism(bolt, M["gold"], depth=0.4, bev=0.09)
    prism(bolt.buffer(-0.14, join_style="mitre"), M["gold_lt"], z=0.18, depth=0.12, bev=0.035)


def room(cx, cy, w, h):
    prism(rrect(cx, cy, w, h, 0.16), M["green"], depth=0.34, bev=0.09)
    prism(rrect(cx, cy, w - 0.3, h - 0.3, 0.09), M["green_dk"], z=0.16, depth=0.08, bev=0.025)


def link_bonus():
    """Two rooms standing apart, joined by a bent pipe."""
    room(-0.5, -0.52, 0.96, 0.96)
    room(0.54, 0.52, 0.96, 0.96)
    bend = [(-0.5 + 0.34 * (1 - math.cos(t)), 0.18 + 0.34 * math.sin(t), 0.14) for t in np.linspace(0, math.pi / 2, 12)]
    tube([(-0.5, -0.1, 0.14), *bend, (0.12, 0.52, 0.14)], 0.17, M["gold"])
    cyl(0.3, 0.16, M["gold_lt"], (-0.5, -0.03, 0.16), rot=(math.pi / 2, 0, 0), bev=0.04)
    cyl(0.3, 0.16, M["gold_lt"], (0.05, 0.52, 0.16), rot=(0, math.pi / 2, 0), bev=0.04)


def touch_bonus():
    """Two rooms flush against each other, with a plus on the shared wall."""
    for s in (-1, 1):
        room(s * 0.5, 0, 0.96, 1.62)
    plus = unary_union([rrect(0, 0, 1.08, 0.36, 0.08), rrect(0, 0, 0.36, 1.08, 0.08)])
    prism(plus.buffer(0.09), M["navy"], z=0.25, depth=0.1, bev=0.03)
    prism(plus, M["white"], z=0.36, depth=0.22, bev=0.07)


def touch_penalty():
    """The same two rooms, on a spiky burst, with a minus."""
    prism(star(0, 0, 1.13, 0.8, 9), M["red"], z=-0.22, depth=0.24, bev=0.05)
    for s in (-1, 1):
        prism(rrect(s * 0.34, 0, 0.64, 1.02, 0.12), M["cream"], z=0.02, depth=0.28, bev=0.08)
    minus = rrect(0, 0, 1.02, 0.32, 0.08)
    prism(minus.buffer(0.08), M["navy"], z=0.18, depth=0.1, bev=0.03)
    prism(minus, M["red"], z=0.28, depth=0.2, bev=0.06)


def blocked_hatch():
    """A round hatch boarded up with two planks, on a red stop-sign plate."""
    octagon = Polygon([(1.08 * math.cos(math.pi / 8 + i * math.pi / 4), 1.08 * math.sin(math.pi / 8 + i * math.pi / 4))
                       for i in range(8)])
    prism(octagon, M["red"], z=-0.2, depth=0.26, bev=0.07)
    prism(disc(0, 0, 0.72), M["steel"], z=-0.02, depth=0.18, bev=0.06)
    torus(0.46, 0.07, M["steel_dk"], (0, 0, 0.12))
    for k, (a, z, m) in enumerate(((math.pi / 4, 0.24, M["wood_dk"]), (-math.pi / 4, 0.4, M["wood"]))):
        c, s = math.cos(a) * 0.92, math.sin(a) * 0.92
        prism(bar(-c, -s, c, s, 0.34, "square").buffer(0.065), M["navy"], z=z - 0.06, depth=0.06, bev=0.02)
        prism(bar(-c, -s, c, s, 0.34, "square"), M["wood"], z=z, depth=0.16, bev=0.045)
        for e in (-0.86, 0.86):
            sphere(0.085, M["steel"], (c * e, s * e, z + 0.08), (1, 1, 0.6))


def bounty():
    """A money sack with a clock: coins for what has waited on the shelf."""
    sphere(0.82, M["sack"], (0, -0.24, -0.1), (1.04, 0.92, 0.62), sub=5)
    prism(Polygon([(-0.22, 0.45), (0.22, 0.45), (0.5, 1.02), (0.17, 0.9), (0, 1.07), (-0.17, 0.9), (-0.5, 1.02)]),
          M["sack"], depth=0.34, bev=0.08)
    tube([(-0.32, 0.53, 0.12), (0, 0.49, 0.28), (0.32, 0.53, 0.12)], 0.1, M["red_dk"])
    prism(disc(0, -0.28, 0.55), M["gold_lt"], z=0.42, depth=0.14, bev=0.05)
    prism(disc(0, -0.28, 0.45), M["cream"], z=0.5, depth=0.08, bev=0.025)
    hands = unary_union([bar(0, -0.28, 0, 0.06, 0.14), bar(0, -0.28, 0.24, -0.28, 0.14)])
    prism(hands, M["navy"], z=0.57, depth=0.08, bev=0.03)


def demand():
    """Crown: the most of a type."""
    body = Polygon([(-0.8, -0.42), (-0.96, 0.54), (-0.44, 0.12), (0, 0.78), (0.44, 0.12), (0.96, 0.54), (0.8, -0.42)])
    prism(body, M["gold"], depth=0.34, bev=0.08)
    for x, y in ((-0.94, 0.6), (0, 0.84), (0.94, 0.6)):
        sphere(0.17, M["gold_lt"], (x, y, 0.02))
    prism(rrect(0, -0.62, 1.74, 0.36, 0.1), M["gold_dk"], z=0.03, depth=0.42, bev=0.09)
    sphere(0.2, M["red"], (0, -0.06, 0.18), (1, 1.15, 0.6))
    for x in (-0.48, 0, 0.48):
        sphere(0.1, M["cyan" if x else "red"], (x, -0.62, 0.25), (1, 1, 0.6))


def contract():
    """Clipboard with a big tick: a public goal."""
    prism(rrect(0, -0.08, 1.56, 1.9, 0.18), M["wood_dk"], z=-0.15, depth=0.24, bev=0.07)
    prism(rrect(0, -0.14, 1.26, 1.58, 0.08), M["cream"], z=0.0, depth=0.12, bev=0.03)
    prism(unary_union([rrect(0, 0.83, 0.82, 0.3, 0.08), disc(0, 0.96, 0.17)]).difference(disc(0, 0.98, 0.065)),
          M["steel"], z=0.14, depth=0.2, bev=0.04)
    tick = LineString([(-0.43, -0.16), (-0.11, -0.5), (0.5, 0.25)]).buffer(0.17, join_style="round")
    prism(tick, M["green"], z=0.17, depth=0.24, bev=0.08)


BUILD = {f.__name__.replace("_", "-"): f for f in (
    seal_hub, seal_tomato, seal_tube, seal_coins, seal_action, link_bonus, touch_bonus, touch_penalty,
    blocked_hatch, bounty, demand, contract)}


# ------------------------------------------------------------------ post + run
def outline(img, radius):
    """Put an anti-aliased ink silhouette, dilated by `radius` pixels, behind the render."""
    a = img[..., 3]
    r = int(math.ceil(radius))
    pad = np.pad(a, r)
    grown = np.zeros_like(a)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            w = min(1.0, radius + 0.5 - math.hypot(dx, dy))
            if w > 0:
                np.maximum(grown, w * pad[r + dy:r + dy + a.shape[0], r + dx:r + dx + a.shape[1]], out=grown)
    out_a = a + grown * (1 - a)
    ink = np.array(rgb(INK), dtype="float32")
    col = (img[..., :3] * a[..., None] + ink * (grown * (1 - a))[..., None]) / np.maximum(out_a, 1e-6)[..., None]
    return np.dstack([col, out_a])


def main(names):
    (HERE / "bonus").mkdir(exist_ok=True)
    for name in names:
        reset(RES, 64, transparent=True, world=0.55)
        camera(2.5, tilt=13)
        sun((-0.5, 0.65, 0.6), 2.6, angle=35)
        sun((0.8, -0.1, 0.55), 0.7, angle=60, color=(0.8, 0.88, 1))
        sun((0.4, 0.9, 0.05), 1.6, angle=15)
        materials()
        BUILD[name]()
        img = outline(render(), OUTLINE_PX * RES / OUT)
        pil = Image.fromarray((img * 255).round().astype("uint8"), "RGBA")
        pil.convert("RGBa").resize((OUT, OUT), Image.LANCZOS).convert("RGBA").save(
            HERE / "bonus" / f"{name}.png", optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    meanings = json.loads((HERE.parent / "bonus" / "meanings.json").read_text())
    assert set(meanings) == set(BUILD), "meanings.json and icons.py disagree"
    main(sys.argv[1:] or list(meanings))
