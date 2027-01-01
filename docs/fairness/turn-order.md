# Turn order: fewest modules first, measured

New rule (`rules/v1.md`, commit `7f3f336`) against the old one (start moves clockwise, commit `4c428f7`), on the same
deals. "Seat" is counted clockwise from the first start player. ± is one standard error, the deal as the unit.

## Retuned greedy weights (stored)

Tuned on the new rule, confirmed on unused deals against the previous weights:

| Players | Generations | Confirm games | Win share (even) | Margin gained |
|---|---|---|---|---|
| 2 | 45 | 4000 | .619±.008 (.500) | 3.87±0.19 |
| 3 | 17 | 6000 | .391±.006 (.333) | 1.52±0.13 |
| 4 | 29 | 8000 | .430±.006 (.250) | 4.46±0.12 |

The search bot uses these weights too.

## Search bot (default settings)

Same new weights for both rules. One game per deal: 240 deals (2 players), 160 (3), 240 (4) per rule.

| | 2p old | 2p new | 3p old | 3p new | 4p old | 4p new |
|---|---|---|---|---|---|---|
| Seat 1 win % | 49±3 | 52±3 | 42±4 | 31±3 | 26±3 | 20±2 |
| Seat 2 | 51±3 | 48±3 | 30±4 | 34±4 | 38±3 | 24±3 |
| Seat 3 | | | 28±3 | 35±4 | 25±3 | 26±3 |
| Seat 4 | | | | | 11±2 | 30±3 |
| Rounds | 8.19 | 8.63 | 9.14 | 9.41 | 9.72 | 10.27 |
| Scavenges per player | 1.02 | 1.43 | 1.94 | 2.24 | 2.75 | 3.31 |
| Score spread (SD in a game) | 4.35 | 3.65 | 4.57 | 3.77 | 5.31 | 3.95 |
| Winner's lead over second | 8.7 | 7.3 | 5.1 | 4.0 | 3.9 | 3.3 |
| Winner's lead over last | 8.7 | 7.3 | 10.6 | 8.8 | 13.6 | 10.1 |
| Sealed rooms % | 74.9 | 77.1 | 77.1 | 77.1 | 77.4 | 78.3 |
| Rounds with no purchase, per game | 0.03 | **0.34** | 0.06 | 0.08 | 0.05 | 0.06 |

Standard errors: rounds ±.04 to .06; scavenges ±.03 to .05; spread ±.13 to .23; lead over second ±.2 to .5, over last
±.3 to .5; sealed ±0.4 to 0.6 points; idle rounds ±.01 to .03.

## Greedy bot

6000 deals per cell. Win % by seat (±0.5 to 0.6):

| Weights | 2p old | 2p new | 3p old | 3p new | 4p old | 4p new |
|---|---|---|---|---|---|---|
| Previous | 49/51 | 51/49 | 35/30/36 | 34/33/33 | 31/29/19/21 | 25/25/23/27 |
| Retuned | 52/48 | 53/47 | 39/32/29 | 36/31/33 | 28/31/24/17 | 26/25/24/25 |

With the retuned weights:

| | 2p old | 2p new | 3p old | 3p new | 4p old | 4p new |
|---|---|---|---|---|---|---|
| Rounds | 8.12 | 8.08 | 9.50 | 9.58 | 10.31 | 10.35 |
| Scavenges per player | 0.60 | 0.56 | 2.16 | 2.25 | 3.20 | 3.24 |
| Score spread | 4.86 | 4.50 | 6.36 | 5.15 | 8.61 | 5.57 |
| Winner's lead over second | 9.7 | 9.0 | 7.4 | 6.1 | 7.2 | 5.1 |
| Winner's lead over last | 9.7 | 9.0 | 14.8 | 12.0 | 22.1 | 14.4 |
| Sealed rooms % | 69.3 | 69.5 | 71.1 | 71.1 | 70.2 | 70.7 |
| Rounds with no purchase, per game | 0.03 | 0.04 | 0.29 | 0.39 | 0.24 | 0.31 |

The weights alone change a lot: under the new rule with 4 players, previous weights give 9.16 rounds and 2.0 scavenges,
retuned ones 10.35 and 3.2. Compare rules only within one set of weights.

## Reading

- **4 players: fairer.** Under the old rule the last seat wins far too little with the search bot (11%). Under the new
  one the greedy bot is even. The search bot leans the other way (20% for seat 1, 30% for seat 4), about 2 standard
  errors from even: not settled.
- **3 and 2 players:** no clear unfairness under the new rule. Greedy, retuned, gives 2 players 53/47 (about 6 standard
  errors); the search sample (52±3) is too small to confirm or reject that.
- **Scores are closer** under the new rule with either bot.
- **Longer games:** the search bot plays 0.3 to 0.55 more rounds and scavenges more. The greedy bot shows almost no
  difference in length between the rules.
- **Sealed rooms** with the search bot are 77 to 78% under the new rule, above the aim of 65 to 75%.

## Not known

- **Stalling.** The greedy bot gives no value to going first. The search bot looks one round ahead, so it may see a
  little of it, but nothing was built or checked for that. Its many more rounds without a purchase with 2 players (0.34
  from 0.03) need a look; no cause was tested.
- Weights were tuned on the new rule only, so the old-rule bots are not tuned for their rule. Tuning was short (the
  3-player run most of all) and may not have settled.
- Search samples are small: ±2 to 4 points on seat win shares.
- Room strength, type balance and contracts per contract were not re-examined.
- No person has played either rule.

Method: `bench/fairness.ts`, with the search bot added in a throwaway copy (it takes `createBot` names only).
