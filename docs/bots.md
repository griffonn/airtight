# Bots

Greedy bots for balance testing and tree search. A bot sees only what its seat may see.

## Files (`src/bots/`)

| File | Does |
|---|---|
| `bot.ts` | `Bot` interface; blanks the deck and others' unrevealed tags |
| `estimate.ts` | what a position is worth: **all strategy knowledge** |
| `weights.ts`, `weights.json` | weights per player count, as data |
| `turn.ts` | greedy turn |
| `tags/` | `policy.ts` interface, `simple.ts`, `balanced.ts`, `worth.ts` |
| `tags/exploit.ts` | `balanced` told the rivals' policy; measured in `research/08-greedy-fairness.md` |
| `greedy.ts`, `onestep.ts`, `index.ts` | the bot, the old baseline, bots by name |
| `match.ts`, `tune.ts` | paired matches, tuner |

## The estimate

The score now, except that coins count unrounded with an early premium and demands are partly a race; plus open
hatches (room to build, dead ends), modules that can still be sealed, free tubes, unused actions and contract progress.
The future fades to nothing in the last round. About 1 µs, no allocation.

Turn play takes the best value minus `rival` × the best rival's, looking one action further for the best buys and tubes.
`balanced` scores all 120 tag orders against guessed rival tags; it assumes a room's price depends only on its tags.

## Adding a policy

Write a `TagPolicy` and add it to `TAG_POLICIES` in `index.ts`.

## Retuning

    node bench/tune.ts --players 2 --config '{"startCoins":8}' --state t.json   # repeat
    node bench/tune.ts --players 2 --config '{"startCoins":8}' --state t.json --confirm 500 --write

`--write` replaces the stored weights for that player count, whatever the config.
Matches: `node bench/tournament.ts --players 2 balanced:deny`.

## Results (default config, 2026-12-31)

First bot's win share ± standard error, one seat against copies of the second. Fair: .50 (2p), .25 (4p). 1000 games
(2p), 600 (4p), rotated deals.

| first \ second | balanced | random | deny | cheap | oldest | onestep |
|---|---|---|---|---|---|---|
| **2p** balanced | | .75±.01 | .55±.02 | .77±.01 | .52±.02 | .99±.00 |
| deny | | .76±.01 | | .85±.01 | .65±.02 | |
| oldest | | .68±.01 | | .58±.02 | | |
| cheap | | .57±.02 | | | | |
| **4p** balanced | | .51±.02 | .91±.01 | .77±.02 | .71±.02 | .86±.02 |
| random | .11±.01 | | .50±.02 | .62±.02 | .56±.02 | |
| deny | .09±.01 | .36±.02 | | .89±.01 | .76±.02 | |
| cheap | .13±.01 | .23±.02 | .65±.02 | | .42±.02 | |
| oldest | .11±.01 | .22±.02 | .52±.02 | .52±.02 | | |

- **2 players:** `balanced` barely beats "5 on the oldest" or `deny`.
  Checked on other deals (3000 games each): .51±.01 against `oldest`, .59±.01 against `deny`. But `deny` beats `oldest`
  .65±.02, so no habit is best against everything.
- **4 players:** `balanced` wins clearly; `random` tags beat the other habits.
- No game hit the 60-round cap; games average 8–10 rounds.
- Speed (`balanced`, 3 workers): 89 (2p), 58 (3p), 38 (4p) games/s.

Weights were tuned with `balanced` only, so other policies play turns with the same judgment.

## Trying another deck

    node bench/deck.ts my-deck.ts --players 2 --out a.json   # static checks, self-play, worth per card, verdict
    node bench/deck.ts --compare a.json b.json
    node bench/tune.ts --players 2 --deck my-deck.ts --state my.json   # repeat, then: deck.ts ... --weights my.json

The file exports `MODULES`, like `src/deck/station/index.ts`. Stored weights were tuned on the current deck, so tune before
judging a very different one. **Worth** is what a card adds to its owner's score against the table, before its price
(`bench/worth.ts` says what it can't tell). The search trial takes `AIRTIGHT_DECK=my-deck.ts`.
