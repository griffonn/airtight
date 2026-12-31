# Sealing bonuses, fresh start from the theme

## The five (rulebook text)

| Type | Kind | As printed |
|---|---|---|
| Quarters | points now | **The crew moves in:** score at once 1 point for every 3 squares of the quarters, rounded up, at most 6. |
| Garden | points at the end | **Room with a view:** at the end, score 1 point for every 2 empty squares next to the garden, rounded up, at most 6. |
| Tank | building material | **Spare parts:** take 1 free tube for every 4 squares of the tank, rounded up; each free tube you still hold at the end is worth 1 point. |
| Engine | coins and market | **Test firing:** take 1 coin for every square of the engine, and you may swap two modules on the shelf. |
| Reactor | tempo | **Power surge:** take one extra action, at most one per turn, and 1 coin for every hatch on the reactor. |

## Exact definitions
- Trigger for all: the moment the module becomes airtight (every hatch meets a hatch). `cells` = the module's cell count, `hatches` = its hatch count.
- Quarters: `points += min(6, ceil(cells/3))`, immediately (point tokens).
- Garden: at game end, for each airtight garden, `N` = number of distinct empty cells sharing an edge with it (enclosed holes and exhaust cells count as empty); `points += min(6, ceil(N/2))`.
- Tank: `freeTubes += ceil(cells/4)`. At game end `points += freeTubes`. Bought tubes are placed at once, so they can never be held.
- Engine: `coins += cells`. Then optionally exchange the modules in two occupied shelf slots, before any further action or tube. Tags stay with the slots; age and coins lying on a module move with it.
- Reactor: `coins += hatches` for every reactor. One extra action, at most one per turn (a second reactor the same turn gives only its coins).

## Value (computed from the 75 rooms; coins/3, action 2)

| Type | Value when sealed: min / mean / max | Mean x P(seal by hatches) | Size | Character |
|---|---|---|---|---|
| Quarters | 1 / 3.3 / 6 | 2.2 | medium | big room, big payday, hard to close (4 hatches) |
| Garden | 2 / 3.5 / 6 at the largest | 2.8 at the largest | medium | live on the edge of the station |
| Tank | 1 / 2.7 / 6 | 2.2 | small to medium | the builder's type: bank the parts or use them |
| Engine | 0.7 / 2.9 / 6.7 (+ swap) | 2.2 | medium, swingy | money and a hand on the market |
| Reactor | 2.7 / about 3 / 3.3 | 2.1 | medium, steady | move faster than the others |

- Garden mean assumes about 65% of the card's free border is still empty at game end (card maximum of free border: 5 to 18 cells). This is an assumption, not measured.
- Total: about 2.3 expected per module, so about 20 bonus points in 8.5 rooms against roughly 13 today. Games score a bit higher.
- Sealing P: 100/78/74/63% for 1-4 hatches, held fixed, which bigger bonuses will change.

## Why they pull apart, and combine
- Garden wants open space; quarters and reactors want their many hatches met. Placing a garden beside an engine's exhaust gives it cells nobody can ever fill.
- Tank tubes close the hatches of big quarters and reactors, or are kept as points: a real choice.
- Reactor's extra action after an engine lets you swap a module into a cheaply tagged slot and buy it.
- Interaction is mainly the engine swap: it changes what rivals pay, and whom. Nothing is taken from anyone.

## How it could be abused
- Quarters: nothing structural. Buying a sure big one is the whole play; check that large quarters are not simply the best buy.
- Garden: ring the exhaust area or one side of the station with gardens. Capped at 6, and each still has to seal.
- Tank: hoard tubes (bounded: ceil(cells/4), max 6 per tank), or save them and close several rooms in one last turn. The second is a nice moment, but if it dominates, drop the 1-point clause.
- Engine: swap purely to hurt the next player, or (with a reactor) to buy the best room cheaply. Also a little slower: one more decision.
- Reactor: an extra action in the last round buys a whole extra room, worth well over 2. Still one per turn.

## One alternative per type
- Quarters (more interaction): "score 1 point at once for each airtight quarters on the table, this one included, at most 6." Rivals help you; rewards timing, not size.
- Garden (inward): "at the end, 1 point for each airtight module touching the garden."
- Tank (simpler): "take 1 free tube for every 3 squares, rounded up", with no end value (weaker, about 1.5-2).
- Engine (no market): "take 1 coin for every square of the engine."
- Reactor (scales more): "take one extra action and coins equal to the reactor's printed points" (value 3.3 to 5; probably too strong).

## Least certain
1. The engine swap: unmeasured, possibly felt as nasty, possibly ignored.
2. The value of the extra action: 2 early, much more in the last round.
3. The garden's real free border.
4. Quarters' points now create no decision after purchase.
