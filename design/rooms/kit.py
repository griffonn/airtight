"""Blender building blocks: materials and small bevelled solids, placed in a local frame whose front faces -Y."""
import json, math, os
import bpy, bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
MARKS = os.path.join(HERE, '../marks')
PALETTE = json.load(open(f'{MARKS}/palette.json'))
PALETTE['hull'] = {'fill': '#a9b4c6', 'ink': '#1d2433'}     # the hub and the corridors


def lin(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


def mix(a, b, t):
    A, B = ([int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(A, B))


# name: colour, roughness, metallic, glow
COLOURS = {
    'hatch': ('#e6e9ef', .6, 0, 0), 'door': ('#39435a', .45, .2, 0), 'door2': ('#55617c', .45, .2, 0), 'seam': ('#4fe3ff', .4, 0, 1.0),
    'cream': ('#fff3d6', .6, 0, 0), 'white': ('#ffffff', .5, 0, 0), 'metal': ('#b9c0cc', .35, .35, 0), 'steel': ('#7d8796', .4, .3, 0),
    'dark': ('#232b3a', .5, 0, 0), 'black': ('#12161f', .5, 0, 0), 'red': ('#e2452f', .45, 0, 0), 'yellow': ('#ffc53d', .5, 0, 0),
    'orange': ('#ff8a2b', .5, 0, 0), 'green': ('#4fbf5a', .6, 0, 0), 'leaf': ('#2f9a4c', .6, 0, 0), 'lime': ('#a9dd55', .6, 0, 0),
    'brown': ('#8a5a3a', .7, 0, 0), 'wood': ('#c98f5a', .7, 0, 0), 'pink': ('#ff9fb0', .6, 0, 0), 'blue': ('#3f63d8', .5, 0, 0),
    'navy': ('#26357f', .6, 0, 0), 'teal': ('#1f8f8a', .4, 0, 0), 'water': ('#58d6cf', .08, 0, .1), 'purple': ('#7a45c4', .5, 0, 0),
    'copper': ('#d98a52', .35, .4, 0), 'rubber': ('#2c2f38', .8, 0, 0), 'screen': ('#7dffd9', .4, 0, .9), 'lamp': ('#ffe9a3', .4, 0, 1.2),
    'flame': ('#ff9d2e', .5, 0, 1.3), 'flame2': ('#fff0a0', .5, 0, 1.3), 'glow': ('#8dffb0', .4, 0, 1.0), 'violet': ('#d49bff', .4, 0, 1.0),
    'glass': ('#8fd3ee', .15, 0, .15), 'jar': ('#a6e07a', .1, 0, .12), 'pickle': ('#4e8f2b', .5, 0, 0), 'grow': ('#ff7bd5', .4, 0, 1.0),
}


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N['Principled BSDF']
    kind, _, rest = name.partition(':')
    if kind == 'floor':          # floor:<type> from floors.py, two cells wide, seen from above
        pos, scale = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath')
        scale.operation = 'SCALE'
        scale.inputs['Scale'].default_value = .5
        L.new(pos.outputs['Position'], scale.inputs[0])
        colour, height, bump = N.new('ShaderNodeTexImage'), N.new('ShaderNodeTexImage'), N.new('ShaderNodeBump')
        colour.image = bpy.data.images.load(f'{HERE}/build/floors/{rest}.png', check_existing=True)
        height.image = bpy.data.images.load(f'{HERE}/build/floors/{rest}-height.png', check_existing=True)
        height.image.colorspace_settings.name = 'Non-Color'
        for im in (colour, height):
            L.new(scale.outputs[0], im.inputs[0])
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .55, .02
        L.new(height.outputs[0], bump.inputs['Height'])
        L.new(bump.outputs[0], p.inputs['Normal'])
        L.new(colour.outputs[0], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = {'quarters': .95, 'tank': .3, 'engine': .55}.get(rest, .7)
        p.inputs['Specular IOR Level'].default_value = {'quarters': .05, 'tank': .5}.get(rest, .25)
    elif kind == 'wall':         # wall:<colour> matt, with a fine grain and faint blotches
        pos, mixer, bump = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeMix'), N.new('ShaderNodeBump')
        fine, broad, both = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMath')
        for n, size in ((fine, 55), (broad, 3.5)):
            n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = size, 3
            L.new(pos.outputs['Position'], n.inputs['Vector'])
        both.operation = 'ADD'
        L.new(fine.outputs[0], both.inputs[0]); L.new(broad.outputs[0], both.inputs[1])
        half = N.new('ShaderNodeMapRange')
        half.inputs['From Min'].default_value, half.inputs['From Max'].default_value = .65, 1.35
        L.new(both.outputs[0], half.inputs[0]); L.new(half.outputs[0], mixer.inputs['Factor'])
        mixer.data_type = 'RGBA'
        mixer.inputs['A'].default_value = (*lin(mix(rest, '#1a1f2e', .13)), 1)
        mixer.inputs['B'].default_value = (*lin(mix(rest, '#ffffff', .05)), 1)
        L.new(mixer.outputs['Result'], p.inputs['Base Color'])
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .25, .01
        L.new(fine.outputs[0], bump.inputs['Height']); L.new(bump.outputs[0], p.inputs['Normal'])
        p.inputs['Roughness'].default_value, p.inputs['Specular IOR Level'].default_value = 1, 0
    else:
        c, rough, metal, glow = COLOURS[name] if name in COLOURS else (name, .55, 0, 0)
        p.inputs['Base Color'].default_value = (*lin(c), 1)
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        if glow:
            p.inputs['Emission Color'].default_value = (*lin(c), 1)
            p.inputs['Emission Strength'].default_value = glow
    return m


class Kit:
    """Draws solids in a local frame: x right, y back, z up, in cells."""

    def __init__(self, type_, x=0, y=0, angle=0, size=1):
        self.type = type_
        self.M = Matrix.Translation((x, -y, 0)) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Scale(size, 4)
        p = PALETTE[type_]
        self.fill, self.ink = p['fill'], p['ink']
        self.light, self.deep = mix(self.fill, '#ffffff', .5), mix(self.fill, self.ink, .5)

    def add(self, bm, mat, local=None, smooth=False):
        me = bpy.data.meshes.new('m')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        if smooth:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(35))
        ob = bpy.data.objects.new('o', me)
        ob.matrix_world = self.M @ (local or Matrix())
        ob.data.materials.append(material(mat))
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def box(self, x, y, z, w, d, h, mat, bevel=.02, rz=0, rx=0, ry=0):
        """Centred on x, y; z is the bottom."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        b = min(bevel, w * .45, d * .45, h * .45)
        if b > .004:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, profile=.7, affect='EDGES')
        R = Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y')
        return self.add(bm, mat, Matrix.Translation((x, y, z + h / 2)) @ R, True)

    def cyl(self, x, y, z, r, h, mat, r2=None, axis='z', seg=28, bevel=.012, caps=True):
        """z is the bottom for an upright one; the middle of the axis for a lying one (axis x or y, or a Matrix)."""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        rims = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        b = min(bevel, r * .4, h * .4)
        if b > .004 and (r2 is None or r2 > .02):
            bmesh.ops.bevel(bm, geom=rims, offset=b, segments=2, profile=.7, affect='EDGES')
        if axis == 'z':
            A = Matrix.Translation((x, y, z + h / 2))
        else:
            turn = axis if isinstance(axis, Matrix) else Matrix.Rotation(math.pi / 2, 4, {'x': 'Y', 'y': 'X'}[axis])
            A = Matrix.Translation((x, y, z)) @ turn
        return self.add(bm, mat, A, True)

    def ball(self, x, y, z, r, mat, sx=1, sy=1, sz=1, rz=0, ry=0):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        return self.add(bm, mat, Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y'), True)

    def ring(self, x, y, z, R, r, mat, axis='z', seg=36, arc=1.0, start=0):
        bm = bmesh.new()
        n, m = max(4, round(seg * arc)), 10
        loops = []
        for i in range(n + (arc < 1)):
            a = start + 2 * math.pi * arc * i / n
            loops.append([bm.verts.new(((R + r * math.cos(2 * math.pi * j / m)) * math.cos(a),
                                        (R + r * math.cos(2 * math.pi * j / m)) * math.sin(a), r * math.sin(2 * math.pi * j / m))) for j in range(m)])
        for i in range(n):
            if i + 1 >= len(loops) and arc < 1:
                break
            A, B = loops[i], loops[(i + 1) % len(loops)]
            for j in range(m):
                bm.faces.new((A[j], B[j], B[(j + 1) % m], A[(j + 1) % m]))
        if arc < 1:
            bm.faces.new(loops[0]); bm.faces.new(loops[-1])
        turn = {'z': Matrix(), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
        return self.add(bm, mat, Matrix.Translation((x, y, z)) @ turn, True)

    def leaf(self, x, y, z, size, mat, rz, tilt=.6):
        self.ball(x + math.cos(rz) * size * .8, y + math.sin(rz) * size * .8, z + size * tilt * .7, size, mat, 1, .5, .16, rz, -tilt)


def prism(poly, z0, z1, mat):
    """A flat solid over a shapely polygon in room coordinates."""
    from shapely import constrained_delaunay_triangles
    for g in getattr(poly, 'geoms', [poly]):
        if g.area < 1e-5 or g.geom_type != 'Polygon':
            continue
        bm = bmesh.new()
        seen = {}

        def vert(x, y, z):
            key = (round(x, 5), round(y, 5), z)
            if key not in seen:
                seen[key] = bm.verts.new((x, -y, z))
            return seen[key]

        for tri in constrained_delaunay_triangles(g).geoms:
            for z in (z0, z1):
                corners = [vert(x, y, z) for x, y in list(tri.exterior.coords)[:3]]
                if len(set(corners)) == 3:
                    bm.faces.new(corners)
        for ring in [g.exterior, *g.interiors]:
            pts = list(ring.coords)
            for (x, y), (u, v) in zip(pts, pts[1:]):
                side = (vert(x, y, z1), vert(u, v, z1), vert(u, v, z0), vert(x, y, z0))
                if len(set(side)) == 4:
                    bm.faces.new(side)
        me = bpy.data.meshes.new('f')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('f', me)
        me.materials.append(material(mat))
        bpy.context.scene.collection.objects.link(ob)
