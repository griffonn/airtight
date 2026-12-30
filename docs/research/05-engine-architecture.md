# Engine architecture for Airtight

Research note, 2026-12-30, against `docs/rules/v0-baseline.md`. No engine code was written. "Reports" means a source I
opened says it; "Inference" is my reasoning; "Spike" is my own throwaway microbenchmark (§1.2). Page fetches go through
a summarising model, so check any figure at the source before leaning on it.

## Summary

- **TypeScript only**, data-oriented, with a Wasm-portable core. No second implementation now.
- One rules-independent geometry kernel (32-bit row masks) plus a swappable rules/economy layer.
- State is one flat integer buffer, about 5 KB (2 players) to 9 KB (4). Copy it; no unmake.
- Actions are 32-bit integers; a turn is a sequence of small actions.
- Needs a designer decision: **a station may span at most 31 cells** per axis.

## 1. TypeScript, Wasm or hybrid?

### 1.1 Published evidence (mixed)

- Surma (M1, `d8`) ran three workloads in AssemblyScript, Rust and C++ against warmed-up JS. Optimised Wasm ranged from
  0.6x to 1.6x of JS time, and naive builds were far worse. Surma warns against generalising.
  [1]
- V8's Egorov made a JS source-map parser about 4x faster by fixing algorithms and layout; once Rust had the same
  improvements it was about 15% faster on SpiderMonkey and about equal on V8 (2018). [2]
- Zaplib's post-mortem: Rust/Wasm gave "on the order of 2x some of the time, not 10x"; one user's simulator port was 5%
  faster. [3]
- A 2021 study (41 C programs compiled by the same toolchain to Wasm and JS, Chrome 79) found Wasm much faster on tiny
  inputs, the gap shrinking or reversing on larger ones, and Firefox behaving differently. Old engines, generated JS.
  [4]
- **Contrary, larger gaps:** a Drop7 project reports Rust at 19.8x its TypeScript engine (apparently native, TS design
  not described) [5]; a chess generator's README shows several-fold Rust/Wasm over JS [6] (search summary only);
  `ultrachess` (Rust/Wasm) claims about 55x chess.js, but that figure is cited from elsewhere and compares different
  designs. [7] Inference: 64-bit bitboards are a case where JS is structurally weak (no cheap u64).
- **Contrary, boundary:** a game that moved its simulation to Rust/Wasm got 0.55x time on the bare engine for small
  towers, but 3.2–8x *slower* as hosted, because the TypeScript side rebuilt its read model after every step, and the
  download grew by 322 KiB Brotli. [8]

### 1.2 Spike (microbenchmark)

Xeon 2.60 GHz, 4 cores, Node 22.24.0, Bun 1.4.5, rustc 1.100.1; load about 1 on a machine shared with other agents;
median of 5 runs after 3 warm-up runs. Kernel: 18 placements per game (30 random modules plus the three tubes), all
legal placements enumerated (about 99 on average), one picked at random, sfc32 RNG, 32×32 wrapping grid. **Geometry
only:** no economy, scoring or agents.

| Placements/s | Node | Bun |
|---|---|---|
| Naive TS (objects, `Set` of `"x,y"` strings) | 13–15k | ~8k |
| Typed-array TS, test one anchor at a time | ~131k | ~147k |
| Typed-array TS, 32 anchors per operation | ~174k | ~170k |
| Rust→Wasm, one anchor at a time | ~214k | ~224k |
| Rust→Wasm, 32 anchors per operation | ~220k | ~218k |
| Rust native (`target-cpu=native`) | ~250–260k | |

- Wasm over TS: **1.5–1.6x** for the scalar kernel, **about 1.3x** for the word-parallel one.
- Data layout mattered far more than language: 10–18x over naive TS (which is not the best possible object design).
- Each family of kernels produced identical checksums across Node, Bun, Wasm and native, so integer determinism held.
- `+simd128` auto-vectorisation gave no gain; hand-written SIMD was not tried.
- Four concurrent Node processes each kept 92–100% of single-process speed.
- One noisy run measured typed TS at 99k. Firefox, Safari and phones were **not** measured.

### 1.3 Recommendation

