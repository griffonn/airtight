# Trial: OpenSpiel's search in WASM, playing our engine

OpenSpiel's IS-MCTS (C++, Apache 2.0) compiled to WASM. The rules stay in TypeScript: `bridge.cc` calls the engine for
every state. OpenSpiel's source is not changed; `ordered_maps.h` only makes searches repeatable.

| File | Does |
|---|---|
| `bridge.cc` | an OpenSpiel game whose states are handles into a JavaScript pool |
| `games.ts` | Airtight behind that interface, and small matrix games with known answers |
| `search.ts` | loads the WASM, one function: position in, share of visits per action out |
| `check.ts`, `play.ts` | correctness and speed; games against simple bots |

Secret tags: whoever is thinking tags first inside the search, and nobody's position key contains tags that are not
revealed yet, so no player in the search reacts to them. Pass the position from before anyone tagged.

## Build
Used here: Emscripten 7.0.5, and the `open_spiel` 2.0.2 wheel, which contains the C++ source.

    pip download --no-deps open_spiel==2.0.2 && unzip open_spiel-*.whl -d wheel
    ./build.sh wheel build && node check.ts "$PWD/build" && node play.ts "$PWD/build" greedy 1000 0.7 0 5

## Results (2 players, one core of a 2.6 GHz Xeon, 2026-12-30)
- 160 KB gzipped plus 18 KB of glue. Same choices in Node and Chromium 159.
- About 5,600-7,200 playouts/s from one first-purchase position with playouts in our engine, about 4,000 with
  OpenSpiel's own.
- Rock-paper-scissors with a double-value rock win, best play 0.25/0.50/0.25: three searches of 100,000 gave
  0.18/0.59/0.22, 0.14/0.64/0.22 and 0.14/0.56/0.30. Close, not exact: UCT need not converge to it.

20 deals, each from both seats, c = 0.7:

| Opponent | Playouts per decision | Won | Tied | Lost | Average score |
|---|---|---|---|---|---|
| random | 250 | 40 | 0 | 0 | 49.4 : 33.8 |
| greedy | 250 | 19 | 3 | 18 | 58.5 : 64.1 |
| greedy | 1000 | 25 | 1 | 14 | 68.7 : 64.6 |
| greedy | 4000 | 33 | 2 | 5 | 63.7 : 55.6 |

The greedy opponent takes the best immediate margin and tags at random, so this says nothing yet about tagging strength.
Not tried: 3-4 players, better playouts, tuning.
