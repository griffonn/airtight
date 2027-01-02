"""The door that every room has at each hatch."""
import math
import bmesh
from kit import Kit
import shapes as S


def hatch(h, k):
    """A sealed sliding door standing on the floor, flush with the cell edge: two of them meet face to face.
    Two dark leaves with a slanted, glowing seam, in a slim white portal with a light bar above."""
    x, y = S.hatch_mid(h)
    # Local -Y is the inside of the room; nothing may lie beyond y = 0.
    q = Kit(k.type, x, y, {0: 0, 1: -math.pi / 2, 2: math.pi, 3: math.pi / 2}[h[2]])
    outer = [(.33, 0), (.33, .5), (.25, .6), (-.25, .6), (-.33, .5), (-.33, 0)]
    inner = [(.255, 0), (.255, .44), (.2, .5), (-.2, .5), (-.255, .44), (-.255, 0)]
    portal(q, outer, inner)
    y0, y1 = -.1, -.045                                   # the leaves, set back from both faces
    prism(q, [(-.26, 0), (-.26, .45), (-.2, .51), (.2, .51), (.26, .45), (.26, 0)], y0 + .012, y1 - .012, 'seam')
    left = [(-.255, 0), (-.255, .44), (-.2, .5), (.035, .5), (.035, .33), (-.055, .2), (-.055, 0)]
    for side in (1, -1):                                  # the right leaf is the left one turned to interlock
        leaf = left if side > 0 else [(.255, 0), (-.037, 0), (-.037, .194), (.053, .324), (.053, .5), (.2, .5), (.255, .44)]
        prism(q, leaf, y0, y1, 'door', .008)
    for face, out in ((y0, -1), (y1, 1)):                 # inside and outside look alike
        for sx in (-1, 1):
            q.box(sx * .155, face + out * .004, .07, .1, .012, .1, 'door2', .006)        # recessed-looking panels
            q.box(sx * .155, face + out * .004, .36, .1, .012, .07, 'door2', .006)
    for face in (-.146, -.004):
        q.box(0, face, .535, .3, .008, .03, 'seam', 0)    # light bar over the door
    q.box(0, -.075, .592, .34, .05, .012, 'seam', .003)   # and on top, where side doors are seen from
    q.box(0, -.2, 0, .5, .11, .012, 'door', .004)         # threshold
    q.box(0, -.2, .004, .4, .03, .013, 'seam', 0)


def prism(q, outline, y0, y1, mat, bevel=0):
    bm = bmesh.new()
    a, b = ([bm.verts.new((x, y, z)) for x, z in outline] for y in (y0, y1))
    bm.faces.new(a); bm.faces.new(b)
    for i in range(len(a)):
        bm.faces.new((a[i - 1], a[i], b[i], b[i - 1]))
    if bevel:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=.7, affect='EDGES')
    q.add(bm, mat)


def portal(q, outer, inner):
    """The frame, narrower towards the room. Beside the opening its outer face leans back a hair, off the wall's face."""
    bm = bmesh.new()
    slim = [(x * .94, z * .965) for x, z in outer]
    wide = [(x * 1.08, z * 1.07) for x, z in inner]
    loops = [[bm.verts.new((x, y, z)) for x, z in line] for line, y in
             ((outer, -.004), (wide, 0), (inner, -.02), (inner, -.125), (wide, -.15), (slim, -.15), (outer, -.11))]
    for A, B in zip(loops, loops[1:] + loops[:1]):
        for i in range(5):
            bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    for end in (0, 5):
        bm.faces.new([loop[end] for loop in loops])
    q.add(bm, 'hatch')