Use TypeScript. A 1.3x gain does not pay for a second toolchain, a boundary ABI, and (if TS also stays for the UI) two
copies of rules that are about to change. Every rule edit would need doing twice and proving equal. A hybrid with a Wasm
geometry kernel and TS rules is the worst case: chatty boundary, split state. Spike throughput is about 9–10k
geometry-only random games/s per core, so a million is minutes on one core. Real games with economy, scoring and smarter
agents will be slower, possibly by orders of magnitude for search agents.

Keep the door open: integer-only kernel, flat state, no closures or objects in hot loops, so it can be ported line by
line.

**What would overturn this.** Re-run the spike once rules settle, with full playouts and the real search agent, in
Chrome, Firefox and Safari, whole playout inside Wasm. Switch if Wasm is **at least 2x** faster there *and* TS with
workers misses the simulation budget. Also re-open it if the grid must be 64 or wider (64-bit rows favour Wasm). If we
switch, the Rust core should *replace* the TS rules, with the UI calling it, not run beside them.

**If Wasm is ever needed:** Rust with raw `extern "C"` exports and a typed-array view of linear memory (as `ultrachess`
does, without `wasm-bindgen` [7]). AssemblyScript looks like TS but lacks closures, iterators and most union types [9],
so it would not share the TS code anyway; Surma saw its allocator cause an 80x outlier (since fixed) [1]. Zig is still
pre-1.0 (0.17.1) [10].

**Call boundary and size.** Mozilla's 2018 chart shows roughly 4.5 ns per JS→Wasm call after optimisation [11]; a
trivial spike call cost about 2 ns (Bun) to 7 ns (Node). Crossing once per move is fine; marshalling objects is not
[8]. Spike size was 50 KB Wasm (11 KB gzip, tables embedded), so size does not decide this. If used, load with
`instantiateStreaming` and send the compiled module to workers. [12]

**SIMD, threads, workers.** SIMD suits uniform data-parallel work [13]; at most a later kernel optimisation. Do not use
Wasm threads: games are independent, so run **plain Web Workers**, each with its own engine and seed range, returning
aggregates. That needs no `SharedArrayBuffer`, which requires a cross-origin-isolated page (COOP and COEP headers;
`credentialless` is a looser COEP value) [14][15]. GitHub Pages cannot set these headers [16]; `coi-serviceworker` shims
them, with a reload on first load and a separate same-origin file [17]; Netlify can set them in `_headers` [18].

## 2. State, moves, API

### 2.1 V8 basics

Keep object shapes stable and call sites monomorphic; dictionary-mode objects defeat inline caches [19][20]. Keep arrays
dense and of one element type, or use typed arrays [21]. Short-lived garbage is cheap because young-generation cost
follows survivors [22], but search trees that retain state objects make survivors. So: flat `Int32Array`/`Uint8Array`
state from a pool, preallocated move buffers, no allocation in the playout loop.

### 2.2 Grid bound

- At most 5 modules can be bought per round (the shelf refills only at round start), so at most 45 cards ever appear and,
  with one of each type per block of five, at most 9 reactors and 9 tanks.
- One player therefore has at most 9 + 9 = 18 modules and 9 paid + 9 free tubes: **36 pieces plus the hub**. (This
  depends on v0 rules, including reading "one paid tube per turn" as excluding reactor extra actions.)
- Each placement joins an existing piece, so a chain extends at most by the new piece's length: 4 for a module, 3 for a
  tube. Worst span on one axis: 2 + 18×4 + 18×3 = **128 cells**. "Unbounded" is finite but large, and hub-centred fixed
  addressing would need about twice that.

Address the grid as a **torus** (`coord & 31`) and track the bounding box: no hub centring, no re-shifting. Reject a
placement that would make the box span more than 31, which leaves an empty seam. In 100,000 random spike games (9
modules + 9 tubes), span was p50 14, p99 21, p99.99 26, max 28. Random play is not adversarial and 18 is not 36, so
**the cap must be a stated rule**, not a silent engine limit, and simulations should count how often it binds. Wingspan
needs only 11. Without a cap, use 128×128 (four words per row) or recentring with 64-bit rows, both slower.

### 2.3 Layout

Per player, structure of arrays:

