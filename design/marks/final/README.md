# The chosen marks

The current set, picked by the owner on 2027-01-01. Overview: `sheet.png`. Not yet used by the browser UI.

- Room type icons and colours: `../types/`, `../palette.json`.
- Textures: `../nanobanana/textures/` was the recommendation; **the owner has not chosen yet** (`../blender/textures/` is
  the other attempt).
- Sealing bonuses (`seal-*`), `bounty`, `demand`, `contract`: drawn with Nano Banana 3, 256×256 PNG.
- `link-plus1…3`: points for each room connected by hatch. `touch-plus1…3`, `touch-minus1…2`: points for each room
  sharing a wall. Written by `neighbours.py`, one file per value the deck uses. The two separate rectangles for a shared
  wall are the owner's choice.
- The neighbour marks carry their number, by the owner's request; the other marks have no text.
- The type icons of the rooms that count go beside a neighbour mark.

"Tube" in the rules and the UI means a corridor in the story; `seal-corridor` is the free one. The names in code and
rules are unchanged.

`../bonus/`, `../textures/`, `../nanobanana/` and `../blender/` are earlier attempts.
