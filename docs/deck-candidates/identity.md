# Deck candidate "identity"

Deck: `src/deck/candidates/identity.ts`. Weights retuned for it (2 players): `identity.weights-2p.json`.

## Idea
A room's type is the way its hatches face, and that decides what kind of job it is. Everything else (outline, size,
hatch positions, points) differs from card to card: 60 rooms, no two alike. Value goes to the reward on easy types and
partly up front on hard ones.

## The types

Count the directions; turning or mirroring a room does not change the answer.

| Type | Hatches face | The job, in one sentence | Hatches | Airtight (2p) |
|---|---|---|---|---|
| Quarters | two ways, round a corner | Turn a corner and crowd it with neighbours. | 2 (8 rooms), 3 (4) | 81% |
| Reactor | two opposite ways | Run your line through it and take another turn. | 2 (8), 3 (4) | 83% |
| Garden | three ways | Branch out, but leave empty space around it. | 3 | 78% |
| Tank | all one way | Both doors on one side: fiddly to close, pays a tube, worth owning anyway. | 2 (10), 1 (2) | 59% |
| Engine | all four | Spreads your station; sealing it is the big coin payday. | 4 | 52% |

Mean hatches: 2.7 (present deck 2.2).

## Variety

| Per type (12 rooms) | Quarters | Garden | Tank | Engine | Reactor |
|---|---|---|---|---|---|
| Distinct outlines | 12 | 12 | 12 | 12 | 12 |
| Distinct outline + hatches | 12 | 12 | 12 | 12 | 12 |
| Distinct hatch layouts, outline ignored | 8 | 12 | 6 | 11 | 9 |
| Cells, smallest–largest | 3–6 | 3–6 | 2–6 | 2–6 | 2–6 |
| Printed points | 4–6 | 3–6 | 5–7 | 4–7 | 5–9 |

35 outlines across the deck; no design is repeated, even across types. Oddballs: the two-cell engine with four hatches
(Two-Stroke Wonder), the two one-hatch tanks (Mystery Soup Drum, Gently Leaking Silo), the nine-point reactor
(Grandma's Pile), the straight-bar garden (Astro-Turf Remnant).

## Value rule
Base: quarters 5, garden 4, tank 6, engine 6, reactor 6. +1 for six cells, -1 for two. +1 for a third hatch (reactor,
quarters). -1 if the room likes a type, +1 if it dislikes one. Six hand corrections of 1 point after a 3000-deal run
(Mystery Soup Drum, Flat Cola Keg, Leftover Gravy Vat, Microwave +1; Lawnmower, Compost Annex -1).

## Likes and dislikes

| Type | Likes | Dislikes | Wanted by / avoided by (rooms) |
|---|---|---|---|
| Quarters | reactor 6, garden 3 | | 3 / 6 |
| Garden | quarters 3 | engine 3 | 6 / 3 |
| Tank | garden 3 | | 3 / 0 |
| Engine | tank 3 | garden 3 | 3 / 3 |
| Reactor | engine 3 | quarters 6 | 6 / 0 |

Headline tension: quarters want the free heating of a reactor; reactors punish quarters. Gardens are popular, the tank
is nearly a loner.

## What failed
- **Two-hatch reactors and quarters, one- or two-hatch tanks:** 79% airtight; reactors sealed 96%, gardens strong (+1.8),
  reactors weak (-2.1). Fixed with printed points, two-hatch tanks and a third hatch on some reactors and quarters.
- **A templated version** (three shapes per type, four cards each) met the figures, but retuned bots sealed 77% until
  the third hatches were added. Dropped for the client's wish for unique rooms; the unique deck balanced as well.

## Figures
Seeds from 95,000,000, never used for tuning. 3000 deals (2p), 2000 (3p), 1500 (4p).

| | 2p default | 2p retuned | 3p default | 4p default |
|---|---|---|---|---|
| Airtight | 70.4% | 72.2% | 72.7% | 71.0% |
| Blocked hatches per player | 0.81 | 0.77 | 0.71 | 0.69 |
| No room affordable (turns) | 7.0% | 6.2% | 7.2% | 13.9% |
| Rounds | 8.4 | 8.2 | 8.8 | 9.0 |
| Tubes bought / free per player | 2.7 / 0.9 | 2.6 / 0.9 | 2.9 / 0.9 | 2.5 / 0.9 |
| Purchases by type, range | 18.9–20.8% | 19.0–20.7% | 19.4–20.3% | 19.8–20.2% |
| Type worth vs mean, range | -0.6…+0.3 | -0.7…+0.4 | -0.5…+0.5 | -0.3…+0.5 |
| Cards flagged | 1 | 2 | 2 | 1 |
| Hold Your Breath, % of players | 71 | 74 | 75 | 66 |
| Circles / Birds, % of games | 93 / 66 | 95 / 67 | 99 / 93 | 100 / 98 |
| Circles / Birds, % of players | 65 / 39 | 70 / 41 | 68 / 52 | 64 / 53 |

Flags: Repossessed Penthouse (strong, 2p and 3p), Ticking Teakettle (strong, retuned 2p, 3p, 4p), Pickle Barrel (weak,
retuned 2p). I left them: these are the final seeds.

**Search check** (guided, 600/2400 simulations, stored weights, only 34 two-player games): airtight 75%, blocked 0.85,
tubes 4.1, types bought evenly (reactors 124 of 587), Hold Your Breath 86% of players.

## Does "type is difficulty" work?
Partly. Rules, balance and variety are fine, and engines and tanks clearly play differently. But:
- **There are only two or three difficulty levels.** Quarters, reactor and garden all end up 78–83% airtight. What tells
  those apart is the reward and the direction rule, not risk.
- **Difficulty is not the hatch count.** Two-hatch tanks are sealed far less than three-hatch gardens, probably both
  because same-side hatches are awkward and because a free tube is a weak reward.
- **The pattern takes a moment to read.** Outlines say nothing about type, so players rely on the card's type and learn
  the direction rule; reading it off a turned piece is harder than spotting a shape.
- **The easy reactor is also paid up front** (mean printed about 6.8). The extra action alone did not balance it.
- **Four-hatch engines** work (half are sealed, stations stay open), but blocked hatches sit at the 0.8 limit, and above
  it with the search.

## Other weaknesses
- Outlines and hatch positions were drawn by a seeded script within the rules above, not crafted one by one; some cards
  may be dull or look odd. Names are not matched to shapes.
- All figures come from bots. No human has played it.
- `test/deck.test.ts` tests the present deck's rules and would not pass for this one unchanged.
- No reward change is proposed.
