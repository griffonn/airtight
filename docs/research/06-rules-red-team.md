# 06 — Red team of the v0 rules

Subject: `docs/rules/v0-baseline.md`. Method: deduction, exact enumeration and small Monte Carlo models. No geometry
engine, no real players.

**PROVEN** follows from the rules text. **CALCULATED** comes from a model with the assumptions in Part 3.
**SUSPECTED** needs simulation or play; the deciding experiment is named.

The rules give no module list (only ranges for cells, hatches and printed points). Every claim about module values
assumes a distribution. That list is needed before an engine or a balance run.

## Part 1: ranked problems

| # | Problem | Severity | Evidence |
|---|---|---|---|
| 1 | No coin sink, so money inflates and tags stop mattering | Critical | PROVEN + CALCULATED |
| 2 | Price scales with player count; wealth does not | Critical | PROVEN + CALCULATED |
| 3 | Wingspan (and largely Going in Circles) can be bought with tubes | High | PROVEN |
| 4 | Reactor is far stronger than other bonuses, chains, and can be delayed | High | PROVEN / SUSPECTED |
| 5 | Airtightness is cheap: tubes seal anything; Garden is near-automatic | High | PROVEN / SUSPECTED |
| 6 | Engine and Tank bonuses score nothing directly; Engine is weak | Medium | CALCULATED |
| 7 | Contracts differ greatly in difficulty | Medium | CALCULATED / SUSPECTED |
| 8 | Demand is noisy, small, and changes character with player count | Medium | CALCULATED |
| 9 | Scavenging is a dead choice except as a lockout penalty | Medium | CALCULATED |
| 10 | Last-round payments are meaningless, so tags become pure blocking | Low–medium | PROVEN |
| 11 | Two players: one seat starts 5 rounds, the other 4 | Low–medium | PROVEN (effect SUSPECTED) |
| 12 | Foe penalties are mostly avoidable | Low | SUSPECTED |

### 1. Money only grows
**Evidence (PROVEN).** Tags and tube fees move coins between players. Nothing returns coins to the bank. Coins enter
through the start (8 each), scavenging (+5), Engines (+2 per hatch) and bank coins on bought modules: a purchase with
`b` bank coins raises total player money by exactly `b`, whether or not `b` exceeds the tags. So the money supply never
falls, while the highest price stays fixed (5, 10, 15 before bank coins at 2, 3, 4 players). In a 2-player game, a player
holding 5 or more coins can never be locked out.

**CALCULATED.** Total money ends near 29–37 at 2p (start 16), 38–53 at 3p (start 24), 49–71 at 4p (start 32). At 2p a
player finishes with 14–18 coins against a mean price of 3 minus bank coins, and the coins score nothing. A rich player
should ignore price, and the pricing step, the game's main interaction, then has little effect.

**Confidence:** high on direction, medium on magnitudes.
**Smallest fix:** give coins an end value (for example 1 point per 3). Every payment then matters however rich the
buyer is, and Engines gain a purpose. If that is not enough, also pay tube fees to the bank. **Experiment:** self-play
with coin value 0, 1/5, 1/3; measure how often the chosen module changes when tags are zeroed, scavenge rate and
score share from coins.

### 2. Player count changes the game
**PROVEN.** Mean price before bank coins is 3(N−1): 3, 6, 9. Start money is 8 at every count. The shelf is 5 at every
count, so 3, 2, 1 modules are left over per round with one buy each.

**CALCULATED.** Round one, first seat: at 2p all 5 modules are affordable; at 3p on average 4.4; at 4p on average 2.1,
with a 14% chance of 1 or 0. At 4p 4–9% of turns are lockouts; at 2p about 0%. Bank coins are frequent at 2p (modules
go negative in about 6% of purchases, about 10 coins lie unclaimed at the end) and rare at 4p.

**Confidence:** high. **Smallest fix:** tune per count, starting with start money (for example 5 / 8 / 12) and shelf
size (N+2). Start money alone fixes only the early rounds; the price spread at 2p (1–5) stays narrow, so also test tags
{1,3,5,7,9} at 2p. **Experiment:** grid over start money, tag set and shelf size; target equal lockout rate and equal
price-to-wealth ratio across counts.

### 3. Wingspan is a purchase, not a goal
**PROVEN.** The hub is 2 wide. A long tube is 3 long with a hatch at each end. Three chained end to end from a hub hatch
give 2+3+3+3 = 11 cells. Cost: 6 coins (less with free tubes), no actions, no modules, legal with one bought tube per
turn, so done by round 3 from the starting 8 coins. Open hatches cost nothing. (At 3–4 players those 6 coins carry a real early
lockout risk; at 2 they barely matter.)

