# Marks: type colours, type icons, textures, bonus and penalty icons

Chosen by the owner on 2027-01-01, one design per item. Overview: `sheet.png`. **Not yet used by the browser UI**, which
still has its placeholder colours.

| Type | Fill | Ink | Icon | Texture |
|---|---|---|---|---|
| Quarters | `#738ce8` | `#111a45` | bed | patched bunk quilt |
| Garden | `#43bd78` | `#06311b` | sprout in a tray | hydroponics deck with net pots |
| Tank | `#b0f0e2` | `#0c4844` | drop | sloshing water |
| Engine | `#e4622c` | `#2e0d02` | rocket | battered plates, vent, hazard paint |
| Reactor | `#dcc0f6` | `#3a1a63` | trefoil | hexagonal containment cells |

- `palette.json`: the colours. `types/`: one SVG icon per type.
- `textures/`: one 512×512 PNG tile per type, made with Nano Banana 3, then shifted to the palette colour. Shown as 2×2
  board cells (96 px); scale evenly.
- `icons/`: bonus and penalty marks; meanings in `icons/meanings.json`.
  - The PNGs (256×256) were drawn with Nano Banana 3; `seal-corridor` is the corridor the story has where the rules say
    "tube".
  - `link-*` (joined by hatch) and `touch-*` (two separate rectangles for a shared wall, the owner's choice) carry their
    points; `neighbours.py` writes them, one file per value the deck uses. The type icons that count go beside them.
  - `blocked-hatch.svg` is hand-written.

## Limits
- No person has tested readability. Rule ideas (distance to the hub, bounty, shared wall) need a legend or tooltip.
- Show the neighbour marks at 20 px or more: their numbers are small at 16 px.
- Two separate rectangles can be read as "not touching": say "shares a wall" in the tooltip.
