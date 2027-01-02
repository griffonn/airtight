"""Renders the plans that are painted over: every room, the hub and the corridors, empty but with marks, at twice the board's size.
Rooms with round or slanted walls also get the plan that follows their cells exactly (-fit).
  python3 design/rooms/painted/guide.py [--part 0/3] [id ...]      (from the repository root; needs what render.py needs, and
export.ts, floors.py and signs.cjs run first)
Writes build/painted/guides/<id>[-fit].webp, depth/ and <id>[-fit].json (size, origin and where the marks are)."""
import argparse, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(here))
import render as R
import shapes as S

R.U, R.MARGIN = 192, 6
ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='*'); ap.add_argument('--part', default='0/1')
arg = ap.parse_args()
out = f'{R.HERE}/build/painted/guides'
os.makedirs(f'{out}/depth', exist_ok=True)
R.setup(12)
R.P.update({k: (*v[:4], lambda kit: None, *v[5:]) for k, v in R.P.items()})          # no furniture: it would steer the painting
part, parts = map(int, arg.part.split('/'))
rooms = json.load(open(f'{R.HERE}/rooms.json')) + json.load(open(f'{R.HERE}/hull.json'))
jobs = [(r, fit) for r in rooms for fit in ([False, True] if S.needs(r['orientations'][0], r['id']) else [False])
        if not arg.ids or r['id'] in arg.ids]
for room, fit in jobs[part::parts]:
    name = room['id'] + ('-fit' if fit else '')
    if os.path.exists(f'{out}/{name}.json') and not arg.ids:
        continue
    o = room['orientations'][0]
    _, marks = R.build(room, o, None, fit=fit)
    path = f'{out}/{name}'
    # shoot() puts the depth beside "sprites/": name the folder so, then move it.
    os.makedirs(f'{out}/sprites/depth', exist_ok=True)
    info = R.shoot(o, f'{out}/sprites/{name}', S.outline(o, room['id'], fit), marks)
    os.replace(f'{out}/sprites/{name}.webp', f'{path}.webp')
    os.replace(f'{out}/sprites/depth/{name}.png', f'{out}/depth/{name}.png')
    info['marks'] = [[sign, x, y, w, R.aspect(sign)] for sign, x, y, w in marks]
    json.dump(info, open(f'{path}.json', 'w'))
