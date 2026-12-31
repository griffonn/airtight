# The rooms of Castles of Mad King Ludwig, by type (2014 base game)

Room data: the public fan score checker [caeleel/castles](https://github.com/caeleel/castles) (`pieces.ts`; read as data,
nothing copied into our code). It agrees with what search quotes from the BGG thread
[Overview rooms](https://boardgamegeek.com/thread/1287918/overview-rooms) (14 living rooms with four doors, 9 food rooms
with two, 11 outdoor rooms) and with the [rulebook](https://rulespal.com/castles-of-mad-king-ludwig/rulebook)'s 75 tiles.
Rewards are from the rulebook. We did not check against the physical game.

| Type | Rooms | Sizes | Doors | Printed | Bonus | Reward when completed |
|---|---|---|---|---|---|---|
| Utility | 9 | 100–300 | always 1 | 1–3 | none | draw 2 bonus cards, keep 1 |
| Downstairs | 10 | 150–500 | 1 (2 rooms), 2 (8) | 1–3 | +1 or +2 per room of a type anywhere in the castle | every second: any other reward |
| Food | 9 | 100–300 | always 2, nearly always on opposite sides | 1–2 | 0 or +3 per connected room of a type | another turn |
| Sleeping | 8 | 200–400 | always 2, mostly round a corner | 2–4 | +2 per connected room of a type | choose up to 2 rooms for the next market |
| Outdoor | 11 | 250–600 | 2 (5), 3 (4), 4 (2) | 1–5 | +1 per connected room; a fence may touch nothing | 10,000 coins |
| Activity | 12 | 150–600 | always 3 | 3–7 | −1 or −2 per *touching* room of 2–6 types | 5 points |
| Living | 14 | 100–600 | always 4, one per side | 5 down to 1 | 0 up to +4 per connected room | scores again |
| Corridor | 2 | 350 | 11 | 1 | +1 per connected room | a free hallway or stairs, once per turn |

Also 9 hallways (up to 14 doors), 6 stairs (2) and foyers (3). Buying one takes the turn's purchase and costs 3,000 of
15,000 starting coins.

## Against our deck

| Share of rooms by doors, % | 1 | 2 | 3 | 4 | more |
|---|---|---|---|---|---|
| Ludwig (75) | 15 | 40 | 21 | 21 | 3 |
| Airtight (60) | 23 | 42 | 27 | 8 | 0 |

- **In Ludwig the type is the difficulty.** Six of eight types have one fixed door count. In ours every type but tanks and
  engines spreads over 1–4, and greedy bots seal quarters, gardens, tanks and reactors alike (86–88%); engines 74%.
- **The reward grows with the doors:** one door gives a card, three give 5 points, four score the room twice.
- **Large and small rooms of a type differ in kind.** Living rooms go from 5 points and no bonus (100) to 1 point and
  +4 per neighbour (600): safe against ambitious.
- **Three ways to relate to neighbours:** connected (food, sleeping, outdoor, living), touching (activity) and anywhere
  (downstairs). Ours only has touching.
- **A connector costs the turn.** Our tube comes on top of the turn.
