# Stalling and rounds without a purchase, measured

Measured under the current rules (fewest rooms first, a bought tube takes the action) with `bench/stalling.ts`.
± is one standard error, the deal as the unit. Deals from seed 30000000.

**In short:** the extra rounds without a purchase with 2 players come from the tie-break of the turn order. They are an
opening move that costs about nothing, not a way to win. Always staying behind loses badly. No rule change recommended.

## Where the rounds without a purchase come from (2 players, search bot)

Of 68 such rounds in 120 games, 37 were round 1 and 15 round 2. In 58 both players had equally many rooms, in 62 both
could afford one. Almost none come at the end of the game.

The same 240 deals under three order rules (the other two in a throwaway copy):

| Order rule | Rounds without a purchase, per game | Rounds |
|---|---|---|
| Fewest rooms first, of equals whoever played later (current) | 0.53 ±0.04 | 9.04 ±0.05 |
| Fewest rooms first, equals keep their order | 0.11 ±0.02 | 9.06 ±0.04 |
| The start moves clockwise (old) | 0.08 ±0.02 | 8.42 ±0.04 |

So the tie-break is the cause: if the first player scavenges, the second can scavenge too, stay level and go first next
round. The games are not longer for it; they are longer under "fewest rooms first" with either tie-break.

## Does one skipped purchase pay?

A turn where the bot bought is played on twice: as it was, and with a scavenge instead. The gain of the skip, in points of
margin over the best rival:

| When | 2 players, search (300 deals) | 2 players, greedy (1000) | 4 players, greedy (400) |
|---|---|---|---|
| Rounds 1 and 2 | +1.6 ±1.0 | −0.9 ±0.6 | −1.4 ±1.0 |
| Rounds 3 and 4 | −2.3 ±0.9 | −2.8 ±0.5 | −0.4 ±0.9 |
| Later | −4.7 ±0.6 | −4.9 ±0.3 | −2.4 ±0.4 |
| At most one card per player left in the deck | −7.1 ±0.7 | −6.1 ±0.3 | −4.6 ±0.5 |

Making the last player buy in a round where nobody did changes little: −1.5 ±1.0 (2 players, search).

## Does a habit of stalling pay?

One seat follows the habit, the others play normally. Its win share, and its margin against the same deals without the habit:

| Habit | 2 players, search (240) | 2 players, greedy (1500) | 4 players, greedy (500) |
|---|---|---|---|
| Even share | .50 | .50 | .25 |
| Buy only if still fewest rooms afterwards | .12 ±.02, −12.6 ±0.9 | .13 ±.01, −12.6 ±0.4 | .04 ±.01, −8.9 ±0.5 |
| Buy nothing in round 1 | .55 ±.03, +0.5 ±0.8 | .46 ±.01, −1.3 ±0.4 | .22 ±.02, −0.7 ±0.5 |
| Nothing in rounds 1 and 2 | | .38 ±.01, −3.8 ±0.4 | |
| Nothing in rounds 1 to 3 | | .19 ±.01, −11.1 ±0.4 | |

A staller does not hold up the game much either: 0.7 to 1.1 rounds more with the habit of staying behind.

## If the quiet openings bother people

"Equals keep their order" removes most of them, but looks a little less fair: with the greedy bot the first player wins
.465 ±.009 with 2 players (3000 deals), against .49 under the current rule on other deals. With 4 players:
.24/.23/.27/.26 (±.01, 1500 deals).

## Not known

- Whether people stall. Bots do it only when it looks good to them.
- 3 players, and 4 players with the search bot, were not run.
- Habits were fixed; a cleverer staller might do better. Two players who both stall on purpose were not tested.
- Whether skipping round 1 is slightly good or slightly bad for a strong player: the samples are too small.
