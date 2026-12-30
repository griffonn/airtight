# Synthesis: what the survey says about v0

Reports 01–06 hold the sources and the evidence labels. This page is the cross-check and the conclusions.
Nothing here has been tested with people or with a full game simulation.

## Diagnosis, ranked

| # | Problem | Evidence | Confidence |
|---|---|---|---|
| 1 | **Coins stop mattering.** Nothing removes coins from play and leftover coins score 0. The highest tag is 5, so at 2 players anyone holding 5 coins can ignore prices. | Follows from the rules; three reports agree; model below | High |
| 2 | **Prices scale with player count, wealth does not.** Mean price 3 / 6 / 9 against 8 coins. In round one the first buyer can afford 5 / 4.4 / 2.1 of the 5 modules. | Exact count | High |
| 3 | **Two contracts can be bought with tubes.** Hub + three long tubes = 11 cells: Wingspan for 6 coins, no modules, no actions. Six crossings make two loops. | Follows from the rules | High |
| 4 | **The last round has free spite.** Most tag income is worthless by then, so blocking costs nothing (kingmaking at 3–4 players). | Follows from the rules | High |
| 5 | **Scoring has too many formulas** counted at different times. The nearest published relative, Castles of Mad King Ludwig, is well liked but criticised for slow pricing turns and confusing icons. | Reviews, judgement | Medium |
| 6 | **Reactors swing hardest:** 0–3 printed points plus a whole extra turn. | Estimate from one sample station | Low |
| 7 | **2 players: 5 starts against 4.** Which seat gains is unknown. | Follows from the rules | High that it is uneven |

Corrections to earlier assumptions:
- Outright lockout in round one is very rare, even with 4 players (0.04%). The real 4-player problem is few options.
- At 2 players lockouts are essentially impossible under 1–5 tags. The old "21 of 180 turns" figure came from another rule.
- Paying only the highest rival tag (report 02, R1) **changes nothing at 2 players**: there is only one rival.

## Model: does scoring coins fix the 2-player tags?

`models/tag_round_2p.py`: one round, 2 players, five modules with public values (mean 8, SD 2.5, correlation 0.5 between
players), first buyer then second buyer, solved for equilibrium over all 120×120 tag orders, 30 random deals. Budgets do
not bind (the rich, late-game case). Points are zero-sum.

| Leftover coins are worth | Your own tag | First buyer's choice changed by tags | Cost of tagging at random, points per round | Cost of the obvious rule "5 on what the rival wants most", points per round |
|---|---|---|---|---|
| nothing (v0) | free | 0% | 0.00 | 0.00 |
| 1 point per 5 | free | 13% | 0.81 | 0.10 |
| 1 point per 3 | free | 16% | 1.33 | 0.18 |
| 1 point per 2 | free | 30% | 1.92 | 0.31 |
| 1 point per 3 | paid to the bank | 28% | 1.56 | 0.57 |
| 1 point per 2 | paid to the bank | 44% | 2.03 | 0.81 |

Reading it:
- With worthless coins and enough money, tags do literally nothing. **Scoring coins is the essential fix.**
- Scoring coins makes tagging matter, but at 2 players one obvious rule stays nearly optimal. That is a depth warning.
- Paying your own tag to the bank makes the obvious rule about three times as costly, so it leaves more room for skill.
- Costs are what a best-responding opponent gains. The obvious rule was tested for the second buyer only.
- Limits: one round, no budgets, no future rounds, invented values. It ranks ideas; it does not set numbers.

## What we will measure

Report 01's scorecard as gates and diagnostics, never as one fitness score: Browne's measures predicted human ranking of
19 new games at 0.65 (95% CI 0.27–0.85), for 2-player perfect-information games only, and every numeric target is our own judgement.

Gates first: seat balance within ±2 points, lockouts ≤ 2% of turns, scavenging ≤ 10%, no dead content. Then
restricted-play bots (random tags, one fixed tag rule, ignores rivals), which test directly whether tags carry skill
and whether players affect each other. Screening uses about 5,000 games per cell, confirmation 20,000 on fresh seeds (report 04).

## Engine direction (decided after the rules)

TypeScript only: a rules-independent geometry kernel on 32-bit row masks, flat typed-array state, rules as compiled
config, plain Web Workers. In a geometry-only microbenchmark Rust/Wasm was about 1.3x the best TypeScript, while data
layout was worth 10x or more. Chrome, Firefox and Safari are unmeasured. Re-check with a full-rules spike; switch only if
Wasm is at least 2x faster in browsers and TypeScript misses the simulation budget.
