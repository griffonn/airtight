# Painted rooms: a trial

Ten rooms repainted by Nano Banana 3 over the Blender pictures, because the rendered ones feel empty and plastic. One medium
and one large room per type, in their first orientation only. **Not in the game**: a look for the owner to judge.

| File | Is |
|---|---|
| `sheet.jpg` | each room before and after |
| `sheet-by-name.jpg` | the same for four gardens painted from their names (second round) |
| `rotation-test.jpg` | one room turned a quarter, in three ways (third round) |
| `station.jpg` | the first ten put together as on the board, at the board's size, with rendered corridors (the hub is one of them) |
| `sprites/<room>-0.webp` | same size and outline as in `../sprites`, so it could replace that file |
| `sprites/<room>@2x.webp` | twice as large, for zooming in |
| `raw/` | the paintings as they came |
| `rooms.json` | what should be in each room: the part of the prompt to change. Empty: painted from its name |

How: `guide.py` renders the room at twice the size, with and without marks. `paint.py` sends the one with marks to the model,
which keeps walls, doors and marks in place. `finish.py` lays the painting over the guide (it was at most 1.5 px off), cuts it
to the outline and puts the rendered marks back, so numbers and icons are exact. `station.py` puts a station together.

Run `export.ts`, `floors.py` and `signs.cjs` first (see `../README.md`), and `pip install opencv-python-headless`. `finish.py` uses `raw/`;
after a new painting, copy it there from `../build/painted/raw`. `paint.py` needs `GAI_API_KEY` and stops at $1.66 in all (`LIMIT`).

**Second round, by name:** the owner wants each room to have its own features, from its name, within the mood of its type. The prompt
now gives the name as the idea (never to be written in the picture) and a short mood per type (`MOOD` in `paint.py`), and the
guide has no furniture. Each room gets one big thing of its own. Done for four gardens; moods for the other types are written but not tried.
Watch for: the big thing may fill a gap in the room's shape or rise over the back wall. Bent Croquet Hoop took three tries and a
`--note` to lay the hoop low; the prompt now forbids both, but look at every picture before cutting it.

**Third round, futuristic look and rotation:** the prompt now asks that at least half of what is seen is space technology. Tried on
Leaky Rice Paddy only, and it works; the other 13 rooms were painted before that.
The other orientations are painted with the finished first one as reference (`paint.py --t 1,2,3`). **Not solved yet**; a quarter turn gave:

| Try | Outline and doors | Things upright | Cost |
|---|---|---|---|
| Nano Banana 3, with the painting rotated as a map | doors wrong | no: plants and robot on their side or head | $0.08 to $0.10 |
| Nano Banana 2 Lite (`--model lite`), no map | wrong, also for a half turn | yes | $0.035 |
| Nano Banana 3 at 1K (`--model nb3-1k`), no map | right | robot yes, half of the plants no; one icon too many | $0.07 |

Not tried: as reference only the things, cut out on a plain ground, so that there is no room to copy; or a list of them in words.
The turned pictures are not kept as sprites.

Cost: $1.66 in all, counted from the tokens used and listed prices; about $0.07 per picture at 2K.

Open:
- The other orientations: see the third round.
- The `-fit` pictures of round and slanted rooms, the hub and corridors, and small rooms (not tried).
