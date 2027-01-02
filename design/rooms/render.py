"""Builds every room in Blender and renders it: one picture per orientation that looks different.
  python3 design/rooms/render.py [--only id,id] [--t 0,1] [--part 0/2] [--samples 48] [--blend file.blend]
Needs: pip install bpy shapely pillow numpy OpenEXR, and the signs (signs.cjs)."""
import argparse, json, math, os, sys
import bpy, bmesh
import numpy as np
import OpenEXR
from PIL import Image
from mathutils import Matrix, Vector
from shapely.geometry import Point, Polygon, box, LineString
from shapely.affinity import translate
from shapely.ops import unary_union
from shapely.prepared import prep

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import HERE, Kit, prism, mix, material, PALETTE
from props import P, ROOMS
from hatches import hatch
import shapes as S

U = 96            # pixels per cell edge length in the model
MARGIN = 3
OUT = f'{HERE}/sprites'


def project(x, y, z=0):
    """Room coordinates to picture axes, in cells: right and down."""
    return x, y - S.K * z


# ---------------------------------------------------------------- shell
def walls(poly, hatches, k):
    es = S.edges(poly)
    n = len(es)
    heights = [S.wall_height(e[3]) for e in es]
    inner, vh = [], []
    for i in range(n):
        n0, n1 = es[i - 1][2], es[i][2]
        m = (n0[0] + n1[0], n0[1] + n1[1])
        d = 1 + n0[0] * n1[0] + n0[1] * n1[1]
        inner.append((es[i][0][0] + m[0] * S.T / d, es[i][0][1] + m[1] * S.T / d))
        # On curves the wall top slopes from one facet to the next.
        vh.append((heights[i - 1] + heights[i]) / 2 if d > 1.9 else None)
    mids = {tuple(S.hatch_mid(h)): h for h in hatches}
    for i, (a, b, nrm, facing) in enumerate(es):
        j = (i + 1) % n
        ha = vh[i] if vh[i] is not None else heights[i]
        hb = vh[j] if vh[j] is not None else heights[i]
        ai, bi = inner[i], inner[j]
        # Openings for the doors, also in the facets of a curve that starts right beside a door.
        cuts = []
        for m, h in mids.items():
            u = h[2] % 2                                       # 0: the door runs along x, 1: along y
            if max(abs(a[1 - u] - m[1 - u]), abs(b[1 - u] - m[1 - u])) > .15 or abs(b[u] - a[u]) < 1e-6:
                continue
            ends = sorted((m[u] + side - a[u]) / (b[u] - a[u]) for side in (-.27, .27))
            if ends[1] > 0 and ends[0] < 1:
                cuts.append((max(0, ends[0]), min(1, ends[1])))
        spans, last = [], 0
        for from_, to in sorted(cuts):                         # the door itself covers the rest
            spans += [(last, from_, 0), (from_, to, .53)]
            last = to
        spans.append((last, 1, 0))
        lerp = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        for t0, t1, z0 in spans:
            h0, h1 = ha + (hb - ha) * t0, ha + (hb - ha) * t1
            if z0 >= min(h0, h1) - .01 or t1 - t0 < 1e-4:
                continue
            slab([lerp(a, b, t0), lerp(a, b, t1), lerp(ai, bi, t1), lerp(ai, bi, t0)], z0, [h0, h1, h1, h0], k)


def slab(q, z0, tops, k):
    """One length of matt wall with a lighter cap."""
    for lo, hi, mat in ((-.02, .0, f'wall:{k.fill}'), (-.0, .022, f'wall:{mix(k.fill, "#ffffff", .4)}')):
        bm = bmesh.new()
        low = [bm.verts.new((x, -y, z0 if lo < -.01 else t - .022)) for (x, y), t in zip(q, tops)]
        top = [bm.verts.new((x, -y, t - .022 if lo < -.01 else t)) for (x, y), t in zip(q, tops)]
        bm.faces.new(top); bm.faces.new(low)
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((low[i], low[j], top[j], top[i]))
        ob = Kit(k.type).add(bm, mat)


def firing(o):
    """The direction an engine fires in."""
    C = {tuple(c) for c in o['cells']}
    return next(v for d, v in enumerate(S.DIRS) if all((x - v[0], y - v[1]) in C for x, y in o['exhaust'])
                and not any(h[2] == d for h in o['hatches']))


