"""Checks the plans of all rooms: python3 design/rooms/check.py
The fit picture fills exactly the room's own cells. The relaxed one only leaves them, or draws back from an edge, where
`needs` says so. Every hatch is flush with its cell edge, and its passage opens into the room."""
import json, os, sys
from shapely.geometry import LineString, box
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shapes as S

here = os.path.dirname(os.path.abspath(__file__))
n = relaxed = hatches = 0
for room in json.load(open(f'{here}/rooms.json')) + json.load(open(f'{here}/hull.json')):
    for o in room['orientations']:
        who, cells = (room['id'], o['t']), S.cells_of(o)
        needs = S.needs(o, room['id'])
        assert not set(needs) & {tuple(c) for c in o['cells']}, who
        for fit in ([True, False] if needs else [False]):
            poly = S.outline(o, room['id'], fit)
            assert poly.is_valid and poly.geom_type == 'Polygon' and not poly.interiors, who
            assert not S.nicks(poly), (who, 'a slit in the wall', S.nicks(poly))
            assert poly.buffer(-S.T).geom_type == 'Polygon', (who, 'room in two parts')
            if fit or not needs:
                assert poly.symmetric_difference(cells).area < .03, (who, 'is not its cells', poly.symmetric_difference(cells).area)
            over = poly.difference(unary_union([cells] + [box(x, y, x + 1, y + 1) for x, y in needs]))
            assert over.area < 4e-3, (who, 'overlaps a cell it does not ask for', over.area)
            for h in o['hatches']:
                x, y = S.hatch_mid(h)
                dx, dy = S.DIRS[h[2]]
                sill = LineString([(x - dy * .33, y - dx * .33), (x + dy * .33, y + dx * .33)])
                assert sill.difference(poly.exterior.buffer(.013)).length < 1e-3, (who, h, 'door not flush with the wall')
                edge = LineString([(x - dy * .5, y - dx * .5), (x + dy * .5, y + dx * .5)])
                assert edge.difference(poly.exterior.buffer(.013)).length < .02, (who, h, 'the wall leaves the cell edge beside a door')
                way = LineString([(x - dx * .01, y - dy * .01), (x - dx * .5, y - dy * .5)]).buffer(.27, cap_style=2)
                assert way.difference(poly).area < .005, (who, h, 'passage blocked', way.difference(poly).area)
                hatches += 1
            n += 1
        relaxed += bool(needs)
print(f'{n} plans ({relaxed} relaxed ones with a fit twin), {hatches} hatches: closed, flush, no cell taken unasked')
