# Painted rooms, seen from straight above: in the game, all but the triangles

**The owner's idea (`top-rooms.jpg`, `top-station-9.jpg`, `top-station-11.jpg`): see every room from straight above, with all walls leaning outwards.**
The top of a wall lies on the room's outline and the floor is smaller, so nothing covers a neighbour, no depth pictures are needed,
and a painting can be turned without looking wrong. The marks are put on afterwards, so they stay upright in turned rooms.
**Points and type are one badge, always in the top left** (the owner's wish): as near to the corner as doors and slanted walls allow. The
bonus or penalty lies near the middle. Checked for all 270 pictures: all marks fit; in two tiny rooms they cover a bit of a door.

**The 11 triangles: new cells and doors proposed, waits for the owner's yes (`triangles/triangles.png`).** Rejected by the owner: triangles with
docking tubes and soft, rounded shapes ("I prefer straight lines"). Proposed:
- every slant is 45 degrees and cuts cells exactly in half; doors only on straight walls. Doors on slants were tried: with only slanted doors
  to meet, too few connect (56% of triangles airtight, 92% without them, in a simple simulation), else they need a connector like the tubes;
- a room owns every cell it touches, so one picture per room is enough; the free half of a cut cell can be used only by the opposite half of
  another slanted room. Slants touch but never connect. A grey plate fills a half closed in by walls;
- 7 pointed triangles, 1 with a blunt tip (Tapered Regret), and Nose Cone, Funnel and Doorstop as other straight shapes.
- Greedy bot in a patched copy of the engine: these rooms airtight 75% (today 73%), scores and length about the same. Cupola then gets 5
  points, not 4; Pyramid is weak (-1.0 with 4 players, -2.0 with 2), as today, and may deserve 7. The search bot's run is under way
  (see `docs/HANDOFF.md`).
- `triangles/rooms.ts.txt`: the exact rooms; `patch.py`: the change to the engine copy (both as the agent left them, a guide, not finished code).
  Also needed: the test reference model, the search bot's shortcuts, the board's placement and preview, the deck checks.
- Porch, Wedge, Two-Stroke, Regret and Doorstop are not symmetrical: mirrored placements flip the painting, so no lettering in them.

- `top.py` draws the plans, all in a few seconds, without Blender. `paint.py` paints over them (about $0.06 each) into `top/`.
  `check.py` finds paintings that moved a wall or door or filled empty space; look at all of them too. `station.py sheet 9 11` makes the
  overview and two stations; `game.py` uses its `cut` and `marks`. `cut` takes the top edge of the
  walls from the plan, so all walls join alike, and the nozzles too where the painting has no flame.
- Done: the hub, 3 corridors and all 64 rooms that are not triangles. Cracked Cupola is an old trial in a shape that goes away.
  Five were painted twice, with a wish in `wishes.json`. The 11 triangles wait for their shapes.
- To paint or change a room (from the repository root; needs `pip install shapely pillow opencv-python-headless`):
```
node design/rooms/export.ts && node design/rooms/signs.cjs      # once, and after changes of the deck
python3 design/rooms/painted/top.py <id>                        # the plan
GAI_API_KEY=... python3 design/rooms/painted/paint.py <id>      # paid, about $0.06; extra words for a room go in wishes.json
python3 design/rooms/painted/check.py <id>                      # and look at it
python3 design/rooms/painted/game.py <id>                       # the game's pictures
```
- **Doors are openings in the wall** (`doors-before-after.jpg`): they narrow as the wall leans, and a cyan strip in the wall's top edge shows them
  from afar. The first ones were plates drawn over the wall, and the owner found them stuck on. All 68 paintings have the new doors:
  `retouch.py` put them into the finished paintings and had only the doors painted in. Three rooms were changed a little more, so that the big
  thing does not cover a door (Gold Foil Drum, Algae Horseshoe) and no window looks like a door (Split-Level Sublet). Look for both after painting.
- `game.py` makes the game's pictures: `../sprites/` and `../sprites.json`, all orientations with upright marks, in under a minute. Run it after any change
  of a painting, points or icons (`signs.cjs` first). Painted rooms have no depth picture; `src/web/art/pictures.ts` treats them as flat.
  Round rooms also get a `-fit` picture that follows their cells, for close neighbours: its new walls come from the plan, so now and then a
  thing is cut at a corner.
- Left: the 11 triangles still show their rendered pictures, seen from an angle with high walls. When they are painted: remove
  `sprites/depth/`, the depth in `pictures.ts` and its check in `test/web/pictures.test.ts`.
- Spent so far: about $12.68 in all, and perhaps a few calls that were cut off. The owner agreed to $13.50, which is
  `LIMIT` in `paint.py`. **The costs are counted in `../build/painted/costs.jsonl`, which is not in the repository: in a fresh copy the count starts
  at 0**, so lower `LIMIT` to what is left first.

Everything below is about the **earlier, slanted view**: 41 paintings in `raw/`, plans by `guide.py`, pictures by `finish.py`. It can go
now (ask the owner first: the paintings cost money). `paint.py` no longer paints it, and the commands below no longer work.

| File | Is |
|---|---|
| `board/<room>-<t>.webp`, `-fit.webp`, `board/depth/`, `board/sprites.json` | what `finish.py` made for the game (not in the repository); same format as in `../README.md` |
| `raw/<room>.webp` | the painting as it came: the only part that costs money to make again |
| `sheets/` | overviews per type, as far as done |
| `sprites/`, `sheet.jpg`, `sheet-by-name.jpg`, `station.jpg` | the earlier trials, before the futuristic look |
| `wishes.json` | extra words in the prompt for single rooms |
| `rotation-test.jpg` | the trial of painting the other orientations |

## What the owner decided (also holds for the new view, except the marks: they are upright now)
- A hand-painted look (gouache and ink), full of things. **Each room has its own features, from its name**, within the mood of its type.
- Unmistakably a space station of the future, also where the name is homely.
- **For now one painting per room, turned as it is**, marks included, so a turned room shows its number sideways or upside down.
  To be reconsidered later: painting the turned rooms did not work well enough (below).

## How
1. `guide.py` renders each empty room with doors and marks, in its first orientation, at twice the board's size.
2. `paint.py` sends that plan to the model with the prompt: the style, the room's name as the idea, and a mood per type (`MOOD`).
   It keeps walls, doors and marks where they are. Needs `GAI_API_KEY`, and stops at `LIMIT` dollars.
3. `finish.py` lays the painting over the plan, cuts it to the outline, puts the rendered marks back (so numbers and icons are
   exact) and turns it. It reports paintings that moved a wall or door with LOOK; **look at the sheets too**.

Turning also turns how far walls rise (the depth), so turned rooms overlap their neighbours rightly. Rooms with round or slanted
walls need a second picture that follows the cells (`-fit`, when neighbours are close): the same painting, with the new walls taken
from the plan in the painting's colours. A big thing in the middle can be cut by such a wall.

To change a room: put a wish in `wishes.json` if needed, then
```
node design/rooms/export.ts && python3 design/rooms/floors.py && node design/rooms/signs.cjs     # once; see ../README.md
python3 design/rooms/painted/guide.py <id>          # about 5 to 20 s per picture
python3 design/rooms/painted/paint.py <id>          # paid, about $0.07
python3 design/rooms/painted/finish.py <id>
node design/rooms/stations.ts && python3 design/rooms/compose.py --sprites design/rooms/painted/board --meta design/rooms/painted/board/sprites.json --draw 4,13
```
After a change of points or icons only, `guide.py` and `finish.py` are enough: the marks are put on afterwards.
Also needed: `pip install opencv-python-headless`.

## Painting the turned rooms: tried, not solved
A quarter turn of Leaky Rice Paddy, with its finished painting as reference (`rotation-test.jpg`):

| Try | Outline and doors | Things upright | Cost |
|---|---|---|---|
| Nano Banana 3, with the painting rotated as a map | doors wrong | no | $0.08 to $0.10 |
| Nano Banana 2 Lite, no map | wrong | yes | $0.035 |
| Nano Banana 3 at 1K, no map | right | robot yes, half of the plants no; one icon too many | $0.07 |

Not tried: as reference only the things, cut out on a plain ground, so that there is no room to copy.
