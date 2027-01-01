# The engine

Rules: `rules/v1.md`. Contract: `src/engine/types.ts`. Import from `src/engine/index.ts`.

## Files (`src/engine/`)

| File | Does |
|---|---|
| `engine.ts` | `createEngine`: sends each call to the right phase |
| `tags.ts` | the phase before the turns |
| `turn.ts` | buy, scavenge, tube: legality and effects |
| `placements.ts` | lists the legal positions of a turn |
| `round.ts` | setup, refill, ageing, game end |
| `pricing.ts` | Stake |
| `airtight.ts` | what each module type pays when sealed |
| `contracts.ts` | one predicate per contract |
| `scoring.ts` | final score |
| `deal.ts` | `dealFromSeed`, reshuffling unseen cards |
| `layout.ts` | state offsets and lookup tables |
| `view.ts` | plain-object snapshots |
| `validate.ts`, `actions.ts`, `rng.ts`, `pieces.ts` | as named |
| `geometry/` | orientation tables, a station on a 32×32 torus, placement search. No rules. |

## State

One `Int32Array`: a global header (phase, turn flags, shelf, tags, deck), then one block per player (coins, contracts,
module sets, station). Sets of pieces are two 32-bit words. A station keeps row masks of occupied cells and of *wanted*
cells (empty, faced by an open hatch), so one AND/OR pass tests all 32 x positions of a row.

The scratch buffers make the engine non-reentrant within one thread, which only matters to a `PricingRule` that calls
back into an engine. Workers are independent.

## To add a mode

- **Another price from the same tags:** write a `PricingRule`, pass it to `createEngine(config, rule)` and set
  `config.mode` to its `id`. Set `bountyPerRound: 0` to drop the bounty. See the test "the pricing seam".
- **Another commitment before the turns:** replace `tags.ts` (start, list, sample, check, apply). `engine.ts` and
  `round.ts` call it. The new actions need an encoding in `types.ts`, and `view.ts` has to show them.
- **Another contract or airtight bonus:** edit its table.
- **Another ending:** edit `gameEnds` in `round.ts`.

A price that depends on more than the tags (the age, say) needs a wider `settle` signature in `types.ts`.

Check changes with `pnpm typecheck`, `pnpm test` (includes a differential test against `test/reference/`) and
`pnpm bench`.
