"""Shared Blender helpers. Run the scripts with a Python that has `bpy` (pip install bpy numpy pillow shapely)."""
import json
import math
import tempfile
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PALETTE = json.loads((HERE.parent / "palette.json").read_text())


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def lin(h):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb(h))


def shade(h, f):
    """f>0 mixes towards white, f<0 towards black; returns a hex colour."""
    t = 1.0 if f > 0 else 0.0
    return "#%02x%02x%02x" % tuple(round(255 * (c + (t - c) * abs(f))) for c in rgb(h))


def reset(res, samples, transparent=False, world=0.4, seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.seed = seed
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.85, 0.89, 1.0, 1)
    bg.inputs["Strength"].default_value = world


def sun(direction, energy, angle=25, color=(1, 0.97, 0.92)):
    """direction: vector pointing from the scene towards the light."""
    d = bpy.data.lights.new("sun", "SUN")
    d.energy, d.angle, d.color = energy, math.radians(angle), color
    o = bpy.data.objects.new("sun", d)
    o.rotation_euler = Vector(direction).normalized().to_track_quat("Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)


def camera(ortho, tilt=0.0, dist=20):
    """Orthographic camera looking down -Z; tilt (degrees) swings it towards -Y."""
    d = bpy.data.cameras.new("cam")
    d.type, d.ortho_scale = "ORTHO", ortho
    o = bpy.data.objects.new("cam", d)
    t = math.radians(tilt)
    o.location = (0, -dist * math.sin(t), dist * math.cos(t))
    o.rotation_euler = (t, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def mat(color, rough=0.5, metal=0.0, coat=0.0, emit=0.0, emit_color=None):
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*lin(color), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = 0.08
    if emit:
        p.inputs["Emission Color"].default_value = (*lin(emit_color or color), 1)
        p.inputs["Emission Strength"].default_value = emit
    return m


def mottled(color, dark, scale, lo=0.45, hi=0.65, rough=0.5, metal=0.0, offset=0.0):
    """Noise blotches in object space, so linked copies of a mesh stay identical (seamless tiling)."""
    m = mat(color, rough, metal)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (offset, offset * 1.7, 0)
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 4
    rp = nt.nodes.new("ShaderNodeValToRGB")
    e = rp.color_ramp.elements
    e[0].position, e[0].color = lo, (*lin(color), 1)
    e[1].position, e[1].color = hi, (*lin(dark), 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], rp.inputs["Fac"])
    nt.links.new(rp.outputs["Color"], p.inputs["Base Color"])
    return m


def obj(name, mesh, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = bpy.data.objects.new(name, mesh)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if material:
        mesh.materials.clear()
        mesh.materials.append(material)
    bpy.context.scene.collection.objects.link(o)
    return o


def mesh(verts, faces, material, smooth=True, **kw):
    me = bpy.data.meshes.new("m")
    me.from_pydata(verts, [], faces)
    if smooth:
        me.shade_smooth()
    return obj("m", me, material, **kw)


def _bm(fill, material, smooth, **kw):
    bm = bmesh.new()
    fill(bm)
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    return obj("m", me, material, **kw)


def bevel(o, width, segments=3):
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.limit_method = width, segments, "ANGLE"
    return o


def box(size, material, loc, bev=0.05, rot=(0, 0, 0)):
    o = _bm(lambda bm: bmesh.ops.create_cube(bm, size=1), material, True, loc=loc, rot=rot)
    o.data.transform(__import__("mathutils").Matrix.Diagonal((*size, 1)))
    o.data.set_sharp_from_angle(angle=math.radians(40))  # also without bevel: else normals blend round corners
    if bev:
        bevel(o, bev)
    return o


def sphere(r, material, loc, scale=(1, 1, 1), sub=3):
    return _bm(lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r), material, True,
               loc=loc, scale=scale)


def cyl(r, depth, material, loc, rot=(0, 0, 0), bev=0.03, seg=48, r2=None):
    o = _bm(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r,
                                             radius2=r if r2 is None else r2, depth=depth),
            material, True, loc=loc, rot=rot)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    if bev:
        bevel(o, bev)
    return o


def torus(R, r, material, loc, rot=(0, 0, 0), seg=64, sub=16):
    verts, faces = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(sub):
            b = 2 * math.pi * j / sub
            k = R + r * math.cos(b)
            verts.append((k * math.cos(a), k * math.sin(a), r * math.sin(b)))
    for i in range(seg):
        for j in range(sub):
            n, m = (i + 1) % seg, (j + 1) % sub
            faces.append((i * sub + j, n * sub + j, n * sub + m, i * sub + m))
    return mesh(verts, faces, material, loc=loc, rot=rot)


def tube(points, r, material, cyclic=False, loc=(0, 0, 0)):
    cu = bpy.data.curves.new("t", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r, 6, True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points):
        p.co = (*q, 1)
    sp.use_cyclic_u = cyclic
    return obj("t", cu, material, loc=loc)


def render(path=None):
    """Render to a file, or return an RGB(A) float array in 0..1."""
    import numpy as np
    from PIL import Image

    sc = bpy.context.scene
    with tempfile.TemporaryDirectory() as d:
        sc.render.filepath = str(Path(d) / "r.png")
        bpy.ops.render.render(write_still=True)
        img = np.asarray(Image.open(sc.render.filepath)).astype("float32") / 255
    if path:
        Image.fromarray((img * 255).round().astype("uint8")).save(path, optimize=True)
    return img
