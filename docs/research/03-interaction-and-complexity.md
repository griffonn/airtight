# Interaction and complexity: survey for the v0 redesign

Scope: what design literature, published games and UX sources suggest about `docs/rules/v0-baseline.md`.

Evidence labels used below:
- **[S]** a source says it (opened; numbers in brackets refer to the list at the end).
- **[snip]** seen only as a search snippet or abstract summary.
- **[A]** arithmetic or a direct consequence of the v0 text.
- **[I]** my inference. Treat as a hypothesis to test by simulation or playtest.

Web pages were mostly read through a fetch tool that summarises them; only [1], [2] and [3] were read as extracted paper text. Most design sources are essays and reviews, not controlled studies.

## Lens

MDA [1] separates mechanics, the run-time dynamics they produce, and the player's experience, and lists eight aesthetics. Its balancing example is Monopoly's feedback loop: as the gap widens, fewer players stay invested [S 1]. [I] Airtight's target should be *challenge* (spatial puzzle) plus *fellowship/competition* (reading others through prices). Each rule below is judged by whether it feeds one of those with a real decision.

Felder splits complexity into *comprehension* (understanding the rules), *tracking* (holding the state in mind) and *depth* (finding the best move), and advises the simpler option when a rule's value is unclear [S 4].

## 1. Where is the complexity, and does it pay?

[I] v0's load is mostly in scoring, not in actions. A turn is "tag five, then buy and place". Scoring has seven channels (printed, neighbours, blocked hatches, airtight, contracts, demand, tubes' indirect effects), and each module carries its own size, hatches, value, type and optional neighbour clause.

**Closest precedent: Castles of Mad King Ludwig.** Its online rules help [5] shows room completion rewards that include another turn, a free hallway/stairs, money and a rescore; passing takes money from the bank; hallways are bought and paid to the price-setter; adjacency effects are printed per room. v0's reactor, tank, engine, scavenge, tube fee and neighbour clause map closely onto these [I]. Differences: in Castles one rotating Master Builder sets all prices and buys last from the bank [S 5]; in v0 everyone prices at once. Reviews of Castles report analysis paralysis (mainly at the pricing step) as the main weakness [6][7], and one adds that iconography can confuse [6]. It is also well liked (8.75/10 in [7]). So the structure is proven, and its known failure is pace and legibility.

The Castles/v0 comparison also suggests that Airtight's own contribution is the simultaneous permutation tags. That is where the complexity budget should go.

| Subsystem | Verdict | Why |
|---|---|---|
| Secret 1–5 tags | **Keep; fix affordability** | The only strong interaction, and it is simultaneous, so no one waits [I]. Each player's secret is part of the others' puzzle. Weakness: lockouts (below). The permutation itself is untested. |
| Bank coins on leftovers | **Keep; simplify** | Self-correcting price on unwanted modules, visible on the table [I]. Cut the "buyer keeps the difference" edge case (floor the price at 0) unless simulations need it [I]. |
| Scavenge (+5) | **Keep as fallback; make it rare** | It is the lockout valve. Old-rule playtests spent 37/180 turns on it (LLM testers, old tag rule; weak). A turn with no placement gives no puzzle [I]. |
| Tubes, two shapes of purchase | **Keep tubes; simplify** | Tubes are the glue of the hatch puzzle [I]. "Free first, then at most one paid, before or after" is rules overhead; try one tube per turn, free or paid. Try two shapes if three add little (simulate). |
| Fee paid to left neighbour | **Cut: pay the bank** | An unchosen transfer whose recipient depends only on seat. At 2p it pays the sole rival; at 3–4p it is a seat-based windfall. No decision is added for the receiver [I]. A bank payment would also drain money (owner: economy work). |
| Blocked hatches (−1) | **Keep** | One rule, visible on the board, creates spatial tension on every placement [I]. |
| Five airtight bonuses | **Simplify** | Completion rewards are good, frequent, local goals (Castles [5]; smaller frequent rewards are a listed anti-paralysis tool [8]). Five different formulas plus printed points is comprehension load. Aim for fewer formulas, e.g. one "per touching thing" spatial bonus and two resource rewards [I]. |
| Reactor extra action | **Cut or replace** | A second action multiplies the options on one turn and lengthens others' wait. Capping actions per turn is a standard pacing fix [8]. Castles does ship this reward [5], so this is a judgement [I]. |
| Neighbour ring with friends/foes | **Simplify** | Two layers say one thing: the module names a type, and the ring already fixes the sign. Either print the signed icon and treat the ring as a deck-design guideline only, or make one universal ring rule. I prefer printed-only, with one magnitude (±2) [I]. Castles prints adjacency per room [5]. |
| Six contracts (3 drawn) | **Simplify** | Public races give direction and visible interaction. But first 5 / later 2 makes the race worth only 3 points [A]. "Going in Circles" (two loops) is hard to see by eye; "Hold Your Breath" overlaps airtight. Keep 3–4 clear ones with a wider first/later gap [I]. |
| Demand majorities | **Keep** | One sentence, public from setup, forces watching rivals [I]. Friendly ties: see below. |
| Round count per player count; shelf always 5 | **Change** | See §3. Shelf of 5 means the last buyer chooses from 4 (2p), 3 (3p), 2 (4p) if everyone buys [A]; contention and agency differ a lot by count. Test shelf = players + 2 [I]. |

