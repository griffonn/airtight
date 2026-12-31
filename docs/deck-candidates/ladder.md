# Deck candidate "ladder": safe or risky

**Idea.** Every type runs from safe and modest to risky and rewarding. The risk comes from a different place on each card:
more hatches, a big crooked outline, hatches in awkward places, a neighbour the room wants or cannot stand. The reward
(printed points) was set card by card and corrected with the worth figures.

Deck: `src/deck/candidates/ladder.ts`. 60 rooms, no design twice.

## One sentence per type

| Type | Recognise it by | How it plays |
|---|---|---|
| Quarters | a 2×2 block | Big rooms that pay for being crowded once sealed. |
| Gardens | six squares, crooked | Sprawls with low printed points that pay for empty space around them. |
| Tanks | mirrored, all hatches on one square | Ends a branch; more hatches on that square means a free tube is harder to earn. |
| Engines | mirrored, hatches on two or more squares | Every hatch you close pays 2 coins. |
| Reactors | three to five squares, crooked | Small and fiddly, worth sealing for another action. |

## Variety

| Type | Outlines | Designs | Hatches 1/2/3/4 | Printed (mean) |
|---|---|---|---|---|
| Quarters | 10 | 12 | 0/4/5/3 | 3–7 (5.0) |
| Gardens | 9 | 12 | 0/4/4/4 | 2–7 (4.3) |
| Tanks | 9 | 12 | 4/5/3/0 | 5–8 (6.3) |
| Engines | 9 | 12 | 0/4/5/3 | 4–7 (5.2) |
| Reactors | 8 | 12 | 0/4/5/3 | 4–6 (5.1) |

36 outlines in the deck (tanks and engines share a family). Hatches overall 4/21/22/13. Printed 2 to 8:
1, 3, 14, 19, 15, 7, 1 rooms.

## Value rule

Not shown to players. Start from a type value, then: likes −1, dislikes +1, more hatches or an awkward design a little
up; then cards were moved by 1 where 3000-deal worth said so.

## Likes and dislikes

In each type: 4 rooms like (one each other type), 4 dislike (one each), 4 name nothing; spread over hatch counts.
The tension: a liked neighbour is +2 per touching room, so the same card is worth different amounts to different
stations, and a disliking card prints more to tempt someone who has none of that type.

## What failed

- First version: three fixed rungs per type (2/3/4 hatches; no name, likes, dislikes; points p, p−1, p+1). It balanced
  almost at once, but the client wants unique designs, so it was replaced.
- Reactors started 1.3–2.2 points weak. Raised in steps; not to the full bot figure under default weights, since the
  bots probably undervalue the extra action.

## Figures on unused seeds (from 91,000,000; no card flagged STRONG or WEAK in any column)

Retuned weights: about 80 generations for this deck, 2 players.

| | 2p default | 2p retuned | 3p | 4p |
|---|---|---|---|---|
| Deals | 3000 | 3000 | 1500 | 1500 |
| Airtight, % | 70.1 | 72.0 | 72.0 | 71.2 |
| …with 2 / 3 / 4 hatches | 83/65/50 | 84/67/53 | 86/66/52 | 84/66/52 |
| Blocked hatches per player | .55 | .61 | .54 | .50 |
| No room buyable, % of turns | 6.2 | 4.9 | 5.6 | 13.0 |
| Rounds | 8.5 | 8.4 | 9.1 | 9.3 |
| Tubes bought / free per player | 2.4/1.0 | 2.8/1.0 | 2.6/1.0 | 2.4/1.0 |
| Type shares of purchases, % | 19–21 | 19–21 | 20 | 20 |
| Type worth vs mean | −0.8…+0.6 | −0.5…+0.5 | −0.4…+0.4 | −0.5…+0.5 |
| Hold Your Breath, % of players | 67 | 74 | 72 | 63 |
| Going in Circles, % games / players | 96/76 | 97/75 | 100/79 | 100/76 |
| Birds of a Feather, % games / players | 63/37 | 58/34 | 93/52 | 98/53 |

**Search check** (guided, 600/2,400, 2p, 32 games): airtight 77% (the present deck: 89%), blocked .38, Hold Your Breath
87% of players, type shares 19–21%, Birds 55% of games and 33% of players.

## Weaknesses

- **"At a glance it is a gamble" is only half true.** Size and hatch count are visible, but printed points hardly show
  it: mean 4.8 / 5.1 / 5.5 for 2 / 3 / 4 hatches, and one-hatch tanks print 6.0. Balance wanted small steps, because
  blocked hatches are cheap (−1), tubes are cheap and extra to the turn, and many airtight rewards do not grow with
  difficulty. So a risky room is not clearly a richer one.
- **Secret tags:** 40 rooms care about a neighbour, but only by ±2 per touching room. Whether that makes tagging
  sharper was not measured.
- Strong play still seals 77%, above the 65–75% band, and Hold Your Breath stays common (87%).
- Birds of a Feather is below 40% *of players* at 2p (it passes counted by games).
- 4 players: 13% of turns have no buyable room (present deck: 12%).
- Outlines are limited: only nine mirrored shapes exist, so tanks and engines repeat some outlines with other hatches,
  and reactors have eight.
- The tank/engine difference (one hatch square or several) must be learned; the outline does not tell it.
- Single cards carry about ±0.3; many were moved only once. No human has played it.
