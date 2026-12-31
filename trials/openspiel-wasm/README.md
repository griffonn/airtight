# Trial: OpenSpiel's search in WASM, playing our engine

OpenSpiel's IS-MCTS (C++, Apache 2.0) compiled to WASM. The rules stay in TypeScript: `bridge.cc` calls the engine for
every state. OpenSpiel's source is not changed; `ordered_maps.h` only makes searches repeatable.

| File | Does |
|---|---|
| `bridge.cc` | an OpenSpiel game whose states are handles into a JavaScript pool |
| `games.ts` | Airtight behind that interface, and small matrix games with known answers |
| `search.ts` | loads the WASM, one function: position in, share of visits per action out |
| `guide.ts` | what makes it strong: which moves to consider, how to judge a leaf |
| `bot.ts` | the guided search as a bot; `BEST_TURNS` and `BEST_TAGS` are the settings |
| `match.ts`, `summary.py`, `rooms.py` | the search against the greedy bots; win share; where its 5 and 1 go |
| `check.ts` | correctness, hidden information, speed |
| `play.ts`, `selfplay.ts`, `report.py` | the unguided search: all moves, random playouts to the end |

Secret tags: whoever is thinking tags first inside the search, and nobody's position key contains tags that are not
revealed yet, so no player in the search reacts to them. Pass the position from before anyone tagged.

## Build
Used here: Emscripten 7.0.5, and the `open_spiel` 2.0.2 wheel, which contains the C++ source.

    pip download --no-deps open_spiel==2.0.2 && unzip open_spiel-*.whl -d wheel
    ./build.sh wheel build && node check.ts "$PWD/build" && node play.ts "$PWD/build" greedy 1000 0.7 0 5

## What the search does (2 players, 2026-12-31)
Still OpenSpiel's IS-MCTS and no change to the C++. `guide.ts` changes what it is given:

- **Leaves:** the round is finished and one more played (random tags), each turn "best room in its best spot or
  scavenge, maybe one tube" by the position estimate. Then `tanh(lead in estimated points / 15)`. If play reaches the
  last round it is played out. Placements are cached per station, so this costs little.
- **Moves:** per room the 2 best placements by the estimate, the 3 best tubes, scavenge, end. All 120 tag orders.
- **Budget:** 600 simulations per turn action, 2,400 per tag order, c = 0.2, take the most visited.

    ./build.sh wheel build && node check.ts "$PWD/build"
    node match.ts "$PWD/build" out.jsonl oldest 30001000 80                      # the full search
    node match.ts "$PWD/build" out.jsonl oldest 30001000 80 '{"turns":"balanced"}'  # search the tags only
    python3 summary.py out.jsonl && python3 rooms.py out.jsonl

## Results
Each deal from both seats; standard errors over deals; margin in points. Fair is .50.
About 55 ms per turn action and 230 ms per tag order (4 shared cores).

| Search (all seats' rules: default) | Against | Deals | Win share | Margin |
|---|---|---|---|---|
| full | `balanced` | 80 | .86±.03 | +12.2±0.9 |
| full | `oldest` | 80 | .88±.03 | +13.1±0.9 |
| full | `deny` | 80 | .87±.03 | +10.5±0.9 |
| full, a quarter of the simulations | `balanced` | 80 | .76±.03 | +8.3±0.8 |
| full, four times the simulations | `balanced` | 30 | .95±.03 | +15.1±1.3 |
| tags only, greedy turns | `oldest` | 200 | .81±.02 | +8.6±0.6 |
| tags only, greedy turns | `balanced` | 100 | .71±.03 | +4.4±0.8 |
| turns only, `oldest` tags | `oldest` | 100 | .60±.03 | +3.0±0.7 |

For comparison, greedy against `oldest` (2,000 deals): `balanced` .51±.01, `exploit-oldest` (knows the habit) .83±.01.

Checked on 102 other deals (seeds 41,000,000 up): tags only against `oldest` .82±.03, +9.0±0.7.

**So the habit "5 on the oldest room" can be punished**: by better tagging with no better turn play, even without
knowing the habit. `balanced` breaking even with it was a weakness of `balanced`, not proof that tagging is easy.

Where the 5 and the 1 go (five rooms of unequal age; "wanted" = the room the rival would gain most from, by the
estimate; chance in brackets):

| Tags only, against | 5 on the oldest | 5 on wanted | 5 on neither | 1 on the oldest | 1 on wanted |
|---|---|---|---|---|---|
| `oldest` (2,752 decisions) | 52% (38) | 37% (20) | 28% (48) | 27% (38) | 12% (20) |
| `balanced` (1,360) | 42% (32) | 37% (20) | 36% (54) | 23% (32) | 12% (20) |

It does not know who it plays; what differs between the rows comes only from the positions that arise.

### What mattered (100 deals against `balanced` each, seeds 30,000,000 up, one change at a time, ±.04 on differences)
- One more round at the leaf: +.13. Two more: no better (60 deals).
- Judging at once instead of finishing the round: -.09. (Tag orders cannot be judged at once: all look alike.)
- All 120 tag orders below the root rather than the 20 places of the 5 and 1: +.06. At the root only those 20: -.07.
- Placements per room: 1 or 2 alike; 4 or all -.08.
- c of 0.05, 0.2, 0.7: no difference seen.
- Drawing tags from the visit shares instead of the most visited: -.23. The shares are close to even.
- The first trial's way (all moves, random playouts, c 0.7, tags drawn from shares) lost all 12 games, by 32 points.

### Limits
- Not optimal play: four times the simulations is still stronger. These are lower bounds on what a good player can do.
- Opponents are greedy and do not adapt. The search's tags are the most visited, so someone who studied it could
  predict them; nothing here says what good mixed tagging looks like.
- Self-play of this setting: `selfplay.ts <build> 2 600 2400 guided <first deal> <deals>`, then `report.py`.