| Item | Bytes |
|---|---|
| Occupancy: 32 row masks | 128 |
| Hatch planes N, E, S, W: 4 × 32 rows | 512 |
| `pieceAt[1024]`, one byte per cell | 1024 |
| 37 piece records (kind, orientation, x, y, unmet and blocked hatches, adjacency mask) | ~450–600 |
| Counters, goal flags, bounding box, coins | ~64 |

About 2.2–2.3 KB per player, plus a few hundred bytes of shared data (deck order, shelf, coins on modules, tags, RNG,
hash): **~5 KB for 2 players, ~9 KB for 4**. A 64×64 grid roughly triples or quadruples this.

**Copy, don't unmake.** Copying 1 KB cost about 25 ns and 4 KB about 45 ns in the spike, against several microseconds to
generate and apply a placement. Make/unmake saves copying but adds restore logic for every rule [23], which is a poor
trade while rules churn.

### 2.4 Geometry algorithms

- **Orientation tables**, built once per configuration: for each distinct rotation/flip (at most 8, deduplicated): size,
  row masks, one hatch mask per direction, hatch list. The spike's 33 shapes gave 229 entries.
- **Word-parallel placement:** for an orientation and row offset, OR the hatch-plane rows shifted to each of the piece's
  hatches ("x positions where some hatch meets"), then clear positions where any cell collides. One 32-bit word answers
  all 32 x positions; `popcount` counts moves, so a random playout can sample without building a list. Duplicates vanish.
  A Blokus-style engine uses the same shift-and-mask idea [24].
- **Hatches:** when placing, only the new piece and its neighbours change. Decrement `unmet` on matches (zero → airtight,
  pay once); a hatch against a wall increments `blocked`. The frontier is hatch bits facing empty cells.
- **Connectivity:** every placement matches a hatch and nothing moves, so the hatch graph is always connected and
  **loops = matched pairs − pieces + 1**, with no search. The rules must say whether two hatch pairs between the same two
  pieces make a loop.
- **Touching goals:** keep a per-piece neighbour mask (two words). Group Hug and Quarters are popcounts; Birds of a
  Feather is a small flood fill on placement.
- **Zobrist:** two 32-bit lanes, no `BigInt`; XOR a key per (seat, orientation, x, y) as pieces land, plus keys for coins,
  shelf, tags and turn [25]. It identifies transpositions only; replay checks hash the whole buffer.

### 2.5 RNG and determinism

- **sfc32**, seeded through splitmix32: 128-bit state, 32-bit operations only; the cited collection rates it highly and
  warns about mulberry32 and about low-bit weaknesses in xoshiro128** [26]. `xoshiro128++` is a sound alternative [27].
- Use `Math.imul` for 32-bit multiplication [28] and `>>>` for unsigned values. Draw bounded integers without modulo
  bias (the spike used `%`; do not copy that).
- Separate streams for the deck, the start player and each agent, so changing an agent does not change the deal.
- No `Math.random`, clocks, or floating-point `Math` functions in the engine (their precision varies [29]). Wasm integer
  results are deterministic; float NaN bits are not [30].

### 2.6 Actions and API

Encode in one 32-bit integer: kind (3 bits), shelf slot or tube shape (3), orientation (3), x (5), y (5); tag commitment
is a permutation index 0–119. Split a turn into `PlaceTube`, `BuyAndPlace`, `Scavenge`, `EndTurn`; enumerating compound
turns would explode, and reactor extra actions fall out naturally.

```ts
const engine = createEngine(config);           // validates, builds tables
engine.newGame(state, seed);                   // state: flat buffer from engine.allocState()
engine.legalActions(state, out): number;       // writes into Int32Array
engine.sampleAction(state, rng): number;       // playout fast path, no list
engine.apply(state, action): void;             // asserts legality in debug builds
engine.copy(dst, src): void;
engine.observe(state, seat): Observation;      // hides tags and future deck
engine.scores(state, out): void;
engine.describe(action): ActionView;           // objects only for UI, logs, tests
```

The UI, bots and test harness use this same API; the UI builds objects from events or `observe`, never per simulated
step. Replay = config + seed + action list + periodic state hashes.

## 3. Rule variants without a slow hot path

- **Data variants** (values, rounds, players, bonuses, shapes, grid cap): a frozen config, validated once, compiled into
  typed lookup tables (e.g. `bonusByType`). No string keys or config walking in loops.
