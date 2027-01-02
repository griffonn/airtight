# Painted rooms: a trial

Ten rooms repainted by Nano Banana 3 over the Blender pictures, because the rendered ones feel empty and plastic. One medium
and one large room per type, in their first orientation only. **Not in the game**: a look for the owner to judge.

| File | Is |
|---|---|
| `sheet.jpg` | each room before and after |
| `station.jpg` | all ten put together as on the board, at the board's size, with rendered corridors (the hub is one of them) |
| `sprites/<room>-0.webp` | same size and outline as in `../sprites`, so it could replace that file |
| `sprites/<room>@2x.webp` | twice as large, for zooming in |
| `raw/` | the paintings as they came |
| `rooms.json` | what should be in each room: the part of the prompt to change. The room's name itself is not in the prompt |

How: `guide.py` renders the room at twice the size, with and without marks. `paint.py` sends the one with marks to the model,
which keeps walls, doors and marks in place. `finish.py` lays the painting over the guide (it was at most 1.5 px off), cuts it
to the outline and puts the rendered marks back, so numbers and icons are exact. `station.py` puts a station together.

Run `export.ts`, `floors.py` and `signs.cjs` first (see `../README.md`), and `pip install opencv-python-headless`. `finish.py` uses `raw/`;
after a new painting, copy it there from `../build/painted/raw`. `paint.py` needs `GAI_API_KEY` and stops at $1.25 in all.

Cost: $0.71 for ten pictures at 2K, $0.07 each, counted from the tokens used and listed prices. Every first try was usable.

Open:
- The other orientations. Painted separately, a room would have other things in it after turning.
- The `-fit` pictures of round and slanted rooms, the hub and corridors, and small rooms (not tried).
