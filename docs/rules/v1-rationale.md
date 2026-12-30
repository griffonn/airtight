# Airtight v1: why each change was proposed

Superseded by `v1.md`, which holds the exact rules. Kept for the reasons only. Original status: coins score (agreed).
scratch** (agreed). **Pricing: open**, see `pricing-options.md`; rows 2 and 3 and the pricing sections below are the earlier proposal.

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
| 10 | 9 or 8 rounds | **Length set by the deck**, see below | One rule for every player count |
| 11 | Unbounded space | **A station may span at most 31 cells in each direction** | Lets the engine use 32-bit rows; random play with 18 pieces never passed 28 |

Three of the remaining **five** contracts are drawn each game.

## Game length

> Deal five modules to the shelf. The deck holds X modules per player. When the last one is dealt, finish that round.
> **Scavenging:** scrap one module from the shelf, out of the game, and take 5 coins.

- Every action removes exactly one module, so the game can't stall and a round deals about one module per player. Without
  this, players could scavenge forever for coins that now score.
- Length is X + 1 rounds; each reactor extra action uses up a module and can shorten it.
- Scrapping also lets you deny a rival a module.
- Start testing at X = 7 (8 turns each, close to v0's 8 or 9) and sweep 5 to 9. Six airtight modules (Hold Your Breath)
  sets the practical floor.
- Starts are even when X + 1 is a multiple of the player count: X = 7 for 2 and 4 players, 5 or 8 for 3.
- Choose the smallest X where strong bots still clearly beat weaker ones, most contracts are reachable, and the winner is
  usually not settled before the last fifth of the game.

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

Pricing decision, then the deck design.
