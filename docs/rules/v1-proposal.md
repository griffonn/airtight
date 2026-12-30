# Airtight v1: proposal (NOT agreed yet)

Changes against `v0-baseline.md`. Anything not mentioned stays. Reasons are in `docs/research/00-synthesis.md`.

## Changes

| # | v0 | v1 | Why |
|---|---|---|---|
| 1 | Leftover coins score 0 | **1 point per 3 coins**, rounded down | Without it, tags stop mattering once players have money; removes most free spite in the last round |
| 2 | Pay every other player their tag | **Pay only the highest tag among the other players**, to its owner. Tie: the tied player nearest clockwise from you | Price is 1–5 at every player count, no adding up. **5 coins always buys anything**, and scavenging gives 5 |
| 3 | Bank coins may exceed the price; keep the difference | Bank coins reduce the price, **never below 0**. The tag owner is still paid in full | One edge case fewer |
| 4 | Tube fee goes to the player on your left | **Tube fee goes to the bank** | Adds a coin sink; removes income that depends on seating |
| 5 | Quarters and gardens score at the moment they become airtight | **All position points are counted once, at the end** (neighbours, blocked hatches, airtight quarters and gardens). Airtight still pays at once in coins, tubes and actions | One rule: points at the end, rewards now. Gardens must stay open to the end |
| 6 | Several reactors: one action each | **At most one extra action per turn** | Caps the biggest swing and the waiting time |
| 7 | Neighbour text worth 2 or 3; friend/foe ring taught as a rule | **Always 2**, plus or minus, printed on the module. The ring is only a deck-design guide | Players read the card, not a diagram |
| 8 | Wingspan contract | **Removed** | Buyable with three tubes |
| 9 | Going in Circles: two loops | **One loop that passes through at least three modules** | Not buyable with tubes, easier to see |
| 10 | 9 rounds at 2 players | **8 rounds at 2 and 4 players, 9 at 3** | Everyone starts equally often |
| 11 | Unbounded space | **A station may span at most 31 cells in each direction** | Lets the engine use 32-bit rows; random play with 18 pieces never passed 28 |

Three of the remaining **five** contracts are drawn each game.

## The pricing rule as players would read it

> Everyone secretly pins the tags 1 to 5, one on each module, then all reveal. To buy a module, pay the highest tag
> another player pinned on it, to that player. Your own tag costs you nothing. Coins from the bank lying on the module
> come off your price.

## Challenger to test beside it: "Stake"

> As above, and you also pay **your own tag** on the module you buy to the bank.

Protecting a module you want then costs you, so the obvious tagging rule is weaker (see the model). Drawbacks: one more
number to read, prices up to 10, and more lockouts, so it would need more coins or a 0–4 tag set.

## Left alone on purpose, to be settled by simulation

Coin value (1 per 2, 3, 4, 5), starting coins, scavenge income, tube price 2 or 3, shelf size 5 or players + 2,
contract payout 5/2 or 6/2, demand 4, printed points per type, reactor action or a different reward.

## Extra rulings

- All bonuses triggered by one placement are read from the board right after it, then paid in any order you like.
- Contracts are checked after every placement. One placement can complete several.
- An empty cell enclosed by your station still counts as empty: hatches facing it are open.
- Birds of a Feather and Group Hug count modules only; tubes don't bridge.
- Agreements between players are allowed but not binding.

## Still needed

A module list. v0 gives only ranges per type (size, hatches, printed points), and balance cannot be measured without one.
