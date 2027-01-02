"""Renders the layout guides for the painted rooms: each room with its marks and without, at twice the board's size.
  python3 design/rooms/painted/guide.py      (from the repository root; needs what render.py needs, and floors.py and signs.cjs run first)"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(here))
import render as R
import shapes as S

R.U, R.MARGIN = 192, 6
out = f'{R.HERE}/build/painted'
os.makedirs(f'{out}/sprites/depth', exist_ok=True)
jobs = json.load(open(f'{here}/rooms.json'))
R.setup(40)
paint = R.paint
info = {}
for room in json.load(open(f'{R.HERE}/rooms.json')):
    if room['id'] not in jobs:
        continue
    o = room['orientations'][0]
    for kind in ('marked', 'plain'):
        R.paint = paint if kind == 'marked' else lambda *a: None
        R.build(room, o, None)
        info[room['id']] = R.shoot(o, f"{out}/sprites/{room['id']}-{kind}", S.outline(o, room['id']), None)
json.dump(info, open(f'{out}/info.json', 'w'))