**PROVEN.** Six crossings in a 2×3 block form two independent loops (6 nodes, 7 joins). Cost at most 12 coins over six
turns, no actions, no dependence on the shelf.

**Effect.** 5 points for 6 coins that score nothing. Every player can do it, so it is a fixed +5/+2, decided
largely by start order. **Confidence:** high (check that the long tube's end hatches face along its axis, as the shape
description implies).
**Smallest fix:** Wingspan counts only the hub and modules; each loop in Going in Circles must pass through at least two
modules (or a module).

### 4. Reactor
**PROVEN.** A one-hatch module is airtight the moment it is legally placed. A one-hatch Reactor is therefore a free
action: buy, then act again. Extra actions can chain while the shelf has modules. A multi-hatch Reactor can be left
open and sealed later with a tube, so the bonus is in practice saveable, against the stated intent. The closing tube may
be placed after the action and still grant a new action.

**CALCULATED.** A turn is worth about 8.6 points (sample: (61+16)/9). Reactor = 0–3 printed + a turn ≈ 10 when sealed,
≈ 1.5 when not: the widest swing of any type.

**SUSPECTED.** Whoever is shown cheap one-hatch Reactors on their turn gains too much. Experiment: regress win rate on
Reactors sealed, per seat, with random-deal control.
**Smallest fix:** the bonus applies only if the Reactor is airtight on the turn it is placed, and at most one extra
action per turn.

### 5. Airtightness is cheap
**PROVEN.** An elbow or other tube placed on an open hatch closes it; the tube need not be airtight and its open hatches
are free. Given room, any module can be sealed for at most 2 coins per unmet hatch. Garden counts empty cells at the
moment of sealing, on an unbounded grid, so early and edge Gardens get the full 4 at will.

**CALCULATED.** Sealing Quarters or Garden with h hatches costs at most 2(h−1) coins for up to 4 points: 2 points per
coin at h=2, 0.67 at h=4. One hatch costs nothing. A sealed Engine returns 2h for at most 2(h−1): always coin-positive.

**SUSPECTED.** "Should I seal?" is rarely a hard question, and space is not scarce enough to make blocked hatches bite.
Experiment: greedy agents with and without spatial lookahead; if scores are close and blocked hatches average under 1,
the spatial puzzle is thin.
**Smallest fix:** count Garden's empty cells at game end. If sealing stays too easy, raise the tube price to 3.

### 6. Type values are uneven
CALCULATED, printed midpoints, value of a turn 8.6:

| Type | Printed (mean) | Bonus in points (est.) | Total when sealed | Comment |
|---|---|---|---|---|
| Quarters | 5 | 3–4 | ~8.5 | tubes count as touching, easy to fill |
| Garden | 4.5 | ~4 | ~8.5 | near-automatic |
| Tank | 6.5 | 0–3 (a tube; also bypasses the 1-per-turn limit) | ~7–9.5 | flexible |
| Engine | 6 | ~0 unless coins are needed | ~6 | weakest, especially late |
| Reactor | 1.5 | ~8.6 | ~10 | see 4 |

Neighbour points are symmetric by ring (each type has two friends and two others), assuming the deck is. Confidence:
low–medium, because the deck is unknown and printed points may offset hatch count or size. Fix: settle 1 (helps Engine)
and 4; then tune printed points by simulation.

### 7. Contracts
| Contract | Real cost | Judgement |
|---|---|---|
| Wingspan | ≤6 coins, 0 actions | trivial |
| One of Each | 5 chosen buys; a given type is on a random shelf 67% of the time | easy |
| Birds of a Feather | 3 buys of one type, placed together | easy–medium |
| Group Hug | 5 modules, compact | easy–medium |
| Going in Circles | ≤12 coins, 6 turns of tubes, 0 actions | medium, shelf-independent |
| Hold Your Breath | 6 sealed modules; mean 2.5 hatches implies up to ~9 tubes less module-to-module joins | hardest |

All pay 5/2. First place is only +3 over later, about a third of a turn, so little racing. Only the Wingspan and Circles
rows are PROVEN bounds. Experiment: completion rate and turn of completion per contract under goal-seeking agents. Fix:
3 above, then pay harder contracts more (Hold Your Breath 7/4).

A contract cannot be completed by two players with one action: an action changes only one station (PROVEN).

