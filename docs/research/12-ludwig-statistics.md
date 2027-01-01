# Why Castles of Mad King Ludwig's room set works, in numbers (2026-12-31)

Data: the fan file [caeleel/castles](https://github.com/caeleel/castles) `pieces.ts` (75 rooms; parsed as text, not copied, not checked against the box). Rules: [rulebook copy](https://rulespal.com/castles-of-mad-king-ludwig/rulebook). Labels: **measured** (counted from the data or our deck), **sourced**, **model**, **my judgment**.

## Results

1. A room's numbers are set by its **type and size**. Rooms sharing both have the same points and bonus (exceptions: Crypt and Venus Grotto, bonus 1 instead of 2). They differ in whom they like and where the doors are. (measured)
2. Living rooms trade safe for ambitious at an exact rate: **printed + bonus per neighbour = 5**, all 14 rooms. (measured)
3. Door count is type identity: six of eight types have one fixed count. (measured)
4. Completion rewards matter most on **few-door** rooms; four-door rooms are paid up front and feed the castle with openings. (my judgment on reward values)
5. A room adds **+0.73 open doors** on average, +1.8 counting all hallways and stairs; ours adds +0.2. (measured)
6. In one simple simulator Ludwig completes **57–66%** of rooms under sensible play, our deck 69–77% without tubes. (model)
7. I found no player reports of how many rooms get completed (BGG refuses automated reading; search gave nothing).

## 1. Value

Template per type (measured):

| Type | Doors | Sizes (×100 sq ft) | Printed | Bonus per match | Completion reward |
|---|---|---|---|---|---|
| Utility (9) | 1 | 1, 2, 3 | = size/100: 1, 2, 3 | none | 2 bonus cards, keep 1 |
| Food (9) | 2 | 1, 2, 3 | 2, 1, 1 | 0, +3, +3 connected | another turn |
| Sleeping (8) | 2 | 2, 3, 4 | = size/100: 2, 3, 4 | +2 connected | arrange a room stack |
| Downstairs (10) | 1–2 | 1.5, 2.5, 4.5, 5 | 3, 2, 1, 1 | +1, +2, +2, +2 anywhere | every 2nd: any reward |
| Outdoor (11) | 2–4 | 2.5, 4, 4.5, 5, 6 | 1, 2, 3, 4, 5 | +1 connected | 10,000 coins |
| Activity (12) | 3 | 1.5, 2.5, 3.5, 5, 6 | 3, 4, 5, 6, 7 | −1 (to 350), −2 touching | 5 points |
| Living (14) | 4 | 1, 1.5, 3.5, 4, 4.5, 6 | 5, 4, 3, 3, 2, 1 | 0, +1, +2, +2, +3, +4 connected | score room again |
| Corridor (2) | 11 | 3.5 | 1 | +1 connected | free hallway or stairs |

Expected value. **All assumptions are mine:** matching neighbours per room 0.7 / 0.9 / 1.1 for 2 / 3 / 4 doors (×1.5 if two types are wanted); 1.5 rooms of the downstairs target in a castle; hated neighbours touching an activity room 0.3–1.2; completion chance 100 / 80 / 45 / 20% for 1–4 doors; rewards in points: turn 6, bonus card 5, coins 5, downstairs 3, sleeping 2.

| Type | Printed + expected bonus | Expected completion | Total |
|---|---|---|---|
| Utility | 1–3 | 5 | 6–8 |
| Food | 2–3 | 5 | 7–8 |
| Sleeping | 3.4–5.4 | 1.6 | 5–7 |
| Downstairs | 3.2–4.5 | 2.5 | 6–7 |
| Outdoor | 1.7–6 | 1–4 | 5–8 |
| Activity | 2.6–4.6 | 2.2 | 5–7 |
| Living | 5–7 | 1–1.4 | 6–8 |

- Totals sit in a band of 5–8. There is no single formula across types, only one ladder per type.
- The "risk premium" is not larger on harder rooms. Reward × chance is about 5 for one-door and food rooms, 1 for living rooms. Living rooms' compensation is up front, plus openings. This qualifies report 10's "reward grows with doors".
- Size is not value: size–points correlation 0.25. Printed rises with size for utility, sleeping, outdoor, activity; falls for food, downstairs, living. (measured)
- Outliers: Crypt and Venus Grotto (weaker), 450 living rooms (highest expected), large activity rooms (points eaten by penalties).

## 2. Doors

| Type | Two-door layout: opposite / corner / same side |
|---|---|
| Food | 8 / 1 / 0 (5 of the 8 offset) |
| Sleeping | 1 / 7 / 0 |
| Downstairs | 1 / 7 / 0 |
| Outdoor | 1 / 2 / 2 |

Three-door rooms are mostly a T (one door on three sides); Singer's Chamber has all three on one side. Living rooms have one per side. Food extends a chain; sleeping and downstairs turn corners. (measured; effect is my judgment)

| | 1 door | 2 | 3 | 4 | 11–14 | net per piece |
|---|---|---|---|---|---|---|
| 75 rooms | 11 | 30 | 16 | 16 | 2 | +0.73 |
| + 9 hallways, 6 stairs | 11 | 36 | 16 | 16 | 11 | +1.8 |
| Ours, 60 | 14 | 25 | 16 | 5 | 0 | +0.2 |

Net = doors − 2 (one join): utility −1, downstairs −0.2, food and sleeping 0, outdoor +0.7, activity +1, living +2.

## 3. Safe against ambitious

Living: 100 sq ft is 5 points and nothing to arrange; 600 is 1 point and +4 per wanted neighbour, breaking even at one match. Each step moves one point from printed to per-neighbour. Food does it once (2 and +0, or 1 and +3). All other bonuses are flat within the type.

## 4. Who likes whom (rooms in the row naming the column; −: penalty)

| | Liv | Slp | Food | Act | Out | Down | Util | Corr |
|---|---|---|---|---|---|---|---|---|
| Living (14) | 2 | 1 | 1 | **6** | 3 | | 1 | 1 |
| Sleeping (8) | 2 | 1 | 2 | | 1 | | | 2 |
| Food (9) | 1 | 1 | 1 | 1 | 1 | | 1 | |
| Activity (12) | **−12** | **−12** | −5 | | | −5 | −5 | −4 |
| Outdoor (11) | 2 | 1 | 1 | 2 | 4 | | 1 | |
| Downstairs (10) | 1 | 2 | 2 | 1 | 1 | 1 | 1 | 1 |
| Utility (9) | | | | | | | | |
| Corridor (2) | | | 1 | | | | 1 | |
| **Wanted / avoided** | 8/12 | 6/12 | 8/5 | 10/0 | 10/0 | 1/5 | 5/5 | 4/4 |

(measured) 15 rooms name nothing.
- **Main tension:** 6 living rooms want activity rooms; all 12 activity rooms punish living rooms. A connection is also a touch.
- **Loners:** utility wants nothing; activity wants nothing and only repels; downstairs is wanted by one room.
- **Self-clustering:** outdoor (4 of 11). Elsewhere self-liking is rare.
- No clean cycle. The graph is deliberately lopsided.

## 5. Shapes, sizes, scarcity

- **Shape follows size, not type** (measured): 100 square, 150 circle, 200–350 increasingly long rectangles (300 is an L), 400 square, 450 rectangle, 500 circle, 600 octagon.
- Nine rooms in each size up to 300, six in each from 350: 45 small, 30 large. Sizes 100, 200, 300 each hold three rooms of each of three types (measured).
- Tiles per stack, small/large, for 2/3/4 players: 5/4, 7/5, 9/6, so 45, 60 or 75 rooms (60–100%). An emptied size scores 2 per room of that size (sourced). Ours: 19, 26, 33 of 60 (32–55%).

## 6. Completion model

Model: rooms on a 5 ft grid with real door positions, one player, start at the foyer, 10 rooms (ours: hub, 8). Circles and octagons become boxes; fences, the downstairs floor, hallways, rewards and tubes are ignored. 2,000 games each. "Sensible" is my greedy heuristic.

| Share completed, % | all | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Ludwig, random | 44 | 100 | 56 | 21 | 10 |
| Ludwig, sensible, pick of 5 | 57 | 100 | 80 | 45 | 22 |
| Ludwig, completion first | 66 | 100 | 84 | 52 | 17 |
| Ours, random | 53 | 100 | 54 | 24 | 8 |
| Ours, sensible, pick of 5 | 69 | 100 | 74 | 49 | 33 |
| Ours, completion first | 77 | 100 | 83 | 51 | 27 |

Our bots, with bought and free tubes, measure 85% ([11](11-tube-price-and-action.md)). By hatch count the decks behave alike; ours seals more mainly because it has fewer doors.

## 7. Our deck side by side

| Per module (measured; B as in the `deck.md` of the first deck) | Quarters | Garden | Tank | Engine | Reactor |
|---|---|---|---|---|---|
| Hatches / cells | 2.3 / 5.5 | 2.2 / 5.4 | 1.4 / 3.8 | 2.75 / 4.4 | 2.3 / 3.8 |
| Printed (range) | 5.8 (4–8) | 6.3 (4–9) | 6.8 (5–9) | 6.2 (4–8) | 4.1 (3–5) |
| Printed + names | 5.9 | 6.5 | 7.0 | 6.4 | 4.2 |
| + airtight chance × B | 8.3 | 9.0 | 7.6 | 7.7 | 7.4 |

Airtight chance by hatches 1–4: 100 / 85 / 70 / 50%, near the greedy measurement.

| | Ludwig | Ours |
|---|---|---|
| Door count fixed by type | 6 of 8 | 0 of 5 |
| Hatches–printed correlation | 0.45 | 0.14 |
| Safe/ambitious pairs inside a type | living, food | none |
| Rooms naming a type | 80% | 67% |
| Wanted/avoided per type | 1–10 / 0–12 | 8 / 8 each |

## Principles for the redesign

1. Give each type **one door count** (or two neighbouring ones). (measured)
2. Build each type as a **size ladder** with one statline per rung; vary cards by target and hatch position. (measured)
3. Make one type a safe-to-ambitious ladder with **printed + per-neighbour = constant**; its top rung breaks even at one match. (measured; constant is 5 there)
4. Put the biggest completion payoff on 1–2 hatch types, where it is reachable. Pay 3–4 hatch types up front. (my judgment)
5. Keep expected totals within about **±1.5** across types, after completion chance. (my judgment from the 5–8 band)
6. Plan on about 100 / 80 / 50 / 20–30% completion for 1–4 hatches, and tune overall sealing through the **hatch mix**. 65% overall needs a mean near Ludwig's 2.7, not 2.2. (model)
7. Keep one-hatch modules near **15%** and make them small and low-printed. (measured; fit is my judgment)
8. Make preferences **lopsided**: one popular type, one repellent type, one loner. (measured)
9. Build one **headline tension**: A wants B, B punishes A. (measured)
10. Do not let points track size; large should mean awkward or ambitious, not simply better. (measured)
11. Use **more of the deck** at higher player counts, or reward exhausting a size, to make scarcity visible. (sourced; my judgment)

## What does not transfer

- **Touching, not connected, bonuses.** Ludwig's positive bonuses need a door; ours only need a shared edge, so they are easier and likes should pay less.
- **Hatches cap at 4 and there are no hallways.** Ludwig's openness comes partly from 9–14 door pieces. Raising our mean to 2.7 without them will leave more blocked hatches; test it.
- **Tubes are extra to the turn** (2 coins, or free from tanks), so sealing is cheaper than in Ludwig.
- **Secret tag pricing** corrects some printed imbalance. Ludwig's auctioneer pricing does too.
- **About 8 rooms each**, not about 10, and 5 types: shorter ladders (3 rungs) and fewer per-castle goals.
- **Grid cells of 2–6** allow less size contrast than 100–600 sq ft.
- **Shape tells type** is our rule; Ludwig does the opposite. Keeping it limits how far a type's size ladder can stretch.
