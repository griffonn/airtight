# Pricing options (decided: B, Stake)

**Partly superseded by `theory-review.md`:** the case made for IOUs below is wrong for two players.

Coins score 1 point per 3 in all of them, tags are 1–5, one per module, pinned secretly and revealed together.
"Top rival tag" = the highest tag another player pinned; ties go to the tied player nearest clockwise from the buyer.

## Candidates

**A. IOUs.** Buying costs a flat 2 coins to the bank. The top rival tag stays on the module as a debt to its owner.
When the module becomes airtight you pay the debt, then take the airtight bonus. If you can't pay, you can't place the
piece that would seal it. Debts on modules never sealed are void at the end; those modules still score printed points.
- Theory: a price that destroys its own sale if set too high (monopoly pricing), plus a hold-up problem.
- Untested. Watch for: nobody sealing; high tags no longer blocking purchases; one-hatch modules, which pay at once.

**B. Stake.** Pay the top rival tag to its owner AND your own tag to the bank.
- Theory: self-assessment only stays honest if declaring a high value costs you (Harberger pricing).
- Best result in the model. Watch for: two numbers to add, prices to 10, more lockouts.

**C. Long hand.** Each player has ten tags: 1–5 twice. Each round you pin any five of those you still hold; the other
five are your hand next round, then you take all ten back. Everyone can work out what you have left. Price = top rival tag.
- Theory: resource allocation over time (Colonel Blotto, Goofspiel). Squeeze now, be weak next round.
- Untested. Watch for: slower tagging.

**D. One price.** A module costs the highest tag on it, whoever pinned it. A rival's tag is paid to that rival; if yours
is highest (alone), pay the bank.
- Easiest to read: one public price for everyone. Only slightly deeper than the top-rival-tag rule in the model.

## Rejected
- **Pressure** (chips are prices; buying sows them onto the next modules, like mancala). `models/pressure_2p.py`: chips pile
  up on unwanted modules, the mean price paid falls to 1, and looking 4 moves ahead beats greedy play by only 0.9 points a game.
- **Sealed tags** (pay 3 unseen, or flip and pay the tag). The flat 3 caps every price, so the tagger's best play is
  uniformly random tags. The bluff carries no information.
- **Cheapest offer** (pay the lowest rival tag). Stops one player blocking, but is identical to v0 with two players.

## Model results
`models/pricing_candidates_2p.py`: one round, 2 players, rich players, 40 random deals, coins 1 point per 3. Average over
both seats of what a best-responding rival gains per round when you follow a fixed habit. Higher = the habit is punished.

| Rule | "5 on what the rival wants most" | "5 on what I want most" | Random tags |
|---|---|---|---|
| Top rival tag (previous proposal) | 0.26 | 1.11 | 1.30 |
| D. One price | 0.42 | 1.18 | 1.20 |
| B. Stake | 0.90 | 1.89 | 1.44 |

A and C span several turns, so this model can't judge them.
