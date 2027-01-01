# Sealing set: "Opening Night"
Quarters want to seal LATE, gardens EARLY, engines WHEN THE NEXT SHELF MATTERS, tanks WHEN YOU NEED A HOSE OR CASH, reactors WHEN THERE IS A SECOND THING TO DO.
Values are estimates, not simulated. S/M/L below means roughly 2 / 3 / 4 hatches for quarters and gardens, and 3-4 / 5-6 / 7-9 printed points for tanks and engines.

## Quarters: the housewarming
**Card:** "When it seals, score 1 point per airtight room you have, this one included, at most 1 per hatch."
**Story:** Housewarming party: every room with a working door sends a guest.
**Definition:** after a placement, mark all newly airtight modules; for each such quarters, n = number of the player's airtight modules (all types, itself included, hub and tubes excluded), score min(n, hatches). Fixed at that moment; put n point chips on the card.
**Value:** S 1.5-2, M 2.5-3, L 3.5-4. As the first seal of the game, 1.

## Garden: the takeover
**Card:** "Put a tomato on it when it seals and at each round's end, up to one more than its hatches."
**Story:** Shut the doors and the tomatoes take over.
**Definition:** cap = hatches+1. On sealing +1. At end of round (the last one too) every airtight garden below cap gets +1. Each tomato = 1 point.
**Value:** S 2-3, M 3-4, L 3-5. Sealed in the last round: 2.

## Tank: the spare hose
**Card:** "When it seals, take 1 free tube per 3 printed points; on your turn you may sell a free tube for 3 coins."
**Story:** It came full of hoses, and someone will buy a hose.
**Definition:** free tubes += floor(printed/3) (1 to 3). Selling: any time in your own turn, free tubes -1, coins +3. Bought tubes are placed at once, so they can never be resold.
**Value:** S 0.7-1, M 1.4-2, L 2-3.

## Engine: jump the queue
**Card:** "When it seals, take coins equal to its printed points, and you start the next round."
**Story:** Fire it up and your whole station lurches to the front of the queue.
**Definition:** coins += printed; set nextStarter = this player (a later engine in the same round overrides). At round end start = nextStarter if set, otherwise the next clockwise; rotation continues from there. No queue effect in the last round.
**Value:** S 1.5-2, M 2-2.5, L 2.5-3.5.

## Reactor (fixed by the client)
**Card:** "When it seals, take one extra action."
**Story:** Power's on, one more job before the fuse goes.
**Definition:** extra actions += 1 per reactor sealed, stacking; may be declined.
**Value:** about 1.7 each. Never worthless: scavenging is always there.

## Late rooms
| Sealed in the last round | gives |
|---|---|
| Quarters | its maximum, usually |
| Garden | 2 points |
| Tank | tubes, sellable for 1 point each |
| Engine | coins (queue effect lost) |
| Reactor | an action, at least 5 coins |

Early rooms are not dominant either: tomatoes are capped, and an early party is nearly empty.

## What it makes players do
- Leave one quarters hatch open as the party invitation, then close it with a tube after other rooms are sealed, or with a piece that seals several at once (all of them count).
- Seal gardens early, so they compete with quarters for the first tubes.
- Hold an engine's last hatch open until a juicy refill is coming, then fire to buy first. Rivals see the open hatch and tag accordingly.
- Decide at the moment of a tank seal: close another room now, or take cash to meet a high tag.
- Line up two seals behind a reactor.

## Two worst abuses
1. **Hoarding the party:** delay every quarters to the end and close them all at once. Capped at hatches, no better than a good garden, and each open hatch risks staying open or getting blocked (73% seal rate).
2. **Queue camping:** cheap one-hatch engines to go first again and again. Each fires once, costs a turn and a price, there are 1-2 engines per player, and going first does not remove rivals' tags.

No loops: every seal happens once per room, and sold tubes cannot be bought back as free ones.

## Runners-up
- Quarters: **Squatters' rights**, score 1 point per round of age the room had on the shelf, plus 1 (rewards buying stale rooms; needs a marker at purchase).
- Garden: **Tomato glut**, when it seals take 2 points per hatch, minus 1 per garden already sealed anywhere (a table-wide race; late gardens get thin).
- Tank: **Siphon**, when it seals take 1 coin per round of age sitting on the shelf (pure market timing; ignores size).
- Engine: **Exhaust blast**, take 2 coins per hatch and age every shelf module by 1 (cheapens the market for everyone).
- Reactor: none, fixed.

## Brainstorm
Quarters
1. Housewarming: points per sealed room (chosen).
2. Squatters' rights: points for the room's shelf age (runner-up).
3. Seniority: +1 point per round sealed (same shape as the garden).
4. Countdown: points = rounds left (late rooms worthless).
5. First crew in: bonus to the first quarters sealed each round (2-player luck).
6. Moving day: extra points if sealed on the turn bought (punishes large rooms).
7. Full house: points per other room sealed by the same placement (too rare).
8. Early check-in: sealed quarters win your tag ties (hard to feel).
9. Night shift: choose 1 point now or 3 if you then scavenge twice (bookkeeping).

Garden
1. Takeover: a tomato per round, capped (chosen).
2. Glut: value falls with gardens already sealed (runner-up).
3. Harvest when you like: tomatoes pile up, cash them once (one more decision, little gain).
4. Seed swap: next room costs no bank tag (hard to scale).
5. Pollination: grows when you seal anything else (copies the quarters).
6. Compost: points = total shelf age at sealing time (swingy).
7. County fair: largest garden sealed by round 4 wins a ribbon (size race, runaway).
8. Bumper crop: every sealed garden on the table grows when one seals (bookkeeping for others).
9. Last frost: double if sealed before round 5 (late rooms poor).
