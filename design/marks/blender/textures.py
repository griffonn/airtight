"""Seamless 512x512 room textures (2x2 board cells), rendered top-down from periodic 3D geometry.

    python textures.py [name ...]

Seamlessness: every object is placed once inside the TxT tile and linked-copied to the 8
neighbouring tiles; lights are directional; noise uses object coordinates.
"""
import math
import random
import sys

import bpy
import numpy as np
from PIL import Image

from common import (HERE, PALETTE, box, camera, cyl, lin, mat, mesh, mottled, render, reset, rgb, shade,
                    sphere, sun, torus, tube)

T = 4.0          # tile size in scene units
OUT = 512
PAD = 32         # rendered margin, cropped away, keeps denoiser edge effects out
TAU = 2 * math.pi


def repeat():
    base = [o for o in bpy.context.scene.collection.objects if o.type in {"MESH", "CURVE"}]
    for o in base:
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if i or j:
                    c = o.copy()
                    c.location.x += i * T
                    c.location.y += j * T
                    bpy.context.scene.collection.objects.link(c)


def grid(nx, ny, x0, y0, w, h, z, material):
    """Height-field patch; z(u, v) with u, v in 0..1."""
    v = [(x0 + w * i / nx, y0 + h * j / ny, z(i / nx, j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
         for j in range(ny) for i in range(nx)]
    return mesh(v, f, material)


# --------------------------------------------------------------------------- quarters
def quarters(fill):
    rnd = random.Random(7)
    n, s = 3, T / 3
    cloth = [mat(c, 0.85) for c in (fill, shade(fill, 0.22), shade(fill, -0.14))]
    thread = mat(shade(fill, 0.62), 0.6)
    order = [[0, 1, 2], [2, 0, 1], [1, 2, 0]]

    def puff(h):
        return lambda u, v: h * (max(0, math.sin(math.pi * u)) * max(0, math.sin(math.pi * v))) ** 0.5 \
            + 0.018 * math.sin(9 * u + 5 * v) * math.sin(math.pi * u) * math.sin(math.pi * v)

    for i in range(n):
        for j in range(n):
            x, y = -T / 2 + i * s, -T / 2 + j * s
            z = puff(0.46)
            grid(40, 40, x, y, s, s, z, cloth[order[i][j]])
            # running stitch just inside each patch
            m = 0.12
            for k in range(6):
                a, b = m + (1 - 2 * m) * (k + 0.18) / 6, m + (1 - 2 * m) * (k + 0.72) / 6
                for e in (m, 1 - m):
                    tube([(x + s * t, y + s * e, z(t, e) + 0.008) for t in (a, (a + b) / 2, b)], 0.022, thread)
                    tube([(x + s * e, y + s * t, z(e, t) + 0.008) for t in (a, (a + b) / 2, b)], 0.022, thread)
    # buttons where four patches meet
    wood = mat(shade(fill, 0.5), 0.35, coat=0.3)
    hole = mat(shade(fill, -0.45), 0.6)
    for i, j in ((0, 0), (1, 2), (2, 1)):
        x, y = -T / 2 + i * s, -T / 2 + j * s
        cyl(0.15, 0.1, wood, (x, y, 0.09), bev=0.035)
        for dx in (-0.04, 0.04):
            cyl(0.026, 0.02, hole, (x + dx, y, 0.14), bev=0)
    # two crooked repair patches: other fabrics, heavy dark cross stitches
    yarn = mat(shade(fill, -0.6), 0.7)
    for (cx, cy, a, ground, print_, kind) in ((-1.33, 0.0, 0.2, "#d9dcff", "#8f86d6", "stripes"),
                                              (1.33, 1.33, -0.24, "#5566b8", "#b9c4ff", "dots")):
        w = 0.98
        ca, sa = math.cos(a), math.sin(a)

        def pt(u, v, z=0.0, cx=cx, cy=cy, ca=ca, sa=sa):
            px, py = (u - 0.5) * w, (v - 0.5) * w
            base = puff(0.46)(min(1, max(0, 0.5 + px / s)), min(1, max(0, 0.5 + py / s)))
            return (cx + px * ca - py * sa, cy + px * sa + py * ca, max(base, 0.2) + z)

        def sheet(u0, u1, z, material, nn=20):
            v = [pt(u0 + (u1 - u0) * i / nn, j / nn, z) for j in range(nn + 1) for i in range(nn + 1)]
            f = [(j * (nn + 1) + i, j * (nn + 1) + i + 1, (j + 1) * (nn + 1) + i + 1, (j + 1) * (nn + 1) + i)
                 for j in range(nn) for i in range(nn)]
            mesh(v, f, material)

        sheet(0, 1, 0.06, mat(ground, 0.9))
        ink = mat(print_, 0.9)
        if kind == "stripes":
            for k in range(3):
                sheet(0.13 + 0.3 * k, 0.27 + 0.3 * k, 0.068, ink)
        else:
            for i in range(3):
                for j in range(3):
                    sphere(0.085, ink, pt(0.22 + 0.28 * i, 0.22 + 0.28 * j, 0.065), (1, 1, 0.25))
        for t in (0.2, 0.5, 0.8):
            for (u, vv, du, dv) in ((t, 0, 0, 1), (t, 1, 0, 1), (0, t, 1, 0), (1, t, 1, 0)):
                tube([pt(u - du * 0.1, vv - dv * 0.1, 0.11), pt(u, vv, 0.13), pt(u + du * 0.1, vv + dv * 0.1, 0.11)],
                     0.038, yarn)


# --------------------------------------------------------------------------- garden
def leaf(material, x, y, z, ang, length, width, lift, curl, rib):
    nu, nv = 14, 8
    ca, sa = math.cos(ang), math.sin(ang)
    verts = []
    for i in range(nu + 1):
        u = i / nu
        w = width * math.sin(math.pi * min(0.97, u * 0.9 + 0.05)) ** 0.8
        for j in range(nv + 1):
            v = j / nv * 2 - 1
            lx, ly = u * length, v * w / 2
            lz = lift * math.sin(u * math.pi * 0.6) + curl * v * v * w + 0.012 * math.sin(u * 22 + v * 7) * abs(v)
            verts.append((x + lx * ca - ly * sa, y + lx * sa + ly * ca, z + lz))
    faces = [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1)
             for i in range(nu) for j in range(nv)]
    mesh(verts, faces, material)
    mid = [verts[i * (nv + 1) + nv // 2] for i in range(1, nu - 1)]
    tube([(p[0], p[1], p[2] + 0.01) for p in mid], 0.016, rib)


def garden(fill):
    """Hydroponics deck: two metal grow trays with net pots per tile, a grow lamp and a feed pipe between them."""
    rnd = random.Random(11)
    box((T, T, 0.1), mat(shade(fill, -0.3), 0.4, metal=0.4), (0, 0, -0.2), bev=0)
    tray = mat(shade(fill, -0.02), 0.34, metal=0.45)
    lip = mat(shade(fill, 0.3), 0.25, metal=0.5)
    well = mat(shade(fill, -0.55), 0.5)
    pot = mat("#d6f2e4", 0.3, coat=0.4)
    leaves = [mat(c, 0.42, coat=0.2) for c in ("#7be08c", "#a6ee8f", "#48cf7e")]
    rib = mat("#c9f7b8", 0.5)
    screw = mat(shade(fill, 0.4), 0.22, metal=0.7)
    for row, cy in enumerate((1.0, -1.0)):
        box((T, 1.38, 0.2), tray, (0, cy, 0), bev=0)
        for dy in (-0.69, 0.69):
            tube([(-T / 2, cy + dy, 0.1), (T / 2, cy + dy, 0.1)], 0.075, lip)
        for k in range(3):
            x = -T / 2 + (k + 0.25 + 0.5 * row) * T / 3
            cyl(0.5, 0.06, well, (x, cy, 0.09), bev=0.01)
            torus(0.5, 0.085, pot, (x, cy, 0.15))
            for i in range(8):
                a = TAU * i / 8
                box((0.2, 0.06, 0.04), pot, (x + 0.4 * math.cos(a), cy + 0.4 * math.sin(a), 0.15), bev=0.015,
                    rot=(0, 0, a))
            ph = rnd.uniform(0, TAU)
            for ring, (count, ln, wd, z) in enumerate(((5, 0.46, 0.34, 0.24), (3, 0.28, 0.24, 0.34))):
                for i in range(count):
                    leaf(leaves[(k + row + ring) % 3], x, cy, z, ph + ring + TAU * i / count, ln, wd, 0.16, 0.2, rib)
            # screw heads between the pots
            for dy in (-0.45, 0.45):
                sphere(0.06, screw, (x + T / 6, cy + dy, 0.1), (1, 1, 0.6))
    # grow lamp in the middle gap
    lamp = mat("#ff7fd0", 0.3, emit=1.0, emit_color="#ff4fc0")
    cap = mat(shade(fill, -0.45), 0.3, metal=0.6)
    tube([(-T / 2, 0, 0.05), (T / 2, 0, 0.05)], 0.12, lamp)
    for x in (-1.0, 1.0):
        box((0.22, 0.42, 0.24), cap, (x, 0, 0.06), bev=0.05)
    # water feed pipe in the other gap (on the tile border)
    water = mat("#8ff0ff", 0.08, coat=1.0, emit=0.12)
    tube([(-T / 2, T / 2, 0.02), (T / 2, T / 2, 0.02)], 0.17, water)
    for x in (-1.55, -0.2, 1.15):
        box((0.14, 0.46, 0.34), cap, (x, T / 2, 0.02), bev=0.05)


# --------------------------------------------------------------------------- tank
def tank(fill):
    liquid = mat(fill, 0.34, coat=0.15)
    k = TAU / T

    def phase(x, y):
        return k * 3 * y + 1.1 * math.sin(k * 2 * x)

    def height(x, y):
        return (0.15 * math.sin(phase(x, y))
                + 0.025 * math.sin(k * (3 * x + 5 * y))
                + 0.012 * math.sin(k * (7 * x - 4 * y)))

    sea = grid(220, 220, -T / 2, -T / 2, T, T, lambda u, v: height(-T / 2 + u * T, -T / 2 + v * T), liquid)
    # colour bands: deep in the troughs, pale towards the crests
    me = sea.data
    col = me.color_attributes.new("c", "FLOAT_COLOR", "POINT")
    deep, pale = lin(shade(fill, -0.2)), lin(shade(fill, 0.2))
    for i, vert in enumerate(me.vertices):
        t = min(1, max(0, 0.5 + 1.1 * math.sin(phase(vert.co.x, vert.co.y) + 0.5)))
        col.data[i].color = (*(d + (p - d) * t for d, p in zip(deep, pale)), 1)
    nt = liquid.node_tree
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "c"
    nt.links.new(at.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    foam = mat(shade(fill, 0.8), 0.4)
    for n, (x0, x1) in enumerate(((-1.8, -0.2), (0.0, 1.7), (-0.9, 0.8))):
        pts = []
        for x in np.linspace(x0, x1, 40):
            y = (math.pi / 2 - 1.1 * math.sin(k * 2 * x) + TAU * n) / (3 * k)
            y = (y + T / 2) % T - T / 2
            pts.append((x, y, height(x, y) + 0.02))
        tube(pts, 0.04, foam)
    bubble = mat(shade(fill, 0.55), 0.06, coat=1.0)
    for (x, y, r) in ((-1.4, 0.25, 0.23), (-0.95, 0.62, 0.12), (1.15, -0.3, 0.18), (0.55, 1.6, 0.13),
                      (0.2, -0.5, 0.1), (1.6, 0.75, 0.1)):
        torus(r, r * 0.24, bubble, (x, y, height(x, y) + 0.1))
        sphere(r * 0.22, foam, (x - r * 0.35, y + r * 0.35, height(x, y) + 0.14))
    # one riveted strap per tile
    metal = mat(shade(fill, -0.13), 0.38, metal=0.35)
    lip = mat(shade(fill, 0.25), 0.3, metal=0.35)
    rivet = mat(shade(fill, 0.1), 0.22, metal=0.6)
    y = -1.35
    box((T, 0.74, 0.22), metal, (0, y, 0.13), bev=0)
    for dy in (-0.39, 0.39):
        tube([(-T / 2, y + dy, 0.22), (T / 2, y + dy, 0.22)], 0.075, lip)
    for i in range(6):
        x = -T / 2 + (i + 0.5) * T / 6
        cyl(0.16, 0.06, lip, (x, y, 0.25), bev=0.02)
        sphere(0.12, rivet, (x, y, 0.27), (1, 1, 0.75))
    # welded seam between two strap sheets
    box((0.07, 0.78, 0.08), lip, (0.0, y, 0.25), bev=0.025)


# --------------------------------------------------------------------------- engine
def engine(fill):
    """One big battered plate per tile: exhaust port, bolted repair plate, hazard paint, dents, scratches, soot."""
    rnd = random.Random(3)
    box((T, T, 0.1), mat(shade(fill, -0.6), 0.5, metal=0.5), (0, 0, -0.18), bev=0)
    rivet = mat("#f0c3a4", 0.18, metal=0.85)
    hull = mottled(shade(fill, 0.02), shade(fill, -0.3), 1.1, 0.44, 0.7, rough=0.3, metal=0.65)
    box((T - 0.06, T - 0.06, 0.24), hull, (0, 0, 0), bev=0.05)
    z = 0.12

    def stud(x, y, h=z, r=0.075):
        sphere(r, rivet, (x, y, h), (1, 1, 0.7))

    for k in range(9):                              # dense rivet rows along the seams
        t = -T / 2 + (k + 0.5) * T / 9
        for e in (-T / 2 + 0.19, T / 2 - 0.19):
            stud(t, e)
            stud(e, t)
    # exhaust port: flange, bolts, dark throat with turbine blades
    px, py = 0.92, -0.9
    steel = mat("#c7aa9c", 0.22, metal=0.85)
    dark = mat("#3a2824", 0.45, metal=0.6)
    cyl(0.7, 0.1, dark, (px, py, 0.13), bev=0.02)
    torus(0.7, 0.14, steel, (px, py, 0.17))
    for i in range(10):
        a = TAU * i / 10
        stud(px + 0.7 * math.cos(a), py + 0.7 * math.sin(a), 0.3, 0.065)
        box((0.46, 0.17, 0.035), steel, (px + 0.33 * math.cos(a), py + 0.33 * math.sin(a), 0.2), bev=0.015,
            rot=(math.radians(28), 0, a))
    sphere(0.17, rivet, (px, py, 0.2), (1, 1, 0.8))
    # crooked repair plate bolted on
    a = 0.14
    patch = mottled("#b98d79", "#7d4c38", 2.2, 0.45, 0.66, rough=0.32, metal=0.7, offset=4.0)
    qx, qy = -1.0, -0.72
    box((1.3, 1.02, 0.1), patch, (qx, qy, 0.15), bev=0.035, rot=(0, 0, a))
    for dx, dy in ((-0.52, -0.38), (0.52, -0.38), (-0.52, 0.38), (0.52, 0.38), (0, 0.38), (0, -0.38)):
        stud(qx + dx * math.cos(a) - dy * math.sin(a), qy + dx * math.sin(a) + dy * math.cos(a), 0.2, 0.085)
    # welded seam zig-zag
    weld = mat("#a8735c", 0.3, metal=0.8)
    for i in range(22):
        sphere(0.07, weld, (-1.72 + i * 0.085, 0.2 + 0.05 * math.sin(i * 1.9) + i * 0.004, z), (1.2, 1, 0.55))
    # flaking hazard paint
    yellow = mottled("#ffc23a", shade(fill, -0.15), 3.2, 0.52, 0.6, rough=0.4, offset=2.0)
    black = mottled(shade(fill, -0.66), shade(fill, -0.3), 3.2, 0.52, 0.6, rough=0.45, offset=9.0)
    y, h, p = 1.08, 0.6, T / 5
    for k in range(5):
        x = -T / 2 + k * p
        for off, m in ((0.0, yellow), (p / 2, black)):
            x0 = x + off
            mesh([(x0, y - h / 2, z + 0.004), (x0 + p / 2, y - h / 2, z + 0.004),
                  (x0 + p / 2 + h * 0.6, y + h / 2, z + 0.004), (x0 + h * 0.6, y + h / 2, z + 0.004)],
                 [(0, 1, 2, 3)], m, smooth=False)
    # scratches: bright gouge next to a dark one
    bright, deep = mat(shade(fill, 0.45), 0.2, metal=0.8), mat(shade(fill, -0.6), 0.5)
    for (x, y0, ang, ln) in ((-0.5, 0.62, 0.5, 0.75), (-0.35, 0.52, 0.5, 0.5), (1.2, 0.35, -0.7, 0.55),
                             (-1.65, 1.62, 0.25, 0.6), (0.1, -0.15, 1.1, 0.45)):
        d = (math.cos(ang) * ln / 2, math.sin(ang) * ln / 2)
        tube([(x - d[0], y0 - d[1], z), (x, y0, z + 0.012), (x + d[0], y0 + d[1], z)], 0.018, bright)
        tube([(x - d[0] * 0.8, y0 - d[1] * 0.8 - 0.035, z), (x + d[0] * 0.8, y0 + d[1] * 0.8 - 0.035, z)], 0.012, deep)
    # soot: soft ragged stains around the port and in one corner
    for (cx, cy, rad) in ((0.35, -0.35, 0.8), (-1.35, 1.75, 0.55), (1.6, 0.4, 0.5)):
        v = [(0, 0, 0)] + [(rad * math.cos(TAU * k / 48), rad * math.sin(TAU * k / 48), 0) for k in range(48)]
        f = [(0, 1 + k, 1 + (k + 1) % 48) for k in range(48)]
        mesh(v, f, scorch(shade(fill, -0.74), rad), smooth=False, loc=(cx, cy, z + 0.01 + rnd.uniform(0, 0.004)))


def scorch(color, radius):
    """Transparent decal: opaque in the middle, breaking up into noisy fingers towards the rim."""
    m = mat(color, 0.9)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Specular IOR Level"].default_value = 0.0
    tc = nt.nodes.new("ShaderNodeTexCoord")

    def math_node(op, a, b):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, True
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(tc.outputs["Object"], ln.inputs[0])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3.6
    nz.inputs["Detail"].default_value = 3
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    falloff = math_node("SUBTRACT", 1.0, math_node("DIVIDE", ln.outputs["Value"], radius))
    ragged = math_node("MULTIPLY", math_node("SUBTRACT", nz.outputs["Fac"], 0.5), 3.6)
    alpha = math_node("MULTIPLY", math_node("ADD", falloff, ragged), 1.7)
    alpha = math_node("MULTIPLY", alpha, math_node("MULTIPLY", falloff, 4.0))
    nt.links.new(math_node("MULTIPLY", alpha, 0.85), p.inputs["Alpha"])
    return m


# --------------------------------------------------------------------------- reactor
def hexagon(rx, ry, z0, z1, material, loc, rx_top=None):
    k = rx_top if rx_top is not None else 1.0
    pts = [(math.cos(math.pi / 2 + i * math.pi / 3), math.sin(math.pi / 2 + i * math.pi / 3)) for i in range(6)]
    v = [(x * rx, y * ry, z0) for x, y in pts] + [(x * rx * k, y * ry * k, z1) for x, y in pts]
    f = [tuple(range(6, 12))] + [(i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6) for i in range(6)]
    o = mesh(v, f, material, smooth=False, loc=loc)
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments = 0.035, 3
    return o


def reactor(fill):
    cols, rows = 3, 4
    w, h = T / cols, T / rows
    rx, ry = w / math.sqrt(3), h / 1.5          # hexagons that tile a w x h offset lattice
    box((T, T, 0.1), mat(shade(fill, -0.35), 0.5), (0, 0, -0.16), bev=0)
    frame = mat(fill, 0.28, metal=0.25)
    seat = mat(shade(fill, -0.25), 0.4)
    dim = mat(shade(fill, -0.06), 0.16, coat=1.0)
    lit = mat("#d9a6ff", 0.15, coat=1.0, emit=0.6, emit_color="#d884ff")
    core = mat("#ffffff", 0.3, emit=1.0, emit_color="#ffeaff")
    halo = mat(shade(fill, 0.2), 0.3, emit=0.35, emit_color="#eaa0ff")
    glowing = {(0, 0), (2, 1), (1, 2)}
    for c in range(cols):
        for r in range(rows):
            x = -T / 2 + (c + 0.25 + 0.5 * (r % 2)) * w
            y = -T / 2 + (r + 0.5) * h
            hexagon(rx * 0.95, ry * 0.95, -0.1, 0.16, frame, (x, y, 0), rx_top=0.93)
            hexagon(rx * 0.68, ry * 0.68, 0.1, 0.175, halo if (c, r) in glowing else seat, (x, y, 0))
            on = (c, r) in glowing
            sphere(1.0, lit if on else dim, (x, y, 0.13), (w * 0.29, w * 0.29, 0.2), sub=5)
            if on:
                sphere(0.14, core, (x, y, 0.33), (1, 1, 0.5))
            for i in range(6):
                a = math.pi / 2 + i * math.pi / 3
                sphere(0.04, frame, (x + rx * 0.76 * math.cos(a), y + ry * 0.76 * math.sin(a), 0.17))


# --------------------------------------------------------------------------- run
BUILD = {"quarters": quarters, "garden": garden, "tank": tank, "engine": engine, "reactor": reactor}
# (light/dark, hue) variation kept around the palette fill
CONTRAST = {"quarters": (0.75, 0.75), "garden": (0.55, 0.95), "tank": (0.8, 0.8), "engine": (0.74, 0.85),
            "reactor": (0.72, 0.72)}


def grade(img, fill, k, chroma):
    """Pin the mean colour near the palette fill; scale light/dark by k and hue differences by chroma.

    Pointwise, so tiling is unaffected.
    """
    target = np.array(rgb(fill), dtype="float32")
    weights = np.array((0.2126, 0.7152, 0.0722), dtype="float32")
    d = img - img.reshape(-1, 3).mean(0)
    lum = (d @ weights)[..., None]
    return np.clip(target + lum * k + (d - lum) * chroma, 0, 1)


def main(names):
    (HERE / "textures").mkdir(exist_ok=True)
    for name in names:
        res = OUT + 2 * PAD
        reset(res, 48, world=0.42)
        camera(T * res / OUT)
        sun((-0.6, 0.7, 0.65), 3.0, angle=30)
        fill = PALETTE[name]["fill"]
        BUILD[name](fill)
        repeat()
        img = render()[PAD:PAD + OUT, PAD:PAD + OUT, :3]
        img = grade(img, fill, *CONTRAST[name])
        Image.fromarray((img * 255).round().astype("uint8")).save(HERE / "textures" / f"{name}.png", optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    main(sys.argv[1:] or list(BUILD))