- **Behaviour variants** (pricing by tags, Dutch clock, drifting market; goal sets): separate phase modules behind one
  small interface, chosen at engine construction. The geometry kernel never imports them.
- Inference from how inline caches work [20]: load **one variant per worker**, so call sites stay monomorphic. Measure
  before anything cleverer; no runtime code generation.
- Store a config hash and engine version in every replay and result file.

## 4. Proving correctness and speed

**Correctness**

- Example tests per rule, including the rulebook's 83-point station (needs its coordinates transcribed).
- **Oracles, not a second engine:** short, obviously correct functions that recompute legal placements, airtightness,
  loops and score from the piece list. Compare them with the incremental state after every action in random games.
- fast-check command-based tests give shrinking and seed/path replay [31]. Properties: no overlap; hatch counts match;
  coin conservation per source and sink; results invariant under rotating, mirroring and translating a station; `observe`
  never leaks hidden data.
- **Golden replays** run in Node, Bun and real browsers, comparing hashes step by step. Regenerate only with an
  intentional rule version bump.
- Differential tests between kernel versions: in the spike, asserting equal move counts between the two TS generators
  over 3,000 games was cheap and is the pattern for any future Wasm port.

**Speed**

- Two levels: kernel operations on a fixed corpus of early, middle and late positions; and whole games/s per agent.
- JIT traps: dead-code elimination, constant folding, loop-invariant motion [32]. Use mitata with `do_not_optimize`,
  varied inputs and GC control [33], and always consume results.
- Run in separate processes, alternate A/B order, report medians and spread, record engine and hardware; compare only
  paired runs on one machine. Check an unchanged checksum so a "speed-up" that changes behaviour fails.
- Track allocation and GC in the playout loop, and set the budget from what the balancing study needs, in games per
  minute, not from a peak microbenchmark.

## Weakest points

The spike omits economy, scoring and agents, and does not cover Firefox or Safari. The state sizes are design estimates.
The 2x switch threshold is judgement. Variant monomorphism is inferred, not measured. Spike code is temporary, in
`/tmp/claude-0/s/186943261817/scratchpad/engine/` (`typed.mjs`, `word.mjs`, `kernel.rs`, `kword.rs`, `gen.mjs`).

## Sources

Opened unless marked.

1. https://surma.dev/things/js-to-asc/
2. https://mrale.ph/blog/2018/02/03/maybe-you-dont-need-rust-to-speed-up-your-js.html
3. https://zaplib.com/docs/blog_post_mortem.html
4. https://weihang-wang.github.io/papers/imc21.pdf
5. https://drop7.dev/results/RS-20260824T075451Z-e89ea128
6. https://github.com/mcarbonell/chess-movegen-js (search summary only)
7. https://github.com/yahorbarkouski/ultrachess
8. https://github.com/maniator/verticopolis/pull/979
9. https://www.assemblyscript.org/status.html
10. https://ziglang.org/download/
11. https://hacks.mozilla.org/2018/10/calls-between-javascript-and-webassembly-are-finally-fast-%F0%9F%8E%89/
12. https://web.dev/articles/webassembly-performance-patterns-for-web-apps
13. https://v8.dev/features/simd
14. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
15. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Embedder-Policy
16. https://github.com/orgs/community/discussions/13309
17. https://github.com/gzuidhof/coi-serviceworker
18. https://docs.netlify.com/manage/routing/headers/
19. https://v8.dev/blog/fast-properties
20. https://mrale.ph/blog/2015/01/11/whats-up-with-monomorphism.html
21. https://v8.dev/blog/elements-kinds
22. https://v8.dev/blog/trash-talk
23. https://www.chessprogramming.org/Copy-Make
24. https://github.com/nikohass/rust-socha2021
25. https://www.chessprogramming.org/Zobrist_Hashing
26. https://github.com/bryc/code/blob/master/jshash/PRNGs.md
27. https://prng.di.unimi.it/
28. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/imul
29. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math
30. https://webassembly.github.io/spec/core/exec/numerics.html
31. https://fast-check.dev/docs/advanced/model-based-testing/
32. https://mrale.ph/blog/2012/12/15/microbenchmarks-fairy-tale.html
33. https://github.com/evanwashere/mitata
