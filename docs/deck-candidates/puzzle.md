# Candidate deck: puzzle first

`src/deck/candidates/puzzle.ts`. 60 rooms, no two with the same outline and doors (turned or mirrored, even across types).

## Idea

The difficulty comes from where the doors sit, not only from how many there are. Each type asks one spatial question, and
each of its twelve rooms asks it differently. Points only balance the geometry afterwards.

## What makes a door hard to close (greedy bots, 2,000 deals, 12 door patterns)

| Pattern | Sealed |
|---|---|
| one door | 100% (joining it seals the room) |
| two on flat walls, far ends or one corner | 90–92% |
| two facing each other in a courtyard | 86%, bought less often |
| three or four on flat walls | 77% / 58% |
| three on one protruding square | 62% |
| three, one in a notch | 52% |
| two looking into the same square (a "crook") | **43%** |

A crook must be met by one piece at the moment of placing: join one door only and the other is blocked for good. Lay a
crossing tube first and dock onto it. It is the sharpest puzzle, but also the main source of blocked doors, so only a few
rooms have it. Doors on a protruding square are hard but mostly stay open rather than blocked.

## Types

| Type | Family | In one sentence | Likes / dislikes |
|---|---|---|---|
| Quarters | solid 2×2 block | Doors on many walls: pack it in so more pieces touch. | Garden / Engine |
| Garden | courtyard (a row or column with a gap) | Fit something into the courtyard, or leave it empty for points. | Tank / Reactor |
| Tank | every door on one square | A plug: poke its knob into the right hole. | Garden / Quarters |
| Engine | four long, or a straight bar | Doors far apart: close each end for coins. | Reactor / Quarters |
| Reactor | small bent room | Two or more angled doors, sometimes into one square: set up the dock first. | Engine / Tank |

A type can be read without colour by the first family that fits, top to bottom. Each type has 4 rooms that like, 4 that
dislike and 4 that name nothing. Tensions: gardens and tanks fit each other physically and want to touch; reactors and
tanks, which make the two sharpest docks, repel.

## Structure and variety

| | Distinct outlines | Cells | Rooms with 1 / 2 / 3 / 4 doors | Printed by doors 1 / 2 / 3 / 4 |
|---|---|---|---|---|
| Quarters | 10 | 4–6 | 1 / 1 / 7 / 3 | 5 / 4 / 5 / 5–6 |
| Garden | 7 (all courtyard shapes there are) | 5–6 | 1 / 4 / 5 / 2 | 4 / 3–4 / 3–7 / 5 |
| Tank | 12 | 2–5 | 6 / 3 / 3 / 0 | 6–7 / 6–7 / 6–8 / – |
| Engine | 12 | 3–6 | 0 / 2 / 8 / 2 | – / 5 / 5–6 / 6 |
| Reactor | 10 | 3–5 | 0 / 5 / 6 / 1 | – / 6–8 / 5–6 / 6 |

40 distinct outlines overall, 60 distinct door layouts, mean 2.6 doors (now 2.2).

**Value rule.** Start from a base by type and door count (tanks high because their reward is small, gardens low because
courtyards pay well, crooks +2), then correct by measured worth in steps of 1. It is fitted, not a clean formula: that is
the weakest part for a player to learn.

## What failed

- Outline-per-type (rectangle, U, T, bar, L): very readable, but only 14 outlines; replaced for variety.
- Six crook-like rooms: blocked doors 1.1 per player. Now only Yard-Sale Isotope and Slightly Critical are pure crooks.
- Doors facing into courtyards on several gardens: same problem. The Compost Annex (two facing, one outside) is left as
  the hardest dock; bots seal it 5% of the time.
- Printed points of 3 on easy reactors and 4 on one-door tanks: both far too weak.

## Final figures (greedy, seeds from 90,000,000, not used for tuning)

| | 2p | 2p retuned | 3p | 4p | present deck, 2p |
|---|---|---|---|---|---|
| deals | 3000 | 3000 | 2000 | 2000 | 3000 |
| airtight % | 73.3 | 74.2 | 74.2 | 73.8 | 85.0 |
| blocked per player | .69 | .76 | .70 | .68 | .49 |
| no room buyable, % of turns | 5.8 | 4.5 | 6.2 | 13.1 | 6.6 (2p) |
| rounds | 8.5 | 8.5 | 9.0 | 9.2 | 8.3 |
| Hold Your Breath, % of players | 75 | 79 | 77 | 70 | 94 |
| Going in Circles, % of games | 91 | 94 | 99 | 100 | 74 |
| Birds of a Feather, % of games | 61 | 63 | 92 | 98 | 52 |
| largest type worth gap | .5 | .4 | .4 | .5 | 2.1 |
| share of purchases by type, % | 19.4–20.6 | 19.4–20.8 | 19.7–20.3 | 19.8–20.2 | 18.8–21.0 |
| cards flagged | 1 | 1 | 3 | 3 | – |

Airtight by doors 1–4: 100 / 79 / 67 / 58%. Flagged: Mushroom Situation strong (all counts); Hamster-Wheel Core strong
(3p); Two-Stroke Wonder weak (3p, 4p); Leaf Blower weak (4p). All are within about ±2.

**Strong search** (guided, 600/2,400, 36 two-player games): airtight **77.5%** (present deck 88.8), blocked .69, tubes
4.3, Hold Your Breath **94%** of players (present 98).

## Does skill pay?

Same purchases, different placing, 400 deals each. *Casual* joins as many doors as it can, at random among those spots;
*careless* places at random.

| Weak placer against the greedy placer | This deck | Present |
|---|---|---|
| casual: score gap / win / airtight gap | 18.7 / 5% / 22 points | 16.0 / 7% / 17 |
| careless: score gap / win / airtight gap | 22.2 / 3% / 31 points | 17.8 / 5% / 20 |

## Weaknesses

- **It works, but moderately.** Skill pays somewhat more than now, not dramatically; placing already decided games before.
- Under strong play the deck is above the target (77.5%) and Hold Your Breath is still nearly automatic.
- The bots do not understand docking: they value an unsealed room only by how many doors are open. Courtyard and crook
  figures may move a lot with people, probably towards more sealing.
- Tubes still solve most problems: about 4 per player, and a crossing fits any empty square.
- Blocked doors are higher than now (.7 against .5).
- The five-step family rule is harder to see than five fixed outlines; engines and reactors look most alike.
- Garden outlines repeat (7 for 12 rooms).
- Reactors are valued by bots that may misjudge extra actions; their points were not checked with the search.
