# Simulation and balancing method

How to compare Airtight rule variants by self-play so the answer is about the rules, not the bots. Nothing here is built.
"Source:" is what a cited work reports. "We:" is our inference or proposal. Numbers in brackets refer to the source list,
which says how much of each source was read.

## 0. Summary

- Build a ladder of agents and accept a conclusion only if it holds on the two strongest rungs and the direction does not
  flip when search budget doubles.
- After the tag reveal everything is public except the future deck, and no player ever has private information. So this is
  a stochastic game with simultaneous moves (We, from the v0 rules). We need mixed strategies for tags, not poker-style
  information-set machinery.
- A 1-point effect needs about 15,000–27,000 games per cell before any multiplicity correction. 2 points needs
  4,000–8,000.
- Pairing deals will probably save little (0–20%) on win rate. Do it, but do not budget on it.
- v0 has 9 rounds with a rotating start, so with 2 players one seat starts 5 times and the other 4 (We). Test this early.

## 1. Which agent ladder?

### What goes wrong with weak or uniform agents (documented)

- **Effects vanish.** Goodman et al. measured how much the random seed decides outcomes in 15 games. Catan had first
  shown no effect, which they suspected was agent weakness; with a learned Catan heuristic the effect was large. In most
  games the effect grew with search budget, and on some individual seeds the first-player result was non-monotonic in
  budget [1].
- **Conclusions depend on the pool.** For Ticket to Ride the authors could not get A* or MCTS to work and used four
  hand-written strategies. Rankings changed with map and player count (on the India map one strategy won 49% of 4-player
  games but trailed in 2-player). The agents also found two states the rules did not cover [2].
- **Asymmetries confound.** In a Hearthstone study first-player win rate fell from 73.5% to 70.6% when thinking time
  doubled, and improving only the second player's heuristics moved it much more [3]. Seat and deck were fixed together
  there, so this is not a clean seat result.
- **Noise gets optimised.** An evolutionary balancer for Hearthstone (sub-optimal search agent, 100 games per matchup)
  found an individual with imbalance 0.0062 that scored 0.063 when re-evaluated; the authors attribute it to noise [4].
- **More budget is not always better play.** In one phantom game, information-set MCTS got weaker relative to
  determinized search as time per move rose [5].
- **Contrary evidence.** In a reduced Scrabble, MCTS agents of different strength showed no first-turn advantage, and
  moderate and strong agents looked alike. In the same paper's flawed card game the second player stayed under 50%
  whatever the strength [6]. Some conclusions are robust to strength; we cannot know which without checking.

Jaffe's *restricted play* turns a design question into a win rate: restrict one agent (forbid a mechanic, make it
unpredictable or oblivious) and measure it against an unrestricted peer [7].

### Proposed ladder (We)

| Rung | Agent | Role |
|---|---|---|
| L0 | Uniform random legal | Rule bugs, deadlocks, lockout rate. Never balance evidence |
| L1 | Greedy one-ply, hand-weighted score; random or simple tags | Fast screening floor |
| L2 | Persona set: airtight-rusher, contract-chaser, demand/neighbour player, hoarder, spiteful tagger, solitaire builder; weights tuned per variant | Strategy diversity |
| L3 | MCTS, max-n backup, L1/L2 rollouts or truncated rollouts with evaluation, regret matching at tag nodes | Main measuring instrument |
| L4 | L3 with a value/policy model learned from self-play (expert iteration) | Confirm finalists; detect blind spots |

- **Retune per variant.** Weights tuned on v0 will make every change look bad (We). NTBEA is designed for tuning agent or
  game parameters under very noisy, expensive evaluation [8].
- **Skill check.** L(k+1) should clearly beat L(k), and doubling L3's budget should gain little. If not, the ladder is
  not finished.
- **Exploiter check.** Against a frozen finalist, tune one best-response agent. A large win rate means our "balance" is a
  property of the bot.
- **Restricted-play probes:** never scavenge; never buy tubes; ignore neighbours; ignore contracts; uniform-random tags;
  deterministic tags; ignore opponents entirely. The last measures whether interaction matters (v0 notes a variant that
  "felt like solitaire").
- **Persona agents** exist in the literature as evolved MCTS variants standing for play styles [9] (abstract only).
- **Learned models.** Expert iteration alternates tree search and a network that imitates it [10]; the published Hex runs
  used millions of positions and a GPU. We: start with a linear or tiny-MLP value function, which is what browser play can
  also afford.

Frameworks: TAG has the closest design (game state plus forward model, redacted copies, seeds, game metrics,
random/one-step/evolutionary/MCTS agents) but is Java [11]. Ludii covers chance and hidden information [12] (snippets
only). We: copy TAG's interface ideas and write our own TypeScript engine.