**Friendly ties.** Sagarin and Sagarin distinguish friendly ties (next place is skipped) from "overly-friendly" ties (next place still paid), and show the latter can create incentives to score less [3]. v0 pays only first place in demand, so it does not have that defect [A]. If a second-place reward is added for 3–4p, do not let the third player inherit second after a tie for first.

**Lockout arithmetic** [A], assuming random tags, no bank coins and round one with 8 coins: at 3p a given module is affordable with probability 22/25 (88%); at 4p only 53/125 (42%), because the price is the sum of three tags (mean 9). Real tagging is not random, but 4p as written looks too expensive early.

**Randomness.** Shelf refills, contracts and demand are revealed before decisions (input randomness); there is no die after a choice. Input randomness is commonly preferred for strategy play, and Burgun argues against output randomness outright [S 9][S 10]. Keep it that way. The uncertainty in tags comes from people, not chance.

## 2. How players affect each other

**Channels** [A]: tag prices, taking modules others want, contract races, demand majorities, bank coins, the tube fee. No rule damages another station.

**Is it enough?** [I] Yes in kind, probably weak in scoring. The rulebook's sample 83-point station draws 2 from contracts and 4 from demand (7%) (one sample). The interaction therefore runs through prices and denial. Playtest note: a price system without a pricing step "felt like solitaire", which supports keeping tags. Aleknevicus argues lack of interaction dulls multiplayer play while some players like it [11]; League of Gamemakers advises erring toward more, noting cruel interaction puts many players off [12].

**Targeting.** A tag sits on a module, not on a person, so at 3–4p a high tag hits whoever buys it. Making single-player targeting hard is a listed remedy for the three-player problem [13]. This is a real strength of v0 [I]. It does not remove targeting: when only one rival can use a module, a 5 on it is aimed.

**Kingmaking.** The standard case: a player who cannot win decides who does [13][14]. Proposed remedies include hidden victory information, less direct interaction and harder targeting [13][14]; hiding costs end-game tension [14], and Wehrle defends kingmaking in narrative-driven games (reported in [14]). [I] v0 has a specific hole: **in the final round coins are worthless**, so tag income and the tube fee have no value and tags become free blocking. A trailing player loses nothing by putting 5 where one contender needs to go. Options: give leftover coins a small value (e.g. 1 point per 5), which puts a cost back on the tag choice; or end the last round with a different price rule. The first is simpler. It only partly fixes it, since permutation tags must put the 5 somewhere.

