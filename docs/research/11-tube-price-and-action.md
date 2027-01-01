# Making sealing harder: tube price and tube action (2026-12-31)

Question: 85–89% of modules end up airtight. Does a dearer tube, or one that takes the turn's action (config
`tubeTakesAction`), bring that to 65–75%? Free tubes from tanks never take an action. Everything else default.

## Greedy bots (`bench/fairness.ts`, `balanced`; 3000 deals for 2 players, 1500 for 3 and 4)

| 2p / 3p / 4p | 2 coins (now) | 3 coins | action + 2 | action + 3 |
|---|---|---|---|---|
| airtight, % | 85 / 86 / 85 | 83 / 84 / 83 | 75 / 76 / 76 | 75 / 76 / 76 |
| tubes per player | 3.5 / 3.7 / 3.3 | 2.8 / 2.9 / 2.7 | 1.4 / 1.4 / 1.4 | 1.4 / 1.4 / 1.4 |
| no room buyable, % | 7 / 7 / 12 | 6 / 7 / 12 | 5 / 6 / 11 | 5 / 6 / 11 |
| players completing Hold Your Breath | 1.9 / 2.8 / 3.7 | 1.8 / 2.8 / 3.5 | 1.5 / 2.3 / 3.0 | 1.5 / 2.3 / 2.9 |

## The search (`selfplay.ts`, guided, 600 / 2,400 simulations; ± one standard error)

| | games | airtight, % | tubes per player | bought per player | Hold Your Breath, % of players |
|---|---|---|---|---|---|
| 2p, 2 coins | 317 | 88.8±.4 | 4.07 | – | – |
| 2p, 3 coins | 336 | 87.3±.4 | 3.26 | – | 98 |
| 2p, action + 2 | 170 | 77.8±.7 | 1.53 | .10±.02 | 85 |
| 2p, action + 3 | 170 | 79.4±.6 | 1.49 | .03±.01 | 86 |
| 3p, 2 coins | 96 | 90.3±.5 | 4.68 | – | – |
| 3p, 3 coins | 101 | 88.7±.5 | 3.82 | – | 99 |
| 4p, 2 coins | 52 | 89.3±.6 | 4.52 | – | – |
| 4p, 3 coins | 25 | 86.3±1.0 | 3.55 | – | 90 |
| 4p, action + 2 | 46 | 77.8±1.0 | 1.63 | .23±.03 | 82 |
| 4p, action + 3 | 45 | 77.3±.9 | 1.56 | .22±.04 | 81 |

## What seals modules (greedy, 2 players, 400 games, 2 coins)
24% of modules have one hatch and are airtight at once. By hatches 1–4, 100 / 88 / 73 / 53% end airtight. Half of the
airtight modules touch no tube. Each player gets 1.35 free tubes.

## Reading it
- The price hardly matters. The action does, but then almost nobody buys: it works by removing bought tubes.
- What remains (about 78% with strong play) comes from the deck: hatch counts, and tanks' free tubes.

Limits: the weights were tuned for the current rule; 3- and 4-player searches are few games; time limits cut runs short.
