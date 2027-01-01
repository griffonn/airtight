# Fairness and punishable habits with the greedy bots (2026-12-31)

## Method
- Rules of 2026-12-31 (game ends when the deck is used up, 10 coins), stored weights, deals from 20,000,000 (tuning used 1,000,000 up).
- `bench/fairness.ts`: one policy in every seat, one game per deal. `balanced`: 6000 deals (2p), 3000 (3p, 4p). `oldest`,
  `deny`: half that. Mixed table (balanced, oldest, deny, cheap; every rotation): 1500, 600, 400 deals.
- `bench/exploit.ts`: paired matches, 1000 deals (2p), 500 (4p). An exploiter is `balanced` whose guesses of rival tags
  come from running the named policy on public information. `exploit-balanced` uses a third of the guesses (8 at 2p, 4 at 4p).
- ± is one standard error, over deals. **Position** = clockwise distance from the first start player.

## Limits
- Greedy one-round bots, not good players. Turn play is the same in every policy; only tagging differs.
- **`balanced` is very punishable (below), so these are facts about these styles, not about optimal play.**
- A small exploiter gain can mean a weak exploiter as much as a safe habit.
- Splits by round count condition on something the play itself decides.

## Position

Win share, %.

| table | 2p: P1 / P2 | 3p: P1 / P2 / P3 | 4p: P1 / P2 / P3 / P4 |
|---|---|---|---|
| balanced | 51.4 / 48.6 ±0.6 | 36.9 / 28.3 / 34.7 ±0.9 | 30.0 / 23.2 / 23.9 / 23.0 ±0.8 |
| oldest | 53.1 / 46.9 ±0.9 | 37.5 / 32.3 / 30.2 ±1.2 | 24.4 / 22.6 / 27.5 / 25.5 ±1.1 |
| deny | 57.0 / 43.0 ±0.9 | 39.9 / 32.2 / 27.8 ±1.2 | 27.2 / 22.5 / 25.6 / 24.7 ±1.1 |
| mixed | 52.4 / 47.5 ±0.8 | 37.0 / 31.2 / 31.8 ±1.0 | 23.3 / 26.9 / 26.5 / 23.2 ±1.0 |

- **Holds:** P1 is favoured at 2 and 3 players (size varies with style).
- **Does not hold:** which seat is worst at 3p; any 4p seat pattern. P1's 4p edge under `balanced` is absent for `oldest` and mixed.
- Score against table average, `balanced`: 2p ±0.26±0.07; 3p +0.4, −0.7, +0.3 (±0.09); 4p +1.2, −0.2, −0.5, −0.5 (±0.13).

Checked later with `balanced`, 2p, on 14,500 other deals: P1 won 55.2±1.0, 53.3±0.8, 52.2±0.8 and 53.2±0.8% in four blocks.
With the 6000 above: **52.7±0.35%**. `exploit-random` in both seats, 2500 deals: 51.2±1.0%.

By rounds modulo players (positions below the remainder start once more):
- 2p, P1 win share, even / odd rounds: balanced 52.8±0.8 / 48.8±1.1, oldest 55.4 / 49.0, deny 59.4 / 47.6, mixed
  54.6 / 50.4. P1 does better when P2, not P1, starts the last round.
- 3p `balanced`: 79% of games have equal starts, and P1/P2/P3 there are 36.5 / 28.1 / 35.4 (±1.0).
- 4p `balanced`: 86% have remainder 1 (P1 starts three times, others twice): 31.5 / 22.1 / 23.5 / 22.9 (±0.9).

## Turn order within a round (`balanced`)

| | 2p | 3p | 4p |
|---|---|---|---|
| no room buyable at turn start, %, 1st→last | 10.1, 2.9 | 11.4, 5.0, 3.7 | 17.4, 11.6, 8.3, 10.8 |
| purchases per turn | .99, 1.02 | .87, 1.00, .94 | .86, .95, .96, .83 |
| coins at turn start | 6.7, 9.9 | 9.8, 13.2, 15.0 | 8.5, 11.2, 13.3, 13.5 |

Errors ≤0.3 points, ≤.005, ≤.05. Going first is the poorest, most often blocked turn **in every style**.

## Shape of a game (`balanced`)

| | 2p | 3p | 4p |
|---|---|---|---|
| winner over second / last | 9.1 / 9.1 | 5.1±0.1 / 10.3±0.1 | 5.0±0.1 / 16.0±0.1 |
| leader at half time wins, % (other styles) | 60.7±0.6 (58–62) | 37.7±0.8 (41–42) | 31.7±0.8 (35–36) |
| rounds | 8.24 | 8.89 | 9.03 |
| modules airtight, % | 85 | 86 | 85 |
| tubes / scavenges per player | 3.5 / 1.0 | 3.7 / 1.7 | 3.3 / 2.0 |
| idle rounds per game (= mean longest run) | .05 | .05 | .001 |
| games at the cap | 0 | 0 | 0 |

