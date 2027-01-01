# Contest of the three candidate decks

Pictures and notes: `docs/deck-candidates/`. All decks played the same deals, unused before, under the present rules.

## Search against itself (600 simulations per turn action, 2,400 per tag order, stored weights)

150 two-player and 40 four-player games per deck. ± is one standard error, clustered by game. Contracts are shares of
players in games with that contract (84–93 games with two players, 21–28 with four).

| 2 players | Current | Identity | Ladder | Puzzle |
|---|---|---|---|---|
| Rooms airtight, % | 88.0±.5 | 76.3±.6 | 75.7±.7 | 77.2±.7 |
| Blocked hatches per player | .48±.05 | .81±.06 | .63±.05 | .80±.05 |
| Tubes per player | 4.1 | 4.4 | 4.3 | 4.3 |
| Rounds | 8.1 | 8.3 | 8.4 | 8.4 |
| Turns without a buyable room, % | 2.6 | 2.6 | 3.0 | 3.1 |
| Hold Your Breath, % | 97±1 | 90±2 | 85±3 | 90±2 |
| Going in Circles, % | 55 | 77 | 86 | 71 |
| Birds of a Feather, % | 36 | 43 | 40 | 38 |
| Players with 7 / 8 airtight rooms, % | 80 / 53 | 56 / 20 | 51 / 20 | 55 / 23 |

| 4 players | Current | Identity | Ladder | Puzzle |
|---|---|---|---|---|
| Rooms airtight, % | 89.2±.8 | 75.7±1.1 | 79.1±.9 | 81.3±.7 |
| Blocked hatches per player | .46 | .69 | .59 | .69 |
| Turns without a buyable room, % | 8.6 | 10.5 | 9.7 | 10.1 |
| Hold Your Breath, % | 96±2 | 84±4 | 90±3 | 87±3 |
| Players with 7 / 8 airtight rooms, % | 77 / 43 | 42 / 11 | 49 / 16 | 59 / 24 |

Every type gets 19–21% of purchases in every deck.

## Greedy bots (1,200 deals with 2 players, 600 with 4, stored weights)

| 2 players / 4 players | Current | Identity | Ladder | Puzzle |
|---|---|---|---|---|
| Rooms airtight, % | 85 / 85 | 70 / 71 | 71 / 71 | 74 / 74 |
| Hold Your Breath, % | 92 / 92 | 70 / 66 | 69 / 66 | 78 / 68 |
| Largest gap of a type's worth | 2.1 / 1.8 | .5 / .4 | .8 / .7 | .6 / .6 |
| Rooms flagged in the new decks | | 1 / 1 | 3 / 0 | 6 / 4 |

## Reading

- All three repair the balance between types. By the figures they are close; none is best at everything.
- Good players seal more than the greedy bots do: every deck ends above the 65–75% goal, Puzzle furthest with 4 players.
- Hold Your Breath (six airtight rooms) stays nearly automatic with every deck. At seven, about half the players would
  have had it, without having aimed for it.
- Puzzle has the most character: outlines go with types, and the hatches pose different problems. It also needs the most
  repair: ten flags, The Compost Annex sealed 7–11% of the time, and half its tanks have one hatch.

Not done: retuned bots for 3 and 4 players, search with three players, people.
