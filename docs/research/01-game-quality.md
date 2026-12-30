# Game-quality measures for judging Airtight rule variants

Tags: **[S]** reported by a source (see "Sources" for how much of it was read), **[I]** my inference, **[J]** my
judgement, with no source behind it. Almost every target range below is [J].

## Bottom line

- No measure found has been validated on a game like Airtight (2–4 players, simultaneous hidden tags, random supply,
  economy). [I] Use the scorecard as pass/fail gates plus diagnostics, not as one fitness number to maximise. [J]
- The best evidence (Browne & Maire) names late uncertainty, completion, duration, permanence and killer moves as
  the strongest predictors, and links *frequent lead changes to lower* preference. Do not reward lead changes. [S]
- Skill and luck results depend heavily on the bot. Tuning the search changed some games' skill rating from moderate
  to about zero (Goodman et al.). Fix and report the bot ladder before comparing variants. [S]

## 1. What has empirical support, and does it transfer?

### 1.1 Strength of evidence

**Browne & Maire (Ludi)** is the only study read here that ties automatic measures to human preference.

- 79 two-player combinatorial games, 57 subjects, 628 paired comparisons; subjects played against the computer. [S]
- 57 criteria. Ranking correlation by group: all 0.426, intrinsic (rule-based) 0.115, quality (trends in play) 0.437,
  viability (outcomes) 0.609, best 17 together 0.828. [S]
- Most important: uncertainty, lead change (negative), permanence, killer moves, completion, duration. [S]
- Out-of-sample test on 19 evolved games, 27 subjects: correlation −0.649, 95% CI [−0.851, −0.274] (negative because
  rank 1 is best). [S]
- Authors' own limit: the results hold for these subjects and combinatorial games in their description language. [S]
- [I] The 17 were selected from 57 using the same 79 games, so 0.828 is likely optimistic. The held-out 0.649 is the
  figure to quote. Neither shows that improving one criterion improves a given game.

**Everything else is weaker.**

- Thompson: depth, clarity, drama, decisiveness, in tension by pairs. An opinion essay about two-player, perfect
  information, no-chance, alternating games; with more players he says "strategy succumbs to politics". [S]
- Althöfer: length, draw quota, balance (each side wins ≤ 50+M%), share of each end condition, variability, deeper
  search plays better, stable move choice. Thresholds are left to the designer; no human validation. His tool missed
  a winning mirror strategy that humans saw. [S]
- GAVEL (Ludii games): harmonic mean of balance, decisiveness, completion, agency, coverage, and "strategic depth" =
  MCTS win rate against random. No human validation of the score; authors call it far from sufficient. [S]
- Game refinement (Iida): √B/D, comfort zone 0.07–0.08. Read in abstract and snippets only; I saw no controlled
  human validation and no n-player definition. [S/I]
- Kramer: equal opportunity, a chance to win until the end, no kingmaker, no early elimination, short waits,
  tension. Designer experience, read in a third-party copy. [S]

### 1.2 Transfer to Airtight

| Measure | Verdict | Why [I] |
|---|---|---|
| Balance (seat fairness) | Transfers, adapt | Baseline 1/n; test each player count |
| Uncertainty (late), drama | Adapt | Need win probability for n players, not a board evaluation; chance alone can create both |
| Lead change | Adapt, diagnostic only | Sign rests on two-player evidence; noisy estimates inflate it |
| Permanence, killer moves | Adapt, diagnostic | The paper gives no formulas; definitions below are mine |
| Completion | Does not apply as written | Fixed round count, always ends. Replace with lockout and forced-scavenge rates |
| Duration | Adapt | Rounds are fixed; what varies is decision and clock time. Ludi's 60-move preference was its own assumption [S] |
| Decisiveness (few draws) | Transfers | Tie rate, plus how early the winner is settled |
| Depth / skill trace | Adapt | Multiplayer method exists (§3), with strong caveats |
| Intrinsic (rule-form) criteria | Do not apply | Weakest group even at home (0.115) [S] |
| Game refinement | Do not use | [J] B (placements × rotations × tubes, or 120 tag orders) depends on encoding; D is fixed by the rules |
| Mirror/symmetry strategies | Mostly n/a | Supply and hidden tags break symmetry; restricted-play bots cover exploits |

## 2. Metric definitions (n players, from logs)

### 2.1 Data to log

Per game: ruleset hash, n, game seed (module order, demand, contracts, start player), bot id and budget per seat, bot
seed. Per decision: full state, public observation, legal actions, chosen action, bot's action values/visit counts.
Per turn: price components, coin flows by source and recipient, affordability of each shelf module, scavenges, tubes,
points by source. Outcome: scores by category, winners.

