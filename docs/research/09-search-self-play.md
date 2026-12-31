# The strong search against itself (2026-12-31)

Guided IS-MCTS (`trials/openspiel-wasm/README.md`) in every seat, 600 simulations per turn action, 2,400 per tag order,
default rules. Seeds from 43, 44 and 45 million for 2, 3 and 4 players. ± is one standard error.

    node trials/openspiel-wasm/selfplay.ts <build> 2 600 2400 guided 43000000 80 > a.jsonl
    python3 trials/openspiel-wasm/report.py a.jsonl

| | 2p | 3p | 4p |
|---|---|---|---|
| games | 317 | 96 | 52 |
| wins by position from the first start player, % | 45 / 55 ±3 | 41 / 30 / 29 ±5 | 38 / 33 / 9 / 20 ±4–6 |
| score against the table average | −.2 / +.2 ±.3 | +1.0 / −1.1 / +.2 ±.4 | +1.7 / +1.0 / −2.0 / −.8 ±.7 |
| modules airtight, % | 89 | 90 | 89 |
| tubes per player | 4.1 | 4.7 | 4.5 |
| no room buyable at turn start, % | 3 | 5 | 9 |
| the same by turn order in the round, 1st→last | 3, 3 | 4, 4, 8 | 5, 5, 11, 15 |
| winner over second | 7.5±.4 | 3.4±.3 | 3.3±.5 |
| rounds | 8.1 | 8.9 | 9.2 |
| age at purchase | 1.09 | .67 | .34 |
| bounty covers the whole price, % | 2 | 0 | 0 |

## Reading it
- **Easy sealing is confirmed:** stronger players seal more than the greedy bots (85–86%), not less.
- **Being broke is rarer** than with the greedy bots, and it hits the last in turn order, not the first as it did there.
- **The first player's edge at 2 players is not confirmed.** Greedy bots gave the first player 52.7±0.35%; here it won
  45±3%, and the scores are level. The seat effect depends on how well people play, so no compensation is justified yet.
- 3 players: first ahead, as with the greedy bots, but on few games.
- 4 players: the third position did badly (9±4%). It was picked out after the fact, from 52 games: a reason to run
  more, not a finding.

## Limits
Not optimal play (more simulations still win more). Tags are the most visited order, so not deliberately mixed. Contract
completion was not recorded. The runs were stopped by a time limit, which cost at most four unfinished games per row.