def nozzles(o, k):
    """One bell per exhaust cell, short enough that two engines firing into the same cell never clash."""
    ex = [tuple(c) for c in o['exhaust']]
    if not ex:
        return
    dx, dy = firing(o)
    a = [0, -math.pi / 2, math.pi, math.pi / 2][S.DIRS.index((dx, dy))]
    for x, y in ex:
        q = Kit(k.type, x + .5 - dx * .5, y + .5 - dy * .5, a)   # local +Y points out
        back = Matrix.Rotation(-math.pi / 2, 4, 'X')
        q.cyl(0, .04, .3, .2, .08, 'steel', axis='y')
        q.cyl(0, .2, .3, .1, .28, 'dark', r2=.2, axis=back, caps=False)
        q.ring(0, .335, .3, .2, .02, 'metal', 'y')
        q.cyl(0, .22, .3, .1, .2, 'flame', r2=.165, axis=back, bevel=0)
        q.cyl(0, .325, .3, .1, .01, 'flame2', axis='y')


# ---------------------------------------------------------------- badges and furniture
def swept(g, h):
    """Floor area where something `h` high would hide g from the camera."""
    return unary_union([translate(g, 0, S.K * h * i / 6) for i in range(7)]).convex_hull if h > 0 else Point(-99, -99)


def badges(room, o, inner):
    """Flat marks over the finished picture, always in the same places: printed points on the floor in the top left corner,
    the type in the top right corner, bonus or penalty in the middle. [(sign, centre x, centre y, width)] in picture axes."""
    if room['type'] == 'hull':
        return []
    # Where a room stands in front, its back wall hides the floor behind it. So marks keep to the part that always shows:
    # the floor moved up by the height of a wall.
    shown = translate(inner, 0, -S.K * S.TALL)
    ground = inner.intersection(shown)
    covers = unary_union([b for h in o['hatches'] for b in covered(h)] + [Point(-99, -99)])
    out = corners(room, o, ground, covers)
    if not room['icons']:
        return out
    ic = room['icons']
    key, n = f"{ic['by']}{ic['points']}-{'-'.join(ic['types'])}", len(ic['types'])
    full = [(f'{key}-wide', (232 + n * 176) / 400, .56)]
    if n > 1:
        full += [(f'{key}-tight', (338 if n == 2 else 444) / 400, .56), (f'{key}-stack', .84, .82)]
    taken = unary_union([covers] + [Point(x, y).buffer(w / 2) for _, x, y, w in out])
    cx, cy = (min(x for x, _ in o['cells']) + max(x for x, _ in o['cells']) + 1) / 2, inner.centroid.y
    floor = prep(ground.buffer(.025))
    best = None
    for f in ((1.25,) if inner.area > 11 else ()) + (1, .9, .8, .7, .6):
        for sign, width, height in full:
            ww, hh = width * f + .05, height * f + .05
            for i in range(o['width'] * 16 + 1):
                for j in range(o['height'] * 32 + 1):
                    px, py = i / 16, j / 32
                    g = box(px - ww / 2, py - hh / 2, px + ww / 2, py + hh / 2)
                    if floor.contains(g):
                        score = math.dist((px, py), (cx, cy)) + 25 * g.intersection(taken).area + (1 - f) * 2.5 + .3 * (not sign.endswith('wide'))
                        if S.form(o) == 'ring':        # keep off the walls in the narrow parts
                            score -= 3 * min(.3, g.distance(ground.boundary))
                        if best is None or score < best[0]:
                            best = (score, sign, px, py, width * f)
    assert best, (room['id'], o['t'], 'no place for the bonus')
    return out + [best[1:]]


CORE = .6        # this much of a floor badge, from its middle, must stay in sight: the number or the icon


