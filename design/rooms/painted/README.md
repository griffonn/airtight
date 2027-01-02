# Painted rooms: half done, not in the game

**Paused by the owner.** The plan: every room, the hub and the corridors painted by Nano Banana 3 over plans rendered in Blender,
because the Blender pictures (`../sprites`, still in the game) feel empty and plastic to the owner.

Done: 41 of 75 rooms have a painting in `raw/` (all quarters, all gardens, 11 tanks). Only the quarters and a few gardens were looked
at, and Coffin Bunk was painted again after a bad first try and not looked at since.
To do: the other 34 rooms, the hub and 3 corridors (about $3); look at all; run `finish.py`, which makes `board/`; then point
`src/web/art/choose.ts`, `src/web/art/pictures.ts` and `test/web/pictures.test.ts` from `design/rooms/sprites` to
`design/rooms/painted/board`. This was typechecked, but not yet tried in the game or checked for seams with `compose.py`.
Spent so far: about $4.25 in all, and perhaps a few calls that were running when it stopped.

| File | Is |
|---|---|
| `board/<room>-<t>.webp`, `-fit.webp`, `board/depth/`, `board/sprites.json` | what the game is to load, made by `finish.py` (not in the repository yet); same format as in `../README.md` |
| `raw/<room>.webp` | the painting as it came: the only part that costs money to make again |
| `sheets/` | overviews per type, as far as done |
| `sprites/`, `sheet.jpg`, `sheet-by-name.jpg`, `station.jpg` | the earlier trials, before the futuristic look |
| `wishes.json` | extra words in the prompt for single rooms |
| `rotation-test.jpg` | the trial of painting the other orientations |

## What the owner decided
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