Score per player, 2p: printed 48.8, contracts 7.1, gardens 6.0, demand 5.2, quarters 4.9, neighbours 4.2, coins 2.1,
blocked −0.5 = 77.7 (3p 78.8, 4p 75.4). Winners' edge over the others (2p, of 9.4): printed 3.5, contracts 3.3,
neighbours 1.1; coins −0.3. Printed and contracts lead the edge in every style at 2p.

## Prices (`balanced`, 2p / 3p / 4p)
- Rival tag paid 2.38 / 3.84 / 4.21; own tag 2.34 / 1.99 / 1.94.
- Age at purchase = bounty: 1.14 / 0.66 / 0.32 coins. Bounty covers the whole price in 3.7% / 0.5% / 0.1% (under 4% in all styles).
- The 5 goes on the room rivals want most 45 / 45 / 33% of the time, on the tagger's own favourite 34 / 31 / 26%, on the
  oldest 33 / 27 / 23% (full shelf, ties shared). This describes the policy, not the rules.

## Contracts and types (`balanced`)

| contract | completed when in play, % (2p/3p/4p) | players completing |
|---|---|---|
| Hold Your Breath | 100 / 100 / 100 | 1.87 / 2.85 / 3.68 |
| One of Each | 89 / 97 / 97 | 1.39 / 1.91 / 2.13 |
| Group Hug | 81 / 94 / 98 | 1.00 / 1.58 / 2.08 |
| Going in Circles | 74 / 91 / 94 | 0.91 / 1.39 / 1.68 |
| Birds of a Feather | 53 / 85 / 94 | 0.61 / 1.25 / 1.72 |

**Holds across styles:** nearly everyone completes Hold Your Breath; Birds is hardest at 2p (51–60%).

| type | bought, % (2p/3p/4p) | winner minus others, 2p / 3p / 4p |
|---|---|---|
| reactor | 83 / 92 / 97 | .21 / .28 / .14 |
| quarters | 87 / 97 / 99 | .19 / .22 / .10 |
| garden | 91 / 98 / 99 | .16 / .12 / .27 |
| engine | 86 / 96 / 99 | .07 / .02 / .16 |
| tank | 89 / 97 / 99 | .02 / −.05 / .09 |

±.02–.03. Tanks are near zero or negative at 2–3p in every style. Other hints change with style (garden negative under `deny`; reactor
zero at mixed 2p), so they say little about deck values.

## Punishing habits (win share, %; ±0.4–1.1)

| target | 2p exploiter | 2p `balanced` | 4p exploiter (1 v 3) | 4p `balanced` | exploiter v `balanced`, 2p |
|---|---|---|---|---|---|
| oldest | 81 | 51 | 93 | 71 | 41 |
| deny | 76 | 59 | 95 | 88 | 42 |
| cheap | 97 | 78 | 97 | 76 | 38 |
| random | 83 | 75 | 51 | 49 | 52 |
| balanced | **71** | 50 | **50** (fair 25) | 25 | — |

## Does a population settle?

2p, row's win share against column; X- = exploit-X; bal, old, deny, cheap, rand.

| | bal | old | deny | cheap | rand | X-bal | X-old | X-deny | X-cheap | X-rand |
|---|---|---|---|---|---|---|---|---|---|---|
| bal | – | 51 | 58 | 78 | 75 | 29 | 59 | 58 | 62 | 48 |
| old | 49 | – | 35 | 58 | 67 | 48 | 19 | 61 | 39 | 36 |
| deny | 42 | 65 | – | 86 | 73 | 57 | 65 | 24 | 67 | 53 |
| cheap | 22 | 42 | 14 | – | 54 | 35 | 17 | 45 | 3 | 13 |
| rand | 25 | 33 | 27 | 46 | – | 32 | 31 | 38 | 29 | 17 |
| X-bal | 71 | 52 | 43 | 65 | 68 | – | 51 | 68 | 65 | 50 |
| X-old | 41 | 81 | 35 | 83 | 69 | 49 | – | 48 | 53 | 36 |
| X-deny | 42 | 39 | 76 | 55 | 62 | 32 | 52 | – | 47 | 37 |
| X-cheap | 38 | 61 | 33 | 97 | 71 | 35 | 47 | 53 | – | 30 |
| X-rand | 52 | 64 | 47 | 87 | 83 | 50 | 64 | 63 | 70 | – |

Equilibrium by regret matching (in brackets, 90% range over 200 noisy resamples): X-rand .44 (.01–.52), deny .32
(.29–.37), X-bal .12 (.06–.50), X-deny .07 (.02–.13), bal .05 (0–.12), others 0. **No single habit wins.** Only `deny`'s
weight is stable. X-rand beats `balanced` (52±1) and does better than it against `oldest`, `cheap` and
`random`, worse against `deny`: `balanced`'s noise model of rivals is no clear gain over assuming random ones. Next: fairness under this
mixture, or under a searching player.