Keep the chance seed separate from the agent seeds, so games can be replayed on the same deal. [S: Goodman 2025]

### 2.2 Win probability, the base of all trajectory metrics

`P_i(t)` = probability that player i wins from checkpoint t, shared wins counted as 1/k. Checkpoints: end of every
turn and after tags are revealed. Estimate by K rollouts (start with K = 200) with a fixed reference policy,
re-sampling what a player could not know (future modules). A learned value model is the cheaper alternative. [J]

- Do not use score: demand is settled at the end, blocked hatches can still change, and coins are worth nothing but
  buy future points. [I]
- Check calibration (reliability curve, Brier score) on held-out games before trusting any metric below. [J]
- With t normalised to [0,1], `w` = eventual winner and `L(t) = P_w(t) − max_{j≠w} P_j(t)` (the n-player analogue of
  Browne's winner-minus-loser lead). Split shared wins across winners. [I]

### 2.3 Viability gates

Let `G` = games, `y_ig` = win share of seat i.

- **Seat imbalance** `max_s |mean_g y_sg − 1/n|`, by initial seat order, identical bots. Report per n. Note that with
  2 players and 9 rounds the initial starter starts 5 times to 4 (from the rules); measure whether it matters.
- **Tie rate**: share of games with more than one winner.
- **Lockout rate**: share of turns where the player cannot buy any module they could place. **Scavenge rate**: share
  of turns that scavenge. The old playtests (older tag rule, LLM testers, weak) saw 21/180 (12%) and 37/180 (21%).
- **Agency**: share of decisions with ≥ 2 legal actions that are not dominated (differ in placement or cost).
  GAVEL rejects games where fewer than half of states have more than one legal move [S]; that bar is far too low
  here.
- **Choice width**: median `exp(entropy)` of the strong bot's action policy at the root (effective number of
  candidate moves, as in Tomašev et al. [S]). Report turns and tags separately.

Precision: a 95% interval of ±1 point on a seat win rate needs about 7,200 games at p = 0.25 and 9,600 at p = 0.5
(normal approximation). Use common seeds across variants.

### 2.4 Trajectory metrics

- **Uncertainty (Browne form)**: at 100 sample times t, `U = mean_t min(1, t − mean_g L_g(t))`. Higher = the winner
  pulls away later. [S for the form, I for the n-player lead]
- **Late entropy**: mean over the last third of `H(t) = −Σ P_i ln P_i / ln n`. [J]
- **Drama** (Browne form): per game, mean of `sqrt(max_j P_j − P_w)` over checkpoints where w trails; 0 if never;
  then average over games. [S/I]
- **Lead change**: share of consecutive checkpoints where `argmax P` changes, ignoring changes with margin < 0.05.
- **Decision point**: first t after which `P_w ≥ 0.9` permanently; report `1 − t` (share of game already settled).
- **Runaway leader**: probability that the sole leader at mid-game wins. **Comeback**: share of games whose winner
  had `P_w < 1/(2n)` at some point in the second half.
