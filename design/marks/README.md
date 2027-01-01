# Marks: type colours, icons, textures, bonus and penalty marks

Flat SVG, no text. Not yet used by the browser UI (`src/web/` still has its placeholder colours). Overview: `sheet.png`.

| Type | Fill | Ink | Icon | Texture |
|---|---|---|---|---|
| Quarters | `#738ce8` | `#111a45` | bed | patched quilt |
| Garden | `#43bd78` | `#06311b` | sprout in a tray | leaves over feed hoses |
| Tank | `#b0f0e2` | `#0c4844` | drop | sloshing waves, riveted strap |
| Engine | `#e4622c` | `#2e0d02` | rocket | flaking hazard paint, bolted plates |
| Reactor | `#dcc0f6` | `#3a1a63` | trefoil | containment cells |

- `palette.json`: the colours. Label text `#0a0f1a` has at least 4.5:1 contrast on every fill.
- `types/`: one icon per type, 24×24, in the ink colour.
- `textures/`: one seamless 96×96 tile per type (2×2 board cells). Scale evenly.
- `bonus/`: 12 marks; what each means is in `bonus/meanings.json`. Numbers and type icons go beside them.

## Limits
- Readability was judged from renders and by model reviewers given shuffled, unnamed icons. No person has tested them.
- Objects are recognised; rule ideas (link or touch, bounty, distance to the hub) are not guessable cold and need a legend
  or tooltip.
- Use the marks at 16 px or more; below that, link, touch penalty, tube and coins lose detail.
- The garden fill is close to the UI's "good" green (`#7bd88f`, met hatches): check on the real board.
- The red cross of `blocked-hatch` can look like a close button: keep it off anything clickable.