def corners(room, o, floor, covers):
    """Points and type: painted on the floor in the top corners, both the same size. Doors, mats and furniture may cover
    their rims, but not the middle."""
    top = [x for x, y in o['cells'] if y == 0]
    left, right = min(top), max(top) + 1
    fits = prep(floor.buffer(.012))
    best = None
    for w in (.44, .4, .36) if room['icons'] and len(o['cells']) < 3 else (.58, .52, .46, .4, .36):
        got, total, other = [], (.58 - w) * 2, Point(-99, -99)
        for sign, x0, way in ((f"points-{room['points']}", left + S.T, 1), (f"type-{room['type']}", right - S.T, -1)):
            x0, y0 = x0 + way * (w / 2 + .03), S.T + w / 2 + .03
            one = None
            for i in range(-16, 33):
                for j in range(-2, 33):
                    x, y = x0 + way * i / 40, y0 + j / 40
                    far = math.hypot(i, j) / 40
                    if one and far >= one[0]:
                        continue
                    g = Point(x, y).buffer(w / 2, 6)
                    if fits.contains(g):
                        score = far + 25 * (Point(x, y).buffer(w / 2 * CORE, 6).intersection(covers).area + g.intersection(other).area)
                        if one is None or score < one[0]:
                            one = (score, x, y)
            if one is None:
                break
            total += one[0]
            got.append((sign, one[1], one[2], w))
            other = Point(one[1], one[2]).buffer(w / 2 + .02, 6)
        if len(got) == 2:                                  # side by side rather than one below the other
            total += abs(got[0][2] - got[1][2]) * 1.5
            if best is None or total < best[0]:
                best = (total, got)
    assert best, (room['id'], o['t'], 'no place for the badges')
    return best[1]


def covered(h):
    """The parts of the floor that a door and its mat hide in the picture."""
    x, y = S.hatch_mid(h)
    up = .62 * S.K
    return [[box(x - .26, y, x + .26, y + .26)], [box(x - .26, y - .26, x, y + .26), box(x - .15, y - .33 - up, x, y + .33)],
            [box(x - .33, y - .15 - up, x + .33, y)], [box(x, y - .26, x + .26, y + .26), box(x, y - .33 - up, x + .15, y + .33)]][h[2]]


def decal(sign):
    """The mark as a picture for the floor, without an outline."""
    art = Image.open(f'{HERE}/build/signs/{sign}.png').convert('RGBA')
    path = f'{HERE}/build/floors/mark-{sign}.png'
    if not os.path.exists(path):
        art.resize((round(360 * art.width / art.height), 360), Image.LANCZOS).save(f'{path}.{os.getpid()}.png')
        os.replace(f'{path}.{os.getpid()}.png', path)
    return path


