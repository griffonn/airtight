"""Renders the layout guides for the painted rooms: each room with its marks and without, at twice the board's size.
  python3 design/rooms/painted/guide.py [id | id-t ...]     (from the repository root; needs what render.py needs, and floors.py and signs.cjs run first)"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(here))
import render as R
import shapes as S

R.U, R.MARGIN = 192, 6
out = f'{R.HERE}/build/painted'
os.makedirs(f'{out}/sprites/depth', exist_ok=True)
jobs = json.load(open(f'{here}/rooms.json'))
R.setup(20)
paint = R.paint
info = json.load(open(f'{out}/info.json')) if os.path.exists(f'{out}/info.json') else {}
only = sys.argv[1:] or list(jobs)     # an id is its first orientation, id-1 to id-3 the turned ones


def draw(room, o, key):
    # A room painted from its name starts empty, so that the rendered furniture does not steer it.
    props = dict(R.P)
    if not jobs[room['id']]:
        R.P.update({k: (*v[:4], lambda kit: None, *v[5:]) for k, v in R.P.items()})
    for kind in ('marked', 'plain'):
        R.paint = paint if kind == 'marked' else lambda *a: None
        R.build(room, o, None)
        info[key] = R.shoot(o, f"{out}/sprites/{key}-{kind}", S.outline(o, room['id']), None)
    R.P.update(props)


for room in json.load(open(f'{R.HERE}/rooms.json')):
    for o in room['orientations']:
        key = room['id'] + (f"-{o['t']}" if o['t'] else '')
        if key in only:
            draw(room, o, key)
json.dump(info, open(f'{out}/info.json', 'w'))
