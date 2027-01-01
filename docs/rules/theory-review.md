# Theory review of the v1 draft

**Decision (2026-12-30): Stake only.** One price and IOU are not built. The engine keeps pricing replaceable so modes can be
added later.

Paper reasoning plus `docs/research/models/bounty_2p.py`: one tagging round, 2 players, five rooms aged 0, 0, 1, 2 and 4,
23% one-hatch, coins 1 point per 3, budgets not binding, 60 random deals. It ranks ideas; it is not proof about full games
and says nothing about 3–4 players.

Points per round a best-responding rival gains against a habit (higher = the habit is punished, tags need thought):

| Rule | 5 on the rival's favourite room | 5 on the oldest room | Random tags | First purchase is one-hatch (23% of rooms are) |
|---|---|---|---|---|
| One price | 0.53 | 1.19 | 1.20 | 25% |
| **Stake** | **1.02** | **1.55** | **1.38** | 26% |
| IOU, bounty added to the debt | 0.11 | 0.72 | 0.70 | **13%** |
| IOU, bounty not added | 0.27 | 0.71 | 1.00 | 22% |

## IOUs: three flaws, recommend dropping
1. **With two players a high tag is never punished.** The pitch was "tag too high and your rival won't seal, so you earn
   nothing". But denying a rival a bonus is as good as being paid when there is only one rival. A buyer loses the smaller
   of debt and bonus, which never falls as the tag rises. With 3–4 players the pitch may hold (unmodelled).
2. **Debts have a ceiling.** Nobody pays more than the bonus is worth, so on old rooms the tag stops mattering.
3. **One-hatch rooms never get cheaper**, since the loan and its repayment cancel. They are bought about half as often as
   their share of the shelf.

## Earlier objections that do not hold up
- **"Everyone pins the 5 on the oldest room."** That habit is among the most costly under every rule.
- **"The bounty floods the game with coins."** v0's problem was that coins scored nothing, so rich players ignored prices.
  Now every coin is worth a third of a point to rich and poor alike. At most 3 coins a round enter this way with two
  players and 1 with four, if everyone buys once. Under Stake the buyer's own tag also takes coins out.

## Stake, checked
- **You can always start.** With a full shelf, top rival tags add up to at most 25 and your own to 15, so the five prices
  add up to at most 40 and one of them is at most 8, below the 10 starting coins. (Only guaranteed before anyone has bought.)
- **No stalling.** Scavenging is worth 5 coins, 1.7 points; a typical room is worth clearly more than its price, and every
  round with a purchase uses up the deck. Since 2026-12-31 nothing else ends
  the game: self-play showed that ending it after a round without a purchase cut half the two-player games short.
- **The tension:** a low tag on the room you want is cheap if you get it, and cheap for your rival if you don't.

## Not settled by theory
- **Who benefits from starting.** Length varies, so starts can differ by one. If simulation shows an edge, give coins.
- **Later buyers with four players** may often be unable to afford the last two rooms.
- **First buyer's own tag is easy:** 1 on the room they want. Their other four tags still need thought.
- **Sealing always pays** (a tube is 2/3 of a point), but only one tube can be bought per turn, about 8 a game, against
  roughly 10 open hatches to close. The choice is which rooms to seal. Watch that it stays scarce.
- **Kingmaking with 3–4 players.** A player out of the race can still aim a 5, though coins now give them a reason not to.