def paint(sign, x, y, w, t):
    """A plain mark painted on the floor of a room of type t: crisp and matt, with the floor's relief and, softly, its pattern."""
    path = decal(sign)
    a, b = w / 2, w / 2 / aspect(sign)
    me = bpy.data.meshes.new('mark')
    me.from_pydata([(x + i * a, -y + j * b, .002) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
    for loop, uv in zip(me.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    mat = bpy.data.materials.new('mark')
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links
    p = N['Principled BSDF']

    def image(file, at=None, raw=True):
        n = N.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(file, check_existing=True)
        if raw:
            n.image.colorspace_settings.name = 'Non-Color'
        if at:
            L.new(at, n.inputs[0])
        return n

    def maths(op, u, v):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, s in enumerate((u, v)):
            if isinstance(s, (int, float)):
                n.inputs[i].default_value = s
            else:
                L.new(s, n.inputs[i])
        return n.outputs[0]

    def blend(kind, amount, u, v):
        n = N.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', kind
        for name, s in (('Factor', amount), ('A', u), ('B', v)):
            i = next(i for i in n.inputs if i.name == name and i.enabled)
            if hasattr(s, 'links'):
                L.new(s, i)
            else:
                i.default_value = s
        return next(o for o in n.outputs if o.enabled)

    pos, here_ = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath')
    here_.operation = 'SCALE'
    here_.inputs['Scale'].default_value = .5
    L.new(pos.outputs['Position'], here_.inputs[0])
    art = image(path, raw=False)
    floor = image(f'{HERE}/build/floors/{t}-shade.png', here_.outputs[0])
    light = N.new('ShaderNodeCombineColor')
    for i in range(3):
        L.new(maths('MINIMUM', maths('MULTIPLY', floor.outputs[0], 1.43), 1.0), light.inputs[i])
    L.new(blend('MULTIPLY', .35, art.outputs['Color'], light.outputs[0]), p.inputs['Base Color'])
    L.new(maths('MULTIPLY', art.outputs['Alpha'], .95), p.inputs['Alpha'])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .55, .02
    L.new(image(f'{HERE}/build/floors/{t}-height.png', here_.outputs[0]).outputs[0], bump.inputs['Height'])
    L.new(bump.outputs[0], p.inputs['Normal'])
    p.inputs['Roughness'].default_value, p.inputs['Specular IOR Level'].default_value = .85, .1
    me.materials.append(mat)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('mark', me))


def hatch_box(h, depth, half=.33):
    x, y = S.hatch_mid(h)
    dx, dy = S.DIRS[h[2]]
    return box(min(x - dx * depth, x) - abs(dy) * half, min(y - dy * depth, y) - abs(dx) * half,
               max(x - dx * depth, x) + abs(dy) * half, max(y - dy * depth, y) + abs(dx) * half)


def turned(p, o0, t):
    x, y, w, h = p[0], p[1], o0['width'], o0['height']
    if t >= 4:
        x = w - x
    for _ in range(t & 3):
        x, y, w, h = h - y, x, h, w
    return x, y


def rect(cx, cy, w, d, a):
    c, s = math.cos(a), math.sin(a)
    return Polygon([(cx + sx * w / 2 * c + sy * d / 2 * s, cy - (sx * w / 2 * s - sy * d / 2 * c)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


def plan(room, o, homes):
    """Everything inside the shell. homes: where furniture stands in the first orientation, to keep rooms recognisable."""
    poly, exact = S.outline(o, room['id']), S.outline(o, room['id'], True)
    # Both pictures of a room have the same interior, so it must fit in both.
    inner = poly.buffer(-S.T).intersection(exact.buffer(-S.T))
    free = inner.buffer(-.015)
    if free.geom_type != 'Polygon':
        free = max(free.geoms, key=lambda g: g.area)
    fits, fits_signs, inside = prep(free.buffer(.012)), prep(free), prep(free.buffer(.02))
    if room['type'] == 'hull':
        return [], []
    marks = badges(room, o, inner)
    tiny = len(o['cells']) < 3
    used = [hatch_box(h, .2 if tiny else .3) for h in o['hatches']]
    doors = unary_union([translate(hatch_box(h, .1, .3), 0, -i * S.K / 9.9) for h in o['hatches'] for i in range(6)])
    # Engine bells outside a front wall hide the floor just behind them.
    bells = [translate(Point(x + .5, y + .5), -dx * .4, -i * S.K / 7.2 - dy * .4).buffer(.18) for x, y in o['exhaust'] for dx, dy in [firing(o)] if dy > 0
             for i in range(5)]
    # Furniture must not stand where a badge would cover it: height -> area.
    plates = [Point(x, y).buffer(w / 2 * CORE, 4) if i_round(sign) else box(x - w * .47, y - w / aspect(sign) * .47, x + w * .47, y + w / aspect(sign) * .47)
              for sign, x, y, w in marks]
    cache = {}

    def hides(g, h):
        if h not in cache:
            cache[h] = prep(unary_union([swept(p, h) if h > .05 else p for p in plates] or [Point(-99, -99)]))
        return cache[h].intersects(g)
    q_ = 20 if tiny else 8
    grid = [(x / q_, y / q_) for x in range(o['width'] * q_ + 1) for y in range(o['height'] * q_ + 1) if free.contains(Point(x / q_, y / q_))]
    mid = poly.centroid
    camera_tall = []      # (area, height) of things that may hide what is behind them
    out = []
    # Floor that the room's own walls, doors and stands hide from the camera.
    behind = [LineString([e[0], e[1]]) for e in S.edges(poly) if e[3] > .3]
    behind = [translate(l, 0, -i * S.K / 9.9).buffer(.03) for l in behind for i in range(1, 7)]
    behind += [translate(hatch_box(h, .1, .3), 0, -i * S.K / 9.9) for h in o['hatches'] for i in range(6)] + bells
    behind = unary_union(behind).intersection(poly)
    furniture = []
    area_left = poly.area * (.45 if poly.area > 5 else .6)
    tall_lines = S.tall_runs(poly, o['hatches'])
    for i, name in enumerate(ROOMS.get(room['id'], [])):
        w, d, h, wall, _ = P[name]
        size = min(1 if poly.area < 4 else 1.15 if poly.area < 9 else 1.35, max(1, .68 / h))
        w, d, h = w * size, d * size, h * size
        if area_left < w * d * .5:
            break
        home = turned(homes[i], room['orientations'][0], o['t']) if homes and i in homes else None
        best = None
        spots = []
        if wall:
            for line in tall_lines:
                for c, n, u in S.seats(line, w, [S.hatch_mid(h_) for h_ in o['hatches']], .1):
                    spots.append((c[0] + n[0] * d / 2, c[1] + n[1] * d / 2, math.atan2(-n[1], n[0]) + math.pi / 2, 0))
        else:
            for x, y in grid:
                for a in ((0, math.pi / 2) if w > .3 else (0,)):
                    spots.append((x, y, a, 0))
        block = prep(unary_union(used))
        for x, y, a, _ in spots:
            g = rect(x, y, w, d, a)
            if not fits.contains(g) or block.intersects(g) or hides(g, h):
                continue
            if home:
                score = math.dist(home, (x, y))
            else:
                near = min([g.distance(f) for f, _ in camera_tall] or [1])
                score = -min(near, .8) * 1.2 + poly.exterior.distance(Point(x, y)) * .8 + (.35 if h > .4 else -.1) * y * .35
                # Tall things belong at the back.
            score += 1.5 * g.intersection(behind).area / g.area
            if best is None or score < best[0]:
                best = (score, x, y, a, g)
        if best:
            _, x, y, a, g = best
            used.append(g.buffer(.03))
            camera_tall.append((g, h))
            furniture.append((i, name, x, y, a, size))
            area_left -= w * d
    return marks, furniture


def build(room, o, homes, clear=True, fit=False):
    for ob in list(bpy.data.objects) if clear else []:
        if ob.type == 'MESH':
            bpy.data.objects.remove(ob)
    for me in list(bpy.data.meshes):
        if not me.users:
            bpy.data.meshes.remove(me)
    for mat in [m for m in bpy.data.materials if m.name.startswith('mark') and not m.users]:
        bpy.data.materials.remove(mat)
    t = room['type']
    k = Kit(t)
    marks, furniture = plan(room, o, homes)
    poly = S.outline(o, room['id'], fit)
    prism(poly, -.004, 0, f'floor:{t}')
    prism(poly, -.1, -.004, f'wall:{mix(k.fill, "#1a1f2e", .25)}')      # plain sides, the pattern is only on top
    walls(poly, o['hatches'], k)
    for h in o['hatches']:
        hatch(h, k)
    nozzles(o, k)
    for mark in marks:
        paint(*mark, t)
    for i, name, x, y, a, size in furniture:
        P[name][4](Kit(t, x, y, a, size))
    return {i: (x, y) for i, name, x, y, a, size in furniture}, marks


# ---------------------------------------------------------------- picture
def setup(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples, s.cycles.use_denoising, s.cycles.device = samples, True, 'CPU'
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 4, 2, 2
    s.cycles.transparent_max_bounces = 8
    s.cycles.pixel_filter_type = 'BOX'                   # no blur across cell edges, so neighbours meet without a line
    s.render.film_transparent = True
    s.render.use_persistent_data = False
    s.view_settings.view_transform = 'Standard'
    s.view_layers[0].use_pass_position = True
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.image_settings.color_depth = '32'
    world = bpy.data.worlds.new('w')
    s.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.86, .92, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = .62
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 2.3, .25, (1, .96, .88)
    so = bpy.data.objects.new('sun', sun)
    so.rotation_euler = Vector((.45, .8, -1.3)).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(so)
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    co = bpy.data.objects.new('cam', cam)
    s.collection.objects.link(co)
    s.camera = co
    return s


def i_round(sign):
    return sign.startswith(('points', 'type'))


def aspect(sign):
    size = Image.open(f'{HERE}/build/signs/{sign}.png').size
    return size[0] / size[1]


def shoot(o, path, poly, marks):
    s = bpy.context.scene
    pts = [(x + dx, y + dy, z) for x, y in o['cells'] for dx in (0, 1) for dy in (0, 1) for z in (-.1, S.TALL + .02)]
    pts += [(x + .5 + dx, y + .5 + dy, z) for x, y in o['exhaust'] for dx in (-.25, .25) for dy in (-.25, .25) for z in (.05, .55)]
    pts += [(x, y, z) for x, y in poly.exterior.coords for z in (-.1, S.TALL + .02)]
    pr = [project(*p) for p in pts]
    x0, x1 = math.floor(min(p[0] for p in pr) * U) - MARGIN, math.ceil(max(p[0] for p in pr) * U) + MARGIN
    y0, y1 = math.floor(min(p[1] for p in pr) * U) - MARGIN, math.ceil(max(p[1] for p in pr) * U) + MARGIN
    W, H = x1 - x0, y1 - y0
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    cam = s.camera
    # Looking down at an angle e, then stretched so that the floor is square: a wall 1 high comes out cot(e) = K tall.
    e = math.atan(1 / S.K)
    s.render.pixel_aspect_x, s.render.pixel_aspect_y = 1 / math.sin(e), 1
    cam.data.sensor_fit, cam.data.ortho_scale = 'HORIZONTAL', W / U
    d, up, right = Vector((0, math.cos(e), -math.sin(e))), Vector((0, math.sin(e), math.cos(e))), Vector((1, 0, 0))
    c = Vector(((x0 + x1) / 2 / U, -(y0 + y1) / 2 / U, 0)) - d * 30
    cam.matrix_world = Matrix((( right.x, up.x, -d.x, c.x), (right.y, up.y, -d.y, c.y), (right.z, up.z, -d.z, c.z), (0, 0, 0, 1)))
    cam.data.clip_end = 100
    tmp = f'{HERE}/build/{os.getpid()}.exr'
    s.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    with OpenEXR.File(tmp, separate_channels=True) as f:
        ch = {n: c for p in f.parts for n, c in p.channels.items()}
        get = lambda end: next(ch[c].pixels for c in ch if c.endswith(end))
        rgb = np.stack([get(f'Combined.{c}') for c in 'RGB'], -1)
        a = np.clip(get('Combined.A'), 0, 1)
        pos = [get(f'Position.{c}') for c in 'XYZ']
    rgb = np.clip(rgb / np.maximum(a, 1e-4)[..., None], 0, 1)
    rgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)
    im = Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype('uint8'), 'RGBA')
    near = pos[2] - pos[1]                               # y + z: bigger is nearer to the camera
    depth = np.where(a > .3, np.clip((near + 1) * 30, 1, 254), 0).astype('uint8')
    dm = Image.fromarray(depth, 'L')
    im.save(path + '.webp', quality=88, method=6, alpha_quality=95)
    dm.save(path.replace('sprites/', 'sprites/depth/') + '.png', optimize=True)
    os.remove(tmp)
    return {'width': W, 'height': H, 'originX': -x0, 'originY': -y0}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--only'); ap.add_argument('--t'); ap.add_argument('--part', default='0/1')
    ap.add_argument('--samples', type=int, default=40); ap.add_argument('--blend'); ap.add_argument('--plan', action='store_true')
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--keys', help='only these pictures, such as hub-0,porthole-rotunda-2-fit')
    ap.add_argument('--out', default=OUT)
    arg = ap.parse_args()
    if arg.keys:
        arg.keys = arg.keys.split(',')
        arg.only = ','.join({k.removesuffix('-fit').rsplit('-', 1)[0] for k in arg.keys})
    rooms = json.load(open(f'{HERE}/rooms.json')) + json.load(open(f'{HERE}/hull.json'))
    os.makedirs(f'{arg.out}/depth', exist_ok=True)
    os.makedirs(f'{HERE}/build/info', exist_ok=True)
    if not arg.plan:
        setup(arg.samples)
    part, parts = map(int, arg.part.split('/'))
    for room in sorted(rooms, key=lambda r: r['id'])[part::parts]:
        if arg.only and room['id'] not in arg.only.split(','):
            continue
        homes = None
        for o in room['orientations']:
            first = homes is None
            if arg.plan:
                f = plan(room, o, homes)[1]
                got = {i: (x, y) for i, _, x, y, *_ in f}
                if first: print(room['id'], len(f), '/', len(ROOMS.get(room['id'], [])), [n for _, n, *_ in f])
            elif first or not arg.t or str(o['t']) in arg.t.split(','):
                variants = ['', '-fit'] if S.needs(o, room['id']) else ['']
                for v in variants:
                    name = f"{room['id']}-{o['t']}{v}"
                    if arg.keys and name not in arg.keys and not (first and v == ''):
                        continue
                    got, marks = build(room, o, homes, fit=v != '')
                    if arg.dry or arg.t and str(o['t']) not in arg.t.split(','):
                        continue
                    if arg.keys and name not in arg.keys:
                        continue
                    info = shoot(o, f'{arg.out}/{name}', S.outline(o, room['id'], v != ''), marks)
                    if v == '' and len(variants) > 1:
                        info['needs'] = S.needs(o, room['id'])
                    json.dump(info, open(f'{HERE}/build/info/{name}.json', 'w'))
                    if arg.blend:
                        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(arg.blend))
            if first:
                homes = got