## 2. Handling tags and placement in search

### Tags (120 permutations per player)

- A deterministic best choice is exploitable. Source: UCB does not converge to Nash even in a one-stage simultaneous
  game; regret matching and Exp3 used inside MCTS do converge to approximate equilibria, in the two-player zero-sum,
  perfect-information case [13]. Contrary: the same paper notes UCB can perform very well in some games [13], and ISMCTS
  often mixes by accident but often fails to find equilibria [5]. A Goofspiel study reports regret matching and outcome
  sampling doing best [14] (snippet only).
- **We:** at a tag node keep *separate* regret tables per player (120 arms each), sample jointly, play from the average
  strategy. Never build the joint matrix for 3–4 players (120⁴ ≈ 2×10⁸). With 3–4 players there is no convergence
  guarantee; treat it as a heuristic.
- **We:** 120 arms need thousands of visits. Reduce with a factored policy: score each module (value to each opponent, to
  me), sample permutations in proportion to the exponential of the summed tag×score, or prune to the best ~20 by prior.
- **We, diagnostic:** for 2 players, at sampled states build the 120×120 matrix with a value function and solve it. This
  gives the exploitability of our bots' tags and shows whether the rule produces real mixing (equilibrium entropy) or a
  dominant assignment. It is also a direct measure of rule quality.

### Placement, tubes, turn structure

- **We:** split a turn into sub-decisions (scavenge or which module → placement → tube purchase/position), so the tree
  shares statistics. Deduplicate symmetric placements and hash stations modulo translation.
- **We:** order placements with a cheap heuristic and use progressive widening (children admitted as visits grow).
  I found only search snippets on widening for tile games [15].
- **We:** unlimited saved free tubes can make tube sequences combinatorial. Count this in the first engine benchmark, and
  have agents place tubes greedily one at a time.

### Chance, players, kingmaking

- **We:** resample the unseen deck on every search iteration (never let an agent see one fixed future), consistent with
  cards already seen and the one-of-each-type blocks. Averaging over fully determinized worlds has known flaws (strategy
  fusion) [5]; open-loop resampling into one tree is the simple remedy. ISMCTS is not uniformly better than
  determinization [5].
- Source: in four perfect-information multiplayer games, MCTS with max-n backup beat paranoid and best-reply variants
  (not significantly in Blokus) [16]. Against minimax best-reply search there was no overall winner [16]. We: use max-n
  on win share (ties split), not score, with a small score term to break flat positions.

## 3. Experiment protocol

### Population evaluation

Elo has no way to express cycles and can be skewed by adding copies of an agent; Nash averaging is invariant to
redundant agents [17]. α-Rank ranks agents in many-player, general-sum settings including cycles [18]. We: publish the
raw matchup matrix always; Nash averaging for 2 players; α-Rank (or the full seat-ordered table) for 3–4. No single Elo
as a balance metric. TrueSkill is a close relative of Elo [17] and inherits the concern (We).

### Metrics, fixed before running

1. Win share by position relative to the start player.
2. Win share of each persona/probe against the field.
3. Health: lockout rate, scavenge share, forced-turn share, unfinished contracts, score margin, lead changes, tag
   entropy, rounds where a module goes unbought. v0 evidence: 21/180 lockouts, 37/180 scavenges.

Score margin is continuous and more sensitive than win/loss; use it as a secondary signal, not a replacement (We).

### Procedure

1. **Stage 0:** L0 and L1, 2,000 games per variant and player count. Reject bugs, deadlocks, runaway lockouts.
2. **Stage 1, screen:** L1/L2, 5,000 games per variant × player count, plus 2,000 per probe. Drop variants by
   **sequential halving**: give survivors equal budget, discard the worse half, repeat [19] (abstract only).
3. **Stage 2, confirm:** top 2–3 plus baseline with L3 (then L4), **fresh seeds**, 20,000 games per cell. Selecting and
   estimating on the same games inflates the winner (see [4]).
4. **Stage 3:** budget doubling, exploiter, then humans. Simulation does not measure fun or comprehension.

**Design rules (We):**
- Common random numbers: variant A and B receive the same deck order, contracts, demand and agent random streams.
- Duplicate deals: for agent-vs-agent, replay each deal with seats permuted (2 orders for 2 players, 6 for 3, all 24 for 4
  distinct agents; neighbours matter because tube coins go left).
- For a *seat* win rate with identical agents, use a fresh deal every game. Replaying a deal in the same seats adds
  correlated data.
- Analyse per deal block (cluster), not per game.
- Sequential stopping only with a proper rule (SPRT). Stockfish's testing uses a generalised SPRT over paired-game
  outcomes [20]. Never "run until p < 0.05".