### 8. Demand
CALCULATED (each module's type uniform and independent, no targeting), per player per demanded type:

| Players | P(scores) | Expected pts | SD | All players tie |
|---|---|---|---|---|
| 2 | 60% | 2.4 | 2.0 | 22% |
| 3 | 45% | 1.8 | 2.0 | 6% |
| 4 | 37% | 1.5 | 1.9 | 2% |

About 3–5 expected points from both, decided by one module's difference. Fix: 1 point per demanded module plus 2 for a
strict majority. Experiment: does demand change any purchase in self-play?

**Score shares** (the sample 83, a single illustration): pieces 61 (73%, of which printed is roughly 42 and neighbours
roughly 19), airtight 16 (19%), contracts 2 (2%), demand 4 (5%). Contracts and demand are too small to steer a game unless
nearly free, which Wingspan is.

### 9. Scavenging
Taking it costs a turn (~8.6 points) for 5 coins that score 0. It beats buying only if a coin is worth more than about
1.7 points, or nothing is affordable or placeable. Coins turn into points mainly through tubes (at most one bought per
turn): 0.7–2 points per coin, and only while there is something to seal. CALCULATED: in practice it is a lockout penalty.
Fix: none until 1 is fixed; with coins scoring, retune the +5.

### 10. Last round
PROVEN: coins received in the last round are worth something only to a player who has not yet taken their final turn
(to afford a module or a tube). For everyone else the payment is worthless, so their tags matter only as blocks. Poorer players can be locked out with no compensation. Fix: coins score (1).

### 11. Seats
PROVEN: 3p (3 starts each) and 4p (2 each) are even; 2p is 5 vs 4. CALCULATED, 4p round one: the first seat chooses from
5 modules but can afford 2.1 on average; the fourth sees 2 and can almost always afford both, thanks to payments
received. That partly self-balances. Coins are public and tags are revealed together, so no seat has better information
when tagging; later seats merely see more stations change before acting. Tube fees go left, so each player's tube income
depends on one neighbour's habits (small, but arbitrary; in 2p it is the opponent). Fix: 8 rounds at 2p. Experiment:
win rate by seat over 10^5 games per count.

### 12. Foes
You choose where to place, on an open grid, so penalties can mostly be dodged while friend bonuses are collected.
Experiment: share of neighbour points that are negative in self-play.

## Degenerate strategies checked

- **Own tag (PROVEN):** your tag on a module never costs you, and is wasted if you buy that module. So the first seat
  should put its 1 on the module it will take. Later seats gain both deterrence and, if outbid, income by tagging what
  they want high. It is not strictly dominant: the 5 might earn more on a rival's certain purchase. SUSPECTED that
  "5 on the shared favourite" is near-optimal; test best-response agents.
- **Signalling and collusion (SUSPECTED):** with 3–4 players, two can converge high tags on the leader's needs; table
  talk is not addressed. At 4p two 5s plus one tag make 11+, above start money. Test with colluding agent pairs.
- **One-hatch modules (PROVEN):** instantly airtight, bonus guaranteed, count for Hold Your Breath. Cost: they consume
  an open hatch. A station with no open hatch can never grow again (tubes need a hatch too).
- **Four-hatch Engine with tubes:** +2 coins net for three turns of tubes, 6 of which go to the left neighbour. Not a threat.
- **Compact vs spread (SUSPECTED):** compact helps neighbours, Group Hug, Birds, Quarters; spread helps Garden and
  Wingspan and avoids blocks. Nothing forces the trade early.
- **Denying the last seat at 4p (PROVEN):** needs five purchases before them from three players, so at least two extra
  actions. Very rare. At 2–3 players practically impossible.
- **Hate-buying:** costs nothing extra (you still get a module); strength depends on 1 and 6. SUSPECTED, test.
- **End-game hoarding:** pointless, coins score nothing (PROVEN).

## Part 2: ambiguities and gaps

| # | Question | Why it matters | Proposed ruling |
|---|---|---|---|
| A1 | Contract "ties" from one action | Cross-player ties cannot occur; one action can complete several contracts | All score; check after every placement |
| A2 | One placement seals several modules | Order changes Garden/Quarters counts; bonuses can cascade | Count all bonuses on the board right after that placement, then resolve coins, tubes, actions |
| A3 | Two Reactors seal at once | One or two extra actions | One per turn (see 4) |
| A4 | When may free tubes be placed; a tank tube used at once? | Chains within a turn | Any time in your own turn, after current bonuses resolve |
| A5 | Tube after the action seals a Reactor | Action already spent | Extra action is still granted (v0 text); removed by fix 4 |
| A6 | Tags on a module nobody buys | Payment, information | No effect; discarded at end of round |
| A7 | Reactor chain, empty shelf or nothing affordable | Stall | Extra action may scavenge; chain ends naturally |
| A8 | May an extra action be a scavenge? | +5 from a Reactor | Yes ("one action" means either) |
| A9 | Bank coins exceed tags, several owners | Who pays | Every owner is paid their tag; bank covers it; buyer takes the remainder (follows from text) |
| A10 | Must you show you cannot afford? May you scavenge by choice? | Enforcement | Coins and tags are public, nothing to reveal; scavenging is always allowed; no pass |
| A11 | "Touching" without a shared hatch | Neighbours, Quarters, Group Hug, Birds | Shared cell edge, never corners; hatches irrelevant |
| A12 | Birds: may tubes bridge the group? | Difficulty | No; the three modules connect through each other |
| A13 | Enclosed holes; Garden's "empty cells beside it" | Holes may inflate Garden | Any empty orthogonal neighbour counts, once each |
| A14 | Hatch facing an enclosed hole | Blocked or open | Open (empty space) |
| A15 | May a placement block existing open hatches? | Placement space | Yes; penalty applies |
| A16 | Do tubes need a hatch-to-hatch join; do tubes count as "pieces"? | Legality; Quarters, Wingspan | Yes to both |
| A17 | Module names its own type | Own type is neither friend nor foe in the ring | Neutral, or forbid in card data |
| A18 | Are neighbour points per touching module or once | Score | Per module, regardless of shared length |
| A19 | "Two loops" | A figure-eight or theta shape; two-piece loops via two hatch pairs | Cycle rank ≥2 in the multigraph of hatch joins |
| A20 | Wingspan measure | Gaps | Bounding box of the (connected) station |
| A21 | Deck or coin supply runs out | Long games, chains | State the deck size (≥5 per block, at least 45); coins unlimited |
| A22 | Hidden versus public card supply order | Block structure lets players count types | Say whether blocks are shuffled internally and whether counting is intended |
| A23 | No legal placement for any shelf module | Forced scavenge | Scavenge |
| A24 | Table talk, deals | Collusion | Allowed but non-binding, or forbid; state it |

## Part 3: calculations and assumptions

**Exact, round one, first seat, 8 coins, random tags** (all permutations of the other players' tags; bank coins 0):

| Players | 0 | 1 | 2 | 3 | 4 | 5 affordable | Mean | P(a given price > 8) |
|---|---|---|---|---|---|---|---|---|
| 2 | 0 | 0 | 0 | 0 | 0 | 100% | 5.0 | 0 |
| 3 | 0 | 0 | 0 | 5% | 50% | 45% | 4.4 | 12% |
| 4 | 0.04% | 14.3% | 59.9% | 25.2% | 0.6% | 0 | 2.12 | 58% |

**Monte Carlo, round one, later seats** (2×10^5 deals; earlier seats buy a random affordable module):

| Players, seat | Modules left | Distribution of affordable count |
|---|---|---|
| 2p seat 2 | 4 | 4: 100% |
| 3p seat 2 | 4 | 3: 4%, 4: 96% (10% / 90% if seat 1 buys cheapest) |
| 3p seat 3 | 3 | 3: 100% |
| 4p seat 2 | 4 | 0: 0.1%, 1: 6%, 2: 34%, 3: 42%, 4: 18% |
| 4p seat 3 | 3 | 1: 2%, 2: 22%, 3: 77% |
| 4p seat 4 | 2 | 1: 0.6%, 2: 99% |

**Economy model** (20,000 games per cell). Shelf of 5; each module has uniform type and uniform 1–4 hatches; buyer takes
the highest private value among affordable modules (Reactor 9, Quarters/Garden 8.5, Tank 7, Engine 6, noise 1.5);
scavenges only when nothing is affordable; no tube fees (transfers only) and no placement limits. One-hatch modules seal
at once; others seal at purchase with probability q. Tags random or value-ordered (highest on own favourite). Ranges
below span q = 0 and 0.5 and both tag policies.

| Players | Buys per player | Turns scavenging | Total coins, start → end | Bank coins claimed | Engine coins | Extra actions per game |
|---|---|---|---|---|---|---|
| 2 | 9.5–10.4 | ≤0.2% | 16 → 29–37 | ~12 | 1–9 | 1.1–2.9 |
| 3 | 9.3–10.1 | 1–3% | 24 → 38–53 | ~10 | 2–15 | 1.5–3.9 |
| 4 | 7.8–8.4 | 4–9% | 32 → 49–71 | 5–6 | 3–18 | 1.6–4.3 |

Limits: ignores placement failure, voluntary scavenging and coin spending on anything but modules; so it says nothing
about where coins sit after tube fees, only the total. The q = 0.5 case is generous to Reactors and Engines.

**Demand model:** counts Binomial(n, 0.2), n = 9, 9, 8; 10^6 trials.

**Points per turn and per coin:** turn ≈ (61+16)/9 = 8.6 from the sample station, one data point. Coin ≈ 0 at the end;
0.67–2 when it buys a seal; 0.83 for Wingspan (5 points, 6 coins).

## Least certain

Module values and everything in 4–6 rest on an invented deck. Fixes are untested hypotheses; change 1–3 first and
remeasure, since they shift the others. The old playtests used a different tag rule and are not evidence here.
