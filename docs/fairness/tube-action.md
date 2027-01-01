# A bought tube takes the turn's action, measured

New rule (`rules/v1.md`) against the old one (a bought tube was extra), on the same 6000 deals per cell, greedy bot
(`balanced`). ± is not shown: it is at most 0.6 points on win shares and sealed rooms, 0.1 on leads.

Weights: 2 and 3 players retuned under the new rule (2p won .564 against the previous ones, 3p .330 with .333 even).
4 players keep the previous weights: 8 minutes of tuning did worse (.229 with .250 even).

| Old → new | 2 players | 3 players | 4 players |
|---|---|---|---|
| Tubes per player | 4.82 → 1.16 | 4.46 → 1.20 | 3.57 → 1.19 |
| Sealed rooms % | 73.6 → 57.4 | 70.9 → 56.4 | 70.7 → 57.1 |
| Hold Your Breath completed % | 85 → 42 | 92 → 56 | 96 → 72 |
| Rounds | 8.46 → 8.49 | 9.17 → 9.27 | 10.35 → 10.39 |
| Scavenges per player | 0.93 → 0.80 | 1.83 → 1.56 | 3.24 → 2.90 |
| Points per player | 78.7 → 76.5 | 78.9 → 76.6 | 78.5 → 75.6 |
| Rounds with no purchase, per game | 0.05 → 0.05 | 0.36 → 0.38 | 0.31 → 0.32 |

Win share by seat under the new rule: 49/51, 34/30/36, 26/26/24/24.

Not known: how the search bot plays it, whether people stall, and room strength and type balance under the new rule.