- Correct for multiplicity (Holm or Bonferroni) over pre-registered primary tests.

### Sample sizes

Normal approximation, two-sided α = 0.05, one proportion against its fair value p₀:
n = (z₁₋α/₂·√(p₀q₀) + z_power·√(p₁q₁))² / δ², with p₁ = p₀ + δ.

| Effect δ | 2p (p₀=.5) 80% / 90% | 3p (p₀=⅓) 80% / 90% | 4p (p₀=.25) 80% / 90% |
|---|---|---|---|
| 1 pt | 19,620 / 26,265 | 17,519 / 23,484 | 14,832 / 19,905 |
| 2 pt | 4,904 / 6,563 | 4,398 / 5,903 | 3,736 / 5,025 |
| 5 pt | 783 / 1,047 | 711 / 958 | 610 / 825 |

- Testing **every seat** (Bonferroni over 2/3/4 seats), 90% power, 1 pt: 31,024 / 30,174 / 27,017.
- **Comparing two variants** (difference of two independent proportions), per arm, 2p: 1 pt 39,237 / 52,527; 2 pt 9,804 /
  13,124; 5 pt 1,562 / 2,091 (80/90%). 4p: about 76% of these.
- With 60 simultaneous comparisons, 2p, 90%, 1 pt: 106,841 per arm. So few primary tests, and no 1-pt claims at screening.
- **Proving balance** needs an equivalence test (two one-sided tests), not a non-significant difference. To show a seat is
  within ±δ of fair when it truly is (α=.05, 80% power): 2p ≈ 21,400 (±1), 5,350 (±2), 860 (±5).
- Wald SPRT expected games when the effect is real (one-sided, α=.05, β=.1): 2p 1 pt 11,881; 4p 8,989. Roughly half the
  fixed sample, though the designs are not strictly comparable.

A single target is sensible: **±2 points = balanced**, about 5,000–8,000 games per cell for detection.

### How much do pairing and rotation help?

- **Agent A vs B, mirrored deals, 2p** (We, derivation): variance relative to independent deals =
  1 − Var(p_deal)/(p̄q̄), where p_deal is the seat-1 win chance for that deal. SD of p_deal 0.1 / 0.2 / 0.3 (p̄=.5)
  saves 4% / 16% / 36%.
- Source: mirrored pairs cut win-rate variance only slightly in most of 11 games (best ordinary case about 18%, poker
  about 55%) [1].
- **Variant A vs B with common random numbers:** variance scales by (1 − ρ) [21]. One economic simulator had ρ of
  0.7–0.99 [21]; we should not expect that for win/loss once different rules send games down different paths. If
  ρ = 0.25 or 0.5, games drop by 25% or 50%. Negative ρ would hurt. **Measure ρ in a 2,000-game pilot.**
- Seat rotation removes confounding between agent and seat. It is for validity first, variance second.

## 4. What this asks of the engine

### Volume

Stage 1 with 16 variants × 3 player counts: 240k self-play games, plus 8 probes × 2,000 → 768k. About 1M games.
Stage 2: 3 variants × 3 counts × 20,000 = 180k MCTS games.

### Cost (assumptions to replace with benchmarks)

A game has 18/27/32 turns for 2/3/4 players, plus 9 or 8 tag rounds (at most ~64 decisions).

- **Heuristic game:** ~1,000 candidate placements per turn × 32 turns at 2 µs ≈ 60 ms. 1M games ≈ 17 core-hours, about
  an hour on 16 cores.
- **MCTS game:** 64 decisions × 2,000 iterations × 50 µs ≈ 6.4 s. 180k games ≈ 320 core-hours, about 20 h on 16 cores.
  At 10,000 iterations it is 1,600 core-hours, so truncated rollouts or a learned evaluation matter.

For scale: TAG reports about 10⁵–10⁶ forward-model steps and copies per second on its simpler games [11]; a C++
Hearthstone simulator reports about 10,000 full random games per second [3]. Neither predicts our TypeScript.

**Targets (We), per core:** ≥ 500k random plies/s (stretch 1M); ≥ 500k candidate placements scored/s; state clone < 1 µs;
≥ 20k MCTS iterations/s. Parallelise one game per worker.

### Features

| Feature | Requirement |
|---|---|
| State | Flat typed arrays, no object graph; cheap `copyInto` to preallocated buffers |
| Undo | For apply–score–revert of placements and tubes; MCTS itself can clone |
| Determinism | Counter-based RNG with separate streams: deck, contracts, demand, start player, each agent, each decision |
| Stable shuffles | Card order from a hash of (seed, card id), so adding or editing a card leaves the others' order (keeps CRN across variants) |
| Forced deals | Inject deck order, contracts, demand, start player, mid-game states |
| Redacted view | Agents get only public information; unseen deck is resampled by a helper |
| Legal moves | Full enumeration *and* fast uniform legal sampling for rollouts; incremental frontier/hatch bookkeeping |
| Hashing | Zobrist-style incremental hash, translation-normalised, for transpositions and dedupe |
| Rules as data | Every variant knob (rounds, tag set, price formula, payout, scavenge value, tubes, bonuses, contracts, demand) in one versioned config |
| Logging | Replayable record = config hash + seed + actions; optional per-decision metrics, off in hot loops |

