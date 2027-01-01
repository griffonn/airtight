"""Saves all 75 rooms, one collection each, in rooms.blend, to look at or edit in Blender. python3 design/rooms/library.py
The marks on the floor are in it."""
import json, math
import bpy
from mathutils import Matrix, Vector
from render import HERE, build, setup

setup(64)
scene = bpy.context.scene
rooms = json.load(open(f'{HERE}/rooms.json'))
for i, room in enumerate(rooms):
    before = set(bpy.data.objects)
    build(room, room['orientations'][0], None, clear=False)
    col = bpy.data.collections.new(f"{room['type']}: {room['name']}")
    scene.collection.children.link(col)
    shift = Matrix.Translation((i % 15 * 8, -(i // 15) * 8, 0))   # whole texture tiles, so the patterns stay put
    for ob in set(bpy.data.objects) - before:
        ob.matrix_world = shift @ ob.matrix_world
        scene.collection.objects.unlink(ob)
        col.objects.link(ob)
bpy.context.scene.render.image_settings.media_type = 'IMAGE'
bpy.context.scene.render.image_settings.file_format = 'PNG'
scene.render.resolution_x, scene.render.resolution_y = 2400, 1400
scene.camera.data.ortho_scale = 125
scene.camera.matrix_world = Matrix.Translation((58, -18 - 67, 60)) @ Matrix.Rotation(math.radians(48), 4, 'X')
scene.camera.data.clip_end = 400
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=f'{HERE}/rooms.blend', compress=True)