- **Dead time**: share of player-checkpoints with `P_i < 0.02` (no real chance left; Kramer's criterion).
- **Permanence** (mine): for actions that raise the actor's P by δ > 0.02, the share of δ still present one round
  later, clipped to [0,1]. **Killer actions** (mine): share of games with a single action moving some `P_i` by > 0.3.

### 2.5 Multiplayer, interaction and diversity

- **Kingmaking** (mine): at each decision in the last round by a player with `P_i < 0.05`, evaluate every candidate
  action and take `max_{a,b} ½ Σ_{j≠i} |P_j(a) − P_j(b)|`. KM = share of games where this exceeds 0.2. I found no
  published simulation measure. Bot opponent models matter: MaxN, paranoid and leader-targeting search behave
  differently; test with at least one leader-targeting opponent model [S for the strategies: Zuckerman et al.; J for
  the test].
- **Restricted play** (Jaffe [S]): win rate of a bot denied a capability against otherwise equal unrestricted bots,
  reported as `R = (n·p − 1)/(n − 1)`, 0 meaning the capability is worthless. Restrictions [J]:
  - *oblivious* (ignores rivals' stations, coins and contracts): tests the "felt like solitaire" complaint;
  - *random tags* and *fixed-heuristic tags*: tests whether tags carry skill or noise, and whether one rule wins;
  - *never pays others*, *always scavenges when allowed*, *no tubes*, *ignores module type T / contracts / demand*.
  Jaffe's framework was developed for two-player zero-sum games; the n-player form is my extension. [I]
- **Influence**: share of turns where the best action changes if opponents' private and public holdings are
  re-sampled. [J]
- **Strategic diversity**: over winners, normalised entropy of strategy clusters (module-type mix, tube count,
  airtight count, contract points). Also **dead content**: any contract, type or tube shape whose winner uptake is
  near zero, and any action template chosen in > 80% of its opportunities. [J]
- Entropy of one bot's play is not proof of several viable strategies: confirm with restricted play or a population
  of differently-styled bots. Real games contain non-transitive cycles that one ladder cannot show
  [S: Czarnecki et al.].

## 3. Skill, luck and depth with graded bots

**Ladder** [J]: random legal → greedy one-step → information-set MCTS at doubling budgets (at least 5–7 rungs), plus
two or three differently-tuned heuristic styles.

**Protocol** [S: Goodman et al. 2024]: one agent with budget 2x against n−1 agents with budget x, seats rotated, same
seeds, about 1,000 games per pairing; adjust for player count so 0 = no skill effect and 1 = always wins. I use
`A = (n·p − 1)/(n − 1)`, which matches those endpoints.

- **Skill trace** (Browne 2022, as described by Goodman): `ST = y + (1 − y)·AUC`, where y is the win rate projected
  from the trend of the ladder to the next budget and AUC averages squared rung win rates. [S]
- **Better**: fill the whole grid (4x vs x, 8x vs x, …) and fit Goodman's three parameters: `M` (ceiling, low when
  luck dominates), `r` (how fast it is approached), `β` (whether the edge survives against stronger opponents). [S]
- **Depth as levels**: number of players in a chain each beating the next ≥ 60% (Cauwet et al.) [S]; n-player
  equivalent `A ≥ 0.2` [I]. It depends on which players are admitted, and Elo fits poorly at large gaps. [S]

**Luck** [S: Goodman et al. 2025]: fix a game seed, play many games on it, repeat over 100+ seeds; report the trimmed
span (middle 95%) of first-seat win rate and the share of seeds outside the no-effect 99% interval. Separate module
order, demand/contracts and start player. For n > 2 also check other seats.

**Caveats**

- In Goodman's 2025 study the measured effect of the deal usually *grew* with skill, because strong agents exploit it.
  Seed sensitivity is therefore not "how much luck beats skill"; read it next to the ladder. [S/I]
- Untuned MCTS can mislead in both directions: with tuning, 2-player Virus fell from skill trace 0.125 to 0.000 and
  3-player Dominion rose from 0.05 to 0.22. Short rollouts with a score heuristic helped some games. Tune per
  variant family with equal effort. [S]
- Skill trace did not significantly match BoardGameGeek complexity ratings (p 0.16–0.50); only fitted β for three
  players did (ρ 0.62, p 0.03), against a proxy the authors distrust. [S]
- Rating-spread methods (Duersch et al.: standard deviation of best-fit Elo against a "50%-chess" benchmark) need a
  real player population and are two-player only. They suit later online data, not bot screening. [S/I]
- Simultaneous tags need mixed strategies. Ordinary information-set MCTS may play them predictably or exploitably;
  Goodman notes regret-based methods may suit hidden information better. Test the tag bot for exploitability. [S/I]

## 4. What needs human playtests

[J] unless noted. Bots cannot measure:

- **Clarity** (Thompson [S]): can a new player form a sensible judgement? Teach time, rules errors, first-game mistakes.
- **Downtime and load**: clock time per tag assignment and turn; price arithmetic; waiting (Kramer [S]).
- **Feel**: whether lockouts, paying a rival, or losing to the deal feel fair; tension; wanting to replay.
- **Social play**: reading and bluffing with tags, grudges, table talk, real kingmaking behaviour.
- **Theme, components, spatial pleasure** of building a station.
- **Human-relevant depth**: heuristics people can actually discover. Bot depth need not be human depth (Koster's
  slides [S]; Jaffe says AI play is not predictive of human play [S]).

Minimum protocol: per finalist variant and player count, several groups, a short standard questionnaire (would play
again, tension, fairness, confusion, downtime), decision timings, and paired "which did you prefer" comparisons as
Browne did. Then check which simulated metrics tracked the preferences.

## 5. Recommended scorecard

All targets are **[J]** except where a source is named. Treat them as starting gates and recalibrate after playtests.

| # | Metric (§) | Role | Starting target (n players) |
|---|---|---|---|
| 1 | Seat imbalance (2.3) | Gate | ≤ 0.03 (form 50+M from Althöfer; M is mine) |
| 2 | Lockout rate (2.3) | Gate | ≤ 2% of turns |
| 3 | Forced or chosen scavenge rate | Gate | ≤ 10% of turns |
| 4 | Tie rate | Gate | ≤ 5% |
| 5 | Choice width, turns and tags | Gate | median ≥ 3 |
| 6 | Skill effect, strong vs greedy `A` | Gate | 0.3–0.8 |
| 7 | Skill ladder: rungs with `A ≥ 0.2`; ST, β | Compare | more is better; ≥ 3 rungs |
| 8 | Seed sensitivity, trimmed span | Compare | report; flag > 0.5 |
| 9 | Late entropy; Uncertainty U (2.4) | Primary quality | late H 0.4–0.75; U higher is better |
| 10 | Share of game already settled | Primary | ≤ 20% on median |
| 11 | Runaway leader | Diagnostic | 1.3/n to 2/n + 0.1 (2p: 0.65–0.75 upper) |
| 12 | Drama, comeback | Diagnostic | comeback 5–25% |
| 13 | Lead change | Diagnostic | do not maximise (Browne: negative) |
| 14 | Permanence, killer actions | Diagnostic | permanence ≥ 0.6 |
| 15 | Dead time | Gate for 3–4p | ≤ 10% |
| 16 | Kingmaking KM | Gate for 3–4p | ≤ 10% of games |
| 17 | Restricted play: oblivious `R` | Interaction | ≥ 0.15 |
| 18 | Restricted play: random tags `R` | Tag value | ≥ 0.1; no fixed tag rule matches the full bot |
| 19 | Strategy entropy, dead content | Diversity | no dead content; no > 80% action template |
| 20 | Decision count, bot and human time | Viability | set from playtests |

Order of work [J]: gates 1–5 with cheap bots; 6, 17, 18 with search bots; win-probability metrics only on surviving
variants and only after the estimator is calibrated.

## Sources

Read in full or in substantial part:

- Browne & Maire, *Evolutionary Game Design* (all 16 pages; supplied PDF, also at
  https://cambolbro.com/cv/publications/ciaig-browne-maire-19.pdf)
- Thompson, *Defining the Abstract*, The Games Journal, 2000 (all; supplied PDF)

Opened, read in the relevant parts:

- Althöfer, *Computer-Aided Game Inventing*, 2003: https://svn.sable.mcgill.ca/sable/courses/COMP763/oldpapers/althofer-03-computer.pdf
- Todd et al., *GAVEL*: https://arxiv.org/abs/2407.09388
- Goodman et al., *Skill Depth in Tabletop Board Games*: https://tabletopgames.ai/assets/pdf/Goodman2024SkillAnalysis.pdf
- Goodman et al., *Seeding for Success*: https://arxiv.org/abs/2503.02686
- Duersch et al., *Measuring Skill and Chance in Games*: https://www.awi.uni-heidelberg.de/md/awi/professuren/with2/duersch_lambrecht_oechssler_2017_dp0643.pdf
- Cauwet et al., *Depth, balancing, and limits of the Elo model*: https://arxiv.org/abs/1511.02006
- Jaffe, *Understanding Game Balance with Quantitative Methods* (excerpts): https://digital.lib.washington.edu/researchworks/handle/1773/22797
- Tomašev et al., *Assessing Game Balance with AlphaZero*: https://arxiv.org/abs/2009.04374
- Czarnecki et al., *Real World Games Look Like Spinning Tops*: https://arxiv.org/abs/2004.09468
- Zuckerman, Felner & Kraus, *Mixing Search Strategies for Multi-Player Games* (excerpts): https://ijcai.org/Proceedings/09/Papers/113.pdf
- Zook et al., *MCTS for Simulation-based Strategy Analysis* (two-player case studies of metrics by agent skill): https://arxiv.org/abs/1908.01423
- Koster, *Depth and Design* (slides): https://www.raphkoster.com/wp-content/uploads/2026/07/Depth-and-design.pdf
- Kramer, *What makes a game good* (third-party copy, original not verified): https://sites.google.com/view/daggerheartgaming/about-gaming/about-games/what-makes-a-game-good

Abstract, snippet or second-hand only:

- Iida, game refinement: abstracts https://doi.org/10.1109/ICECOS.2017.8167112 and https://link.springer.com/chapter/10.1007/978-3-319-66715-7_35
- Lantz et al., *Depth in Strategic Games* (via Goodman and Koster): https://researchr.org/publication/LantzIJNT17
- Browne, *Quickly Detecting Skill Trace in Games* (via Goodman): https://doi.org/10.1109/COG51982.2022.9893686
- Elias, Garfield & Gutschera, *Characteristics of Games*: **not read**; only a catalogue/search summary. No claim
  here rests on it.

Not obtained: Browne's PhD thesis (https://eprints.qut.edu.au/17025/, server errors), so the full 57 criteria and the
exact Ludi formulas for permanence, killer moves and lead change are unverified; the Ludii metrics slides.