## Weak points of this document

- All engine costs, the iteration budget and the targets are estimates.
- No source covers this exact mix (secret simultaneous pricing plus polyomino building). Regret matching with 3–4 players
  is unproven here.
- Pairing gains are inferred from other games.
- The ladder's sufficiency cannot be proved; the doubling and exploiter checks only reduce the risk.

## Sources

"Read" means I received the relevant pages or full text (PDF tools return selected pages). "Snippet" or "abstract" means
only that.

1. Goodman, Perez-Liebana, Lucas, *Seeding for Success: Skill and Stochasticity in Tabletop Games*. Read.
   https://arxiv.org/abs/2503.02686
2. de Mesentier Silva et al., *AI-based Playtesting of Contemporary Board Games*, FDG 2017. Read.
   http://www.nealen.net/papers/3102071.3102105.pdf
3. Świechowski, Tajmajer, Janusz, *Improving Hearthstone AI by Combining MCTS and Supervised Learning*. Read.
   https://arxiv.org/abs/1808.04794
4. de Mesentier Silva et al., *Evolving the Hearthstone Meta*. Read. https://arxiv.org/abs/1907.01623
5. Cowling, Powley, Whitehouse, *Information Set Monte Carlo Tree Search*, 2012. Read.
   https://eprints.whiterose.ac.uk/75048/1/CowlingPowleyWhitehouse2012.pdf
6. Zook, Harrison, Riedl, *Monte-Carlo Tree Search for Simulation-based Strategy Analysis*, FDG 2015. Read (part).
   https://faculty.cc.gatech.edu/~riedl/pubs/zook-fdg15.pdf
7. Jaffe, *Understanding Game Balance with Quantitative Methods*, 2013 (extends the AIIDE 2012 restricted-play paper).
   Read (part). https://digital.lib.washington.edu/researchworks/handle/1773/22797
8. Lucas, Liu, Perez-Liebana, *The N-Tuple Bandit Evolutionary Algorithm*. Read. https://arxiv.org/abs/1802.05991
9. Holmgård et al., *Automated Playtesting with Procedural Personas*. Abstract. https://arxiv.org/abs/1802.06881
10. Anthony, Tian, Barber, *Thinking Fast and Slow with Deep Learning and Tree Search*. Read.
    https://arxiv.org/abs/1705.08439
11. Gaina et al., *Design and Implementation of TAG*. Read. https://arxiv.org/abs/2009.12065
12. Piette et al., Ludii overview. Snippet. https://arxiv.org/abs/1907.00240
13. Lisý, Kovařík, Lanctot, Bošanský, *Convergence of MCTS in Simultaneous Move Games*. Read.
    https://arxiv.org/abs/1310.8613
14. Lanctot, Lisý, Winands, *MCTS in Simultaneous Move Games with Applications to Goofspiel*. Snippet.
    https://cris.maastrichtuniversity.nl/en/publications/monte-carlo-tree-search-in-simultaneous-move-games-with-applicati/
15. Search results on progressive widening and move groups. Snippets. https://ceur-ws.org/Vol-2862/paper27.pdf ,
    https://project.dke.maastrichtuniversity.nl/games/files/bsc/Roelofs_Bsc-paper.pdf
16. Nijssen, Winands, *An Overview of Search Techniques in Multi-Player Games*. Read.
    https://dke.maastrichtuniversity.nl/pim.nijssen/pub/cgw.pdf
17. Balduzzi et al., *Re-evaluating Evaluation*. Read. https://arxiv.org/abs/1806.02643
18. Omidshafiei et al., *α-Rank: Multi-Agent Evaluation by Evolution*. Read (part). https://arxiv.org/abs/1903.01373
19. Karnin, Koren, Somekh, *Almost Optimal Exploration in Multi-Armed Bandits*, 2013. Abstract.
    https://proceedings.mlr.press/v28/karnin13.html
20. Stockfish, *Fishtest Mathematics*. Read (tool summary). https://official-stockfish.github.io/docs/fishtest-wiki/Fishtest-Mathematics.html
21. Sharma, *When Does Pairing Seeds Reduce Variance?* Read; single-author preprint. https://arxiv.org/abs/2512.24145

Sample-size tables and SPRT figures are our own arithmetic.
