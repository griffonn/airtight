# Sealing bonuses: one pattern for all five

## The pattern
**Every room has a seal number: its printed points minus 2 (1 to 7). Seal it and your type pays that number in its own currency.**
Learned once, read off the card, no counting of hatches or squares. Printed points are not changed.

## The five sentences
- **Quarters:** At the end of the game, sealed quarters score their seal number in points, but no more than the number of pieces touching them.
- **Garden:** At the end of the game, a sealed garden scores its seal number in points, but no more than the number of empty squares next to it.
- **Tank:** When you seal a tank, take its seal number in free tubes and the same number of coins.
- **Engine:** When you seal an engine, take twice its seal number in coins.
- **Reactor:** When you seal a reactor, take one extra action (at most one per turn) and its seal number in coins.

## For the programmer
`N = module.points - 2` (base printed points; likes/dislikes excluded). Triggered once, when `unmet == 0`.
- Quarters (final scoring): `min(N, distinct pieces sharing an edge)`, hub and tubes count.
- Garden (final scoring): `min(N, distinct empty cells sharing an edge)`, exhaust cells count as empty.
- Tank (on sealing): `freeTubes += N; coins += N`. Unused tubes score nothing.
- Engine (on sealing): `coins += 2N`.
- Reactor (on sealing): `coins += N`; extra action as today (a second reactor in a turn still pays its coins).

## Expected values (points: "if sealed / times chance of sealing")
Conversion: coin 1/3, tube 0.7, action 2. Chance = measured share by hatches (100/78/74/63%) scaled by the type factor
(Q 1.11, G 1.08, T .80, E .92, R 1.02), capped at 1. It ignores any effect of size on sealing.
**Quarters and gardens are upper bounds: the touching / empty-square limit is not included.**

| type | all | small (2-6 sq) | medium (7-12) | large (15-24) | min-max | character |
|---|---|---|---|---|---|---|
| Quarters | 3.3/2.4 | 1.5/1.3 | 3.4/2.5 | 5.8/4.0 | 1-7 | crowd it |
| Garden | 3.0/2.2 | 1.3/1.1 | 3.3/2.5 | 5.7/4.1 | 1-7 | leave it air |
| Tank | 4.1/2.6 | 2.4/1.7 | 3.9/2.6 | 6.7/4.2 | 1-7 | stock up to build outward (nominal: surplus tubes are worth less) |
| Engine | 2.6/1.8 | 1.9/1.4 | 2.8/1.9 | 4.0/2.7 | 1.3-4 | cash (seal early; nominal ignores what early coins earn) |
| Reactor | 3.3/2.4 | 2.9/2.2 | 3.1/2.3 | 4.0/2.7 | 2.7-4.3 | tempo |

All 75: 3.3/2.3. By size S 2.0/1.5 (n=30), M 3.3/2.3 (n=26), L 5.2/3.5 (n=19).
By hatches 1: 1.8/1.5, 2: 3.2/2.2, 3: 3.0/2.2, 4: 4.3/2.9.

## Candidates compared (same point value for every type, before currencies; value / times chance)
| pattern | all | S | M | L | 1h | 2h | 3h | 4h | Q | G | T | E | R | range |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| per hatch (1.25 each) | 3.4/2.4 | 2.6/2.0 | 3.8/2.7 | 4.1/2.8 | 1.3 | 2.5 | 3.8 | 5.0 | 4.1 | 3.7 | 2.2 | 3.3 | 3.8 | 1.25-5 |
| hatch steps 1/2/4/7 | 3.8/2.7 | 2.5/1.9 | 4.3/3.1 | 5.0/3.4 | 1 | 2 | 4 | 7 | 5.0 | 4.4 | 1.7 | 3.3 | 4.3 | 1-7 |
| size class 2/4/6 | 3.7/2.6 | 2.0/1.6 | 4.0/2.8 | 6.0/4.1 | 2.3 | 3.0 | 4.1 | 4.7 | 3.7 | 3.6 | 3.7 | 3.5 | 4.0 | 2-6 |
| flat 2 + 1 per extra hatch | 3.7/2.7 | 3.1/2.4 | 4.0/2.8 | 4.3/2.9 | 2 | 3 | 4 | 5 | 4.3 | 3.9 | 2.7 | 3.6 | 4.0 | 2-5 |
| **printed - 2** | 3.6/2.6 | 2.1/1.6 | 3.6/2.5 | 6.0/4.1 | 1.9 | 3.3 | 3.7 | 4.7 | 3.3 | 3.0 | 3.9 | 3.9 | 4.0 | 1-7 |

- **Per hatch:** the most natural to say, but tanks have only 1-2 hatches (4 and 11 rooms), so they stay the weak type unless
  tanks get their own rate, and then the pattern is gone. Large rooms barely beat small ones.
- **Hatch steps:** best risk ladder, worst for tanks (1.7), and a ladder to memorise.
- **Size class:** flattest across types, but you count up to 24 squares and need thresholds.
- **Flat + hatches:** range 2-5, so big rooms are still not a gamble.
- **Neighbours** (N = touching pieces): not computable from the deck alone, rewards crowding in every type (so all five
  build alike), and the brief reports a cap of 4 is nearly always reached in large rooms (about 3.5).
- Not tabled: "printed / 2" (range about 1-4, too flat).

Per-room values of all 75 rooms under every pattern: scratchpad/simple/out.txt (script simple/v.mjs).

## Abuse
- **Tank hoarding:** Mother Load or Grain Silo (9 pts, 2 hatches) pays 7 tubes + 7 coins (7.2 pts nominal, 4.5 with chance),
  the best tank target. Free tubes can be laid without limit in one turn: they can complete loops and Group Hug and pad
  quarters' touching count. Blocked hatches (-1) and the garden squares they cover limit this. No loop: tubes earn nothing.
- **Snowball:** an engine can pay 14 coins (today at most 8). Once per room, and it is one seal per room bought.
- **Printed-point shopping:** high printed points now pay twice. Best targets are the 9-pointers (value 7, chance 63-89%).
- A rival cannot remove any bonus. No new bookkeeping and no longer turns, except placing several tubes.

## Least certain
1. Printed points were set to offset weak shapes and types, not to measure sealing difficulty. 2-hatch rooms (3.2) are
   worth as much as 3-hatch ones (3.0). A few rooms will look mispriced, and future changes to printed points move the bonus.
2. How often the touching / empty-square limit bites at N = 5-7. If nearly always, big quarters and gardens are underpaid.
3. Seven free tubes may be mostly useless, or may enable too much. Needs simulation.
4. Engines and reactors reach only 4-4.3 on large rooms, below the 5-7 aim; larger coin payouts risk inflating the economy.