**By player count** [I]:
- **2p:** no kingmaking. Tags are fully targeted (your price is exactly the rival's tag, minus bank). Spite is zero-sum and fair game; the risk is lockout and a "+5 on what they can barely afford" dominant move.
- **3p:** the "two trailing gang up on the leader" pattern [13] is possible but muted by module-based prices. The final-round hole matters most here.
- **4p:** each tag is one third of a price, so influence is diluted and prices may feel noisy; affordability is worst (above); only two modules remain for the last buyer. Consider a smaller tag set, more starting coins, or a price rule that does not scale with count (economy work).

**Scores: public or hidden?** Keep scores public [I]. v0 has few hidden elements, and MDA notes that competition needs clear feedback on who is winning [1]. Much of the score is end-game, so the live total is not the final one; the UI should show both (§4). Hidden goals are a possible later variant if kingmaking shows up in tests.

## 3. Start-player rotation

[A] With 9 rounds: 2p gives 5 starts against 4; 3p gives 3 each; with 8 rounds 4p gives 2 each. Only 2p is unequal.

**Which seat is favoured is not obvious** [I]. The start player picks first from the shelf, but has received no tag payments yet; later players have collected money from earlier buyers and see what is gone. The tube fee also flows to the next in turn order. Simulation should measure this; do not assume first-player advantage.

**Evidence that order matters:** first mover wins about 58.8% among top two-player Dominion players (community statistics relayed in [15]); seat 1 wins 28.0% against 22.6% for seat 4 in 4-player Magic Commander, with the gap shrinking as games lengthen (self-reported app data) [16]. These are other genres; they show only that it is worth measuring.

**What published games do:**
- Castles: the price-setter rotates and buys last, paid by others [5]. First choice and price income go to different players.
- Patchwork: turn order comes from a time track; whoever is behind moves next, so order is something you spend for [17][18].
- Bidding for first player and ending rules that equalise turns are proposed compensations [15]; equal turns or catch-up order are common [snip 19].

**Recommendation** [I]: make rounds a multiple of the player count (2p: 8 or 10; 3p: 9; 4p: 8). It costs no rules. Then simulate seat win rates; only if a seat still leads, add compensation (starting coins by seat is cheapest). Alternative: the player with fewest points or coins starts, which also gives catch-up but adds a tie rule and invites sandbagging.

## 4. Legibility and pace limits for online play

**Waiting.** Johnson argues asynchronous play needs mechanics that minimise waiting, and that synchronous designs should not just be retrofitted [20]. Board Game Arena's (deprecated) clock page shows per-player time banks in real-time and turn-based modes, and skipping or forfeit when time runs out [21]. Galaxy Trucker's timed, simultaneous building is criticised as an accessibility barrier, with long passive stretches elsewhere [22]; so prefer simultaneity without a speed race.

Proposed limits [I, not sourced thresholds]:
1. **At most two submissions per player per round** (tags; then one turn). Tube and placement submit together. No mid-turn or out-of-turn prompts, no reactions.
2. **One placed module per turn** (no reactor chain).
3. **Every phase has a legal default** for timeouts: scavenge; a preset or random tag order.
4. **Allow planning while waiting:** ghost placements and premoves. A shelf that changes only by removal helps.
5. v0 implies about 18 asynchronous wake-ups per player at 9 rounds [A]. If that is too slow, shorten the game before adding phases.

**Legibility.** The Isle of Cats review reports easily missed room icons leading to end-game groans [23]; Castles reviews report confusing icons [6] and long pricing turns [7]. Rules should therefore keep every fact either on the board or computable by the interface:
- Show each module's **final price for the viewer** after reveal, not tags minus bank coins.
- Highlight open, blocked and matched hatches, and preview the points of a placement (airtight, neighbours, blocked).
- Show "points so far" and "if the game ended now" (neighbours, blocked, demand, contracts) with a breakdown.
- Put at most one special clause on a module, as an icon plus number. Avoid goals that require tracing paths.
- [I] Keep shape and type distinguishable without colour alone ([22] flags colour and small-detail problems).

**Analysis paralysis.** Contributing factors listed in [8] include large option sets, irreversibility and all-or-nothing outcomes. Airtight has permanent placement on an unbounded grid and 120 tag orders (5!) [A]. The tag step is simultaneous, so its cost is the slowest player's time. [I] A UI undo before commit helps; if tag time is high in tests, try three tag values with repeats.

## Measuring the result

The Player Experience Inventory (30 items, ten constructs including challenge, clarity of goals and rules, ease of control, mastery, autonomy) held up in an independent pre-registered study (N=1518): a ten-factor model fit best, immersion was weak, and the authors advise against averaging into one score [2]. It was validated on recalled **video** games, so use it to compare our own versions. Avoid the GEQ: a validation (N=633) found no support for its seven factors [snip 24]. For rules questions, logged data (lockout rate, scavenge rate, seat win rate, turn time, tag entropy, final-round score swing) will be more informative than questionnaires [I].

## Gaps

- No opened academic study on kingmaking, tag-like pricing or board-game downtime; the player-count claims are mostly reasoning.
- Simultaneous-choice bluffing: searches found little that addresses how it changes with player count.
- Carcassonne and Barenpark: snippets only, not used for any verdict. Galaxy Trucker: accessibility page only.
- Two Games Precipice essays on interaction and turn order could not be fetched.
- No source gives a numeric limit for decisions per round or wait time.

## Sources

1. Hunicke, LeBlanc, Zubek, *MDA: A Formal Approach to Game Design and Game Research*. https://users.cs.northwestern.edu/~hunicke/MDA.pdf
2. Perrig et al., *Independent Validation of the Player Experience Inventory* (CHI '24; PsyArXiv copy). https://www.alphaxiv.org/abs/psyarxiv:yj82m
3. Sagarin & Sagarin, *When Better Performance Leads to a Loss* (Analog Game Studies 13(4); opening sections read). https://escholarship.org/uc/item/1n82s3xp
4. Felder, *Design 101: Complexity vs Depth*. https://www.gamedeveloper.com/design/design-101-complexity-vs-depth
5. Board Game Arena help, Castles of Mad King Ludwig. https://en.doc.boardgamearena.com/Gamehelpcastleofmadkingludwig
6. Gaming Trend review of Castles. https://gamingtrend.com/reviews/madness-grayscale-castles-mad-king-ludwig-review/
7. What's Eric Playing review of Castles. https://whatsericplaying.com/2024/08/05/castles-of-mad-king-ludwig/
8. Skeleton Code Machine on analysis paralysis. https://www.skeletoncodemachine.com/p/analysis-paralysis
9. *The 2 types of randomness* (Game Developer). https://www.gamedeveloper.com/game-platforms/the-2-types-of-randomness-and-how-to-apply-them-to-your-board-game
10. Burgun, *Randomness and Game Design*. https://gamedeveloper.com/design/randomness-and-game-design
11. Aleknevicus, essay on player interaction (reposted copy). https://sites.google.com/view/daggerheartgaming/about-gaming/about-games/player-interaction
12. League of Gamemakers, game elements: interaction. https://leagueofgamemakers.com/game-elements-interaction
13. Skeleton Code Machine, *Solving the three-player problem*. https://www.skeletoncodemachine.com/p/three-player-problem
14. Skeleton Code Machine, *Is kingmaking cursed?* https://www.skeletoncodemachine.com/p/is-kingmaking-cursed
15. A Trivial Knot, *First player advantage*. https://freethoughtblogs.com/atrivialknot/2019/07/28/first-player-advantage/
16. Mythic Tools, Commander seat statistics. https://mythic.tools/articles/does-going-first-matter-in-commander-what-900-000-games-say
17. Wikipedia, *Patchwork*. https://en.wikipedia.org/wiki/Patchwork_(board_game)
18. Meeple Mountain review of Patchwork. https://www.meeplemountain.com/reviews/patchwork/
19. Search snippets on unequal turns (BoardGameGeek thread, not opened). https://boardgamegeek.com/thread/3202757/unequal-turns-why
20. Johnson, *Analysis: Asynchronicity in Game Design*. https://www.gamedeveloper.com/game-platforms/analysis-asynchronicity-in-game-design
21. Board Game Arena, Game clock (marked deprecated). https://en.doc.boardgamearena.com/Game_clock
22. Meeple Like Us, Galaxy Trucker accessibility teardown. https://www.meeplelikeus.co.uk/galaxy-trucker-accessibility-teardown/
23. Meeple Mountain review of The Isle of Cats. https://www.meeplemountain.com/reviews/the-isle-of-cats-review-feline-good/
24. Law, Brühlmann, Mekler (2018), GEQ review and validation (OSF abstract summary via search; full text not opened). https://osf.io/2kw4g
