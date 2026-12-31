# Trial: OpenSpiel's search in WASM, playing our engine

OpenSpiel's IS-MCTS (C++, Apache 2.0) compiled to WASM. The rules stay in TypeScript: `bridge.cc` calls the engine for
every state. OpenSpiel's source is not changed; `ordered_maps.h` only makes searches repeatable.

**To play, use `src/search/` instead**: the same search in TypeScript, 3 to 7 times as fast, no build. This trial stays as
the reference it is checked against. See "The fast version" below.

| File | Does |
|---|---|
| `bridge.cc` | an OpenSpiel game whose states are handles into a JavaScript pool |
| `games.ts` | Airtight behind that interface, and small matrix games with known answers |
| `search.ts` | loads the WASM, one function: position in, share of visits per action out |
| `guide.ts` | what makes it strong: which moves to consider, how to judge a leaf |
| `bot.ts` | the guided search as a bot; `BEST_TURNS` and `BEST_TAGS` are the settings |
| `match.ts`, `summary.py`, `rooms.py` | the search against the greedy bots; win share; where its 5 and 1 go |
| `check.ts` | correctness, hidden information, speed; that `src/search/` makes the same decisions |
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

## The fast version: `src/search/`
`createSearchBot()` plays with the settings above; `createSearcher(engine).think(state, { simulations, seed })` gives the
visit shares. With `ms` a search stops after that time instead; only then is it not repeatable. Fewer simulations are
faster and weaker.

| File | Does |
|---|---|
| `tree.ts`, `mersenne.ts` | IS-MCTS as OpenSpiel does it, random numbers included, over typed arrays |
| `game.ts` | what `guide.ts` does here, on compact states |
| `boards.ts` | every station met in a search once, with its estimate and best places |
| `probe.ts` | what a placement is worth without making it |

The rules are still the engine's alone: placements are played by its `place` and what they changed is remembered.

ms per decision, one thread, a noisy shared machine:

| | Tags, 2 players | Turn action, 2 | Tags, 4 players | Turn action, 4 |
|---|---|---|---|---|
| fixed positions, OpenSpiel | 180 | 54 | 355 | 88 |
| own tree, compact states | 91 | 34 | 152 | 51 |
| cheaper deck redraw | 83 | 32 | 134 | 48 |
| placements valued without making them | 56 | 20 | 125 | 37 |
| facts about stations remembered better | 55 | 20 | 102 | 33 |
| stop when the choice is certain | 52 | 16 | 88-103 | 29 |
| whole games, OpenSpiel | 214 | 55 | 388 | 85 |
| whole games, now (tree kept within a turn) | 60-70 | 7-10 | about 90 | 11-18 |

**Same search.** Up to and including the early stop the moves are exactly OpenSpiel's: equal visit shares in all 572
decisions of `check.ts` (2, 3 and 4 players) without early stop, the same move with it. Keeping the tree within a turn is
the one real change. Matches (standard errors over deals; "old" makes OpenSpiel's moves):

| New against | Players | Deals | Win share | Margin |
|---|---|---|---|---|
| old, same simulations | 2 | 230 | .524±.019 | +0.6±0.3 |
| old, turns only, greedy tags | 2 | 400 | .512±.014 | +0.1±0.3 |
| old, same simulations (fair is .25) | 4 | 30 | .265±.043 | |
| old, turns only, greedy tags (fair is .25) | 4 | 40 | .228±.034 | |
| old at the time OpenSpiel takes (214 and 55 ms) | 2 | 100 | .600±.032 | +2.4±0.7 |
| `balanced` | 2 | 250 | .880±.014 | +12.0±0.5 |
| `balanced`, old on the same deals | 2 | 250 | .861±.015 | +11.3±0.5 |

    node bench/search.ts                                                      # ms per decision
    node bench/search-match.ts out.jsonl 2 50420000 230 '{}' old              # a match

Tried and dropped:
- **Several searches at once, visits added up** (tags only, 2 players): weaker than one search of 2,400. 4 of 600
  .440±.026 (150 deals), 2 of 1,200 .443±.037 (83), 4 of 1,200 .424±.041 (79). Two threads took longer than one in our
  one (noisy) timing: 91 against 67 ms.
- Sequential halving at the root: for turns, 200 simulations gave .500±.014 but -0.6±0.3 points (500 deals) for 2 to 3 ms;
  for tags, 1,200 gave .455±.029 (146).
- A limited pool of sampled decks: no faster. Undoing placements instead of copying: replaced by `probe.ts`.

### Limits
- Not optimal play: four times the simulations is still stronger. These are lower bounds on what a good player can do.
- Opponents are greedy and do not adapt. The search's tags are the most visited, so someone who studied it could
  predict them; nothing here says what good mixed tagging looks like.
- Self-play of this setting: `selfplay.ts <build> 2 600 2400 guided <first deal> <deals>`, then `report.py`.
