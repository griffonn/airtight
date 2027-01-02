# Rooms: pictures made in Blender

**Only the 11 triangles in the game are still rendered as described here.** All other pictures are paintings, made by `painted/game.py`
(see `painted/README.md`). `render.py` and `index.py` without `--only` would put the rendered ones back, and `compose.py` needs depth pictures.

Each of the 75 rooms in every orientation that looks different (270), plus the hub and the three corridors (11), which were
added to test whole stations. The same picture serves the shelf and the board. The browser UI uses them (`src/web/art/`).
Overviews: `sheets/`.

| File | Is |
|---|---|
| `sprites/<room>-<t>.webp` | the picture; `t` is the engine's orientation (the lowest one that looks the same) |
| `sprites/<room>-<t>-fit.webp` | for the 98 pictures with round or slanted walls: the same room following its cells exactly |
| `sprites/depth/` | per picture, how near each pixel is: 30 × (y + height + 1), in cells; 0 is empty |
| `sprites.json` | per picture its size, `originX`, `originY` (the pixel of the room's top-left corner on the floor) and `needs` |
| `rooms.blend` | all rooms in their first orientation, to look at or edit. The pictures do not come from it |
| `sheets/` | overviews per type, and `station-*.jpg`: stations from bot games |

## What the owner decided
- Seen straight on, from the front and well above (63 degrees); not turned by 45 degrees. The floor is drawn square, so it fits a flat grid.
- Walls plain and matt in the type's colour; floors a realistic material per type (carpet tiles, drainage deck, pool tiles,
  tread plate, hexagonal plates), not the textures of `design/marks`. Doors are sliding doors, no wheels. Some fitting furniture, not too much. Walls on every side.
- All marks are painted on the floor, plain and minimal: crisp edges, no outline, no wear; the floor's relief and seams show. Printed points top left, type top
  right, bonus (green) or penalty (pink) plate in the middle, or beside it where a door is in the way. Doors, mats and
  furniture may cover the rims, not the number or icon. All keep to the part of the room that a room in front cannot hide.
  The sealing bonus is not shown.
- Round and triangular rooms are relaxed: they use the whole room, with corners cut straight for hatches; octagons, not
  ellipses. No ground plate shows around them.
- Hatches stand flat on the floor. Connections fit exactly: no overlaps, no empty space.

## Using them on the board
- A cell is 96 × 96 px. A wall rises over the cells behind it (0.33 cells), so a picture is taller than its cells.
- **Relaxed or fit:** a round or slanted wall bulges into free cells. Show the relaxed picture on the shelf, and on the board
  while nobody uses the cells in `needs` (x, y from the room's corner). A cell is used if a piece is in it, it is the
  exhaust of an engine, a hatch faces it, or another relaxed room needs it. Else show the `-fit` picture, which has the same
  interior. `choose` in `compose.py` does this.
- **Order:** rooms interlock, so whole pictures drawn one after the other are not always right. Per pixel, show the one with
  the highest depth + 30 × (y of the room's corner). `compose.py` does this.
- Doors are always drawn closed. Engine bells, one per exhaust cell, reach 0.36 cells into the cells that stay empty.
- Furniture may stand elsewhere in another orientation, so that it hides no mark and no wall hides it.

## Making them again
`pip install bpy shapely pillow numpy OpenEXR`, and Playwright for the badges. From the repository root:
```
node design/rooms/export.ts                 # the deck -> rooms.json, hull.json
python3 design/rooms/floors.py              # floor materials
node design/rooms/signs.cjs                 # badges from design/marks
python3 design/rooms/check.py               # plans: cells, hatches
python3 design/rooms/render.py --part 0/4   # and 1/4, 2/4, 3/4 at the same time; --only <room> --t 0 for one picture
python3 design/rooms/index.py               # sprites.json and sheets; entries not in build/ are kept
node design/rooms/stations.ts && python3 design/rooms/compose.py   # seams in stations from bot games
python3 design/rooms/library.py             # rooms.blend
```
Furniture is in `props.py` (the list per room at its end), plans in `shapes.py`, doors in `hatches.py`, floors in `floors.py`,
other materials in `kit.py`.
After a change of points, icons or shapes in the deck, make the pictures again.
For a few changed rooms, render only those (`render.py --only <id>,<id>`) and then run `index.py`.
