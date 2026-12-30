# 02 — Economy and pricing: survey for the Airtight redesign

Markers: **[S]** what an opened source says; **[I]** my inference; **[C]** my own computation; *(snippet)* / *(abstract)* when I did not read the full thing. n = player count.

## 0. Headline

1. **v0 has no drain.** Tags and tube fees are player-to-player; scavenging, shelf coins and engine bonuses add money. Supply only rises, and it is worth nothing at the end. [C from rules]
2. **The five prices always sum to 15(n−1)**, so the mean price is fixed at 3 / 6 / 9 against the same 8 coins and 5 per scavenge. Tags cannot say "everything is cheap" or "this is worth triple"; they only rank. [C]
3. **Your own tag never changes your own price.** Protecting what you want is free. [C]
4. Lockouts are a 3–4 player phenomenon under the 1–5 rule; at 2 players they are essentially impossible. The 21/180 figure came from a different, older rule and should not be carried over. [C/I]

## 1. What theory predicts about the tag rule

### Money flow
**[S]** Adams and Dormans describe internal economies as resources moved by sources, drains, converters and traders, whose feedback loops drive much of the dynamics ([sample chapter 5](https://ptgmedia.pearsoncmg.com/imprint_downloads/peachpit/peachpit/samplechapters/0321820274/0321820274_gamemechanics_ch05section.pdf), [Dormans, AIIDE paper](https://cdn.aaai.org/ojs/12477/12477-52-16005-1-2-20201228.pdf)). The four-function summary itself I saw only as a *(snippet)* of the Peachpit excerpt.

**[I]** In those terms: purchases and tubes are *traders*; scavenge, shelf coins and engines (2 per hatch) are *sources*; there are no drains. Reactor (extra action) and tank (free tube) are converters of tempo and coins.

**[C]** Toy money-flow simulation (random tags, buy a random affordable module, else scavenge; no geometry, engines or tubes; 4000 games):

| n | mean coins at end (start 8) | shelf coins injected per game, all players | lockout share of turns |
|---|---|---|---|
| 2 | 17.8 | 19.6 | 0.0% |
| 3 | 13.3 | 14.9 | 0.8% |
| 4 | 12.1 | 8.2 | 5.1% |

At 2 players the shelf alone injects more than the 16 starting coins (3 of 5 modules are left over every round). Engines would add more.

**[I]** Inflation here does not raise prices (tags are capped at 5); it makes the cap stop binding. Late game, more and more players can afford anything, so tags degrade from prices into mere revenue allocation.

**[S]** Contrary example: [The Estates](https://cs.uwaterloo.ca/~dtompkin/archive/dtlib/base/The%20Estates.pdf) gives each player $12M, adds none during play, and scores only money a player has deliberately set aside; all auction payments go between players. So zero drain is workable when nothing adds money either. A search summary *(snippet)* of video-game writing notes closed economies are tuned at design time but scale badly with player count, and can seize up by hoarding.

### What tag goes on the module you want?
**[C]** My tag on module m affects (a) what I receive if a rival buys m and (b) rivals' price for m. It never affects my price. Therefore:
- If I act **later** than a rival who might take m, put **5** on m: maximum deterrent, at no cost.
- If I act **first** (turn order is known when tagging), m is already safe: put **1** on it and spend the high tags on modules others want.
- The only cost of a 5 is opportunity: another module gets a low number, which is a gift to whoever wants that one, including a rival.

**[I]** So the interesting decision is not "what is this worth" but "which four rival-relevant modules get 4-3-2-1". The old playtest's favourite move (surcharge what the rival wants and can just afford) is this targeting, and survives.

**[S]** Theory backs distortion whenever payments go to rivals. In sealed-bid auctions where losers benefit from the winner's payment, first-price bids fall as that externality grows and the second-price effect is ambiguous ([Maasland & Onderstal](https://ideas.repec.org/p/tiu/tiucen/f9ffd48b-e33c-4443-895b-0b5cd46dbbca.html), *abstract*). Knaster's sealed-bid fair division is not truthful in equilibrium: players shade or pad, yet the allocation stays efficient and average welfare is unchanged ([Van Essen 2013](https://www.mdpi.com/2073-4336/4/1/21)). Partnership dissolution with shared payments can be efficient when shares are equal ([Cramton, Gibbons & Klemperer](https://cramton.umd.edu/papers1984-1989/87econ-dissolving-a-partnership-efficiently.pdf)). **[I]** Those are bidding, not posted-price, settings: they support "expect strategic, not honest, numbers", not any specific tag strategy. Honest tags are not a design goal; readable bluffing is.

**[S]** Self-assessment schemes get honest-ish prices only by attaching a cost to the number you declare: a fee on the declared value plus an obligation to sell ([Weyl–Zhang summary](https://www.progress.org/wiki/weyl-zhang-depreciating-licenses/), secondary). v0 has the obligation (anyone may buy) but no fee.

### Scaling with player count
**[C]** Sum of n−1 uniform tags:

| n | price range | mean | P(a given module > 8) | cheapest of five, mean | P(all five > c) |
|---|---|---|---|---|---|
| 2 | 1–5 | 3 | 0 | 1.0 | 0 for c ≥ 1 |
| 3 | 2–10 | 6 | 12% | 3.4 | c=2: 80%, c=3: 45%, c=4: 13%, c=5: 0.8% |
| 4 | 3–15 | 9 | 58% | 5.8 | c=4: 84%, c=5: 62%, c=6: 31%, c=7: 6% |

(Exact over all independent permutations; ignores shelf coins and placement.) Because the minimum can never exceed the mean, holding 3(n−1) coins guarantees something is affordable. With 4 players that is 9, more than the starting 8. A *specific* module can cost up to 10 (3p) or 15 (4p). "Placeable" restrictions and earlier buyers removing cheap modules make real lockouts worse than this.

Coins to scavenge ratio: one scavenge buys 1.67 / 0.83 / 0.56 average modules at 2 / 3 / 4.

### Is paying a rival worse with 2 players?
**[C]** Per coin, yes. Paying p shifts your position against the average rival by p·n/(n−1): ×2.0, ×1.5, ×1.33. Per purchase, no, because prices grow: at mean price the shift is 6, 9, 12. **[I]** At 2 players every purchase is a direct transfer to the only opponent, so scavenging to "not feed them" is more tempting per coin; at 4 players the sting is size, not direction.

In the symmetric case where all buy every round, transfers net to zero: you pay about 3(n−1) and receive about 3 from each of n−1 rivals. Lockouts come from timing (first actor has received nothing yet) and variance, not aggregate shortage.

### What a scavenge costs
**[C]** The rulebook's sample: 83 points from 9 modules. Pieces 61 + airtight 16 = 77, about **8.6 points per module turn** (6.8 printed/neighbour/blocked only). **[I]** This is an upper bound (it credits tube effects to the module turn and the module may not have improved a station), but a scavenge is plausibly about 10% of a score. It buys nothing in the last round, and coins earned late have little use. Paying rivals in the last round costs nothing in score terms, so final-round tags are pure blocking.

### Positive feedback
**[S]** Adams defines positive feedback as one achievement making later ones easier; it ends stalemates but unchecked it decides games early; remedies include negative feedback such as draft order, limiting rewards, caps, other victory measures, and chance ([Designer's Notebook](https://gamedeveloper.com/design/designer-s-notebook-positive-feedback)). **[I]** v0 has weak money snowball: one buy per turn caps what wealth does, and every purchase funds rivals (mild negative feedback). Engine and reactor are the loops to watch. No runaway leader is demonstrated; do not add catch-up before simulation shows one.

## 2. Lockouts, runaway leaders, player count: precedents

| Game / source | Mechanism | What is reported |
|---|---|---|
| [Isle of Skye](https://www.spielkarten.com/wp-content/uploads/2019/07/22160078_IsleOfSkye_EN.pdf) (rules) | Price 2 tiles with your own coins; a buyer pays you and you also get your stake back; unbought tile: you keep it and **lose** the stake. From round 3, extra income per player ahead of you. 5 gold = 1 VP. | [Review](https://www.chaoscards.co.uk/blog/isle-of-skye-whats-in-storr) *(snippet)*: protecting a tile with a high price costs later buying power. Pricing has a real cost, and catch-up is income, not points. |
| [Castles of Mad King Ludwig](https://rulespal.com/castles-of-mad-king-ludwig/rulebook) (rules copy) | One rotating Master Builder prices all rooms, is paid by others, buys last and pays the bank; unbought rooms gain coins; pass for 5,000 (start 15,000); 10,000 leftover = 1 VP. | [Meeple Like Us](https://www.meeplelikeus.co.uk/the-castles-of-mad-king-ludwig-2014/) praises the competing incentives: sell, do not sell too cheap, do not be left with trash. Its supply adds money and drains it (the builder's own purchase). |
| [The Estates](https://cs.uwaterloo.ca/~dtompkin/archive/dtlib/base/The%20Estates.pdf) | One bid each; the auctioneer either sells to the top bidder or keeps the piece and pays them that bid; all pass: auctioneer gets it free. | I-cut-you-choose discipline; closed money. The all-pass rule is an anti-stall floor. |
| Power Grid | Leader is disadvantaged by turn order | [League of Gamemakers](https://leagueofgamemakers.com/ask-the-league-should-games-have-a-catch-up-mechanic): players deliberately hold back; one designer calls catch-up "a patch"; another notes one player's catch-up is another's stolen win. |
| [Colony analysis](https://brandonthegamedev.com/colony-letting-leaders-lead/) | Discard a card for resources equal to the point gap | Guest author reports blowouts almost always became nail-biters, and objects to the overcompensation; suggests decoupling resources from points instead. Anecdotal. |

**[I]** Lessons: (a) score-linked catch-up invites sandbagging, and in Airtight most points are computed only at the end, so "the leader" is not visible; skip it. (b) Fix lockouts with a floor (a guaranteed, not-worthless fallback), not with more money. (c) Fix scaling by making price independent of n, not by per-n starting coins. (d) Give leftover coins a small point value so scavenging and selling are never dead, at the cost of encouraging hoarding. Contrary view: coins worth nothing keeps scoring about the station.

I found no controlled study of lockout fixes or player-count scaling in auction games; the above is rules and designer/reviewer opinion.

## 3. Candidate pricing rules

Common patches to sweep with every candidate (and with v0 as control):
- **Coin score:** 1 point per k leftover coins, k ∈ {none, 3, 4, 5}.
- **Scavenge:** +s coins, s ∈ {3, 4, 5, 6}; variant "+s and a free tube".
- **Floor:** "If you can afford no module you can place, you may instead take the cheapest placeable one by paying all your coins to the highest tagger." Exploit: spending down to zero on purpose; measure its frequency.
- Starting coins c ∈ {6, 8, 10, 12}; shelf coin on/off or capped.

### R1. Top tag (recommended first test)
> Everyone secretly tags the five modules 1–5 and reveals. A module's price is the **highest tag another player put on it**, minus shelf coins. Pay it to that player; on a tie, to the tied player next clockwise from you.

- **Incentive:** one look, one payee, no addition. Price 1–5 at every n. You earn only when your tag is the top one.
- **[C]** Mean price over random tags 3.0 / 3.8 / 4.2. Toy lockout at 4p: 3.2% (v0: 5.1%), so money concentrating on few payees still strands some players; not zero.
- **Exploit:** own-tag protection still free; middle tags become irrelevant; tie rule gives seat-order effects; kingmaking by choosing which rival to out-tag is small but present.
- **Sweep:** tag set {1–5, 1–3 plus two blanks, 0–4}; tie rule (clockwise / split / nobody paid).

### R2. Buy from your neighbour
> Everyone secretly tags 1–5 and reveals. You pay **only the tag of the player on your right**, to that player. The direction flips every round.

- **Incentive:** each player is exactly one rival's shopkeeper: the 2-player game at every n. Fastest to operate.
- **[C]** Mean 3; toy lockout 0.0–0.3%; end money close to v0.
- **Exploit:** tags aim at one person, so sharper targeting; others' tags on your wish are irrelevant, so less table-wide tension; alternate-direction seating may produce kingmaking.
- **Sweep:** fixed versus flipping direction; 3p and 4p first-player advantage.

### R3. Stake your claim (self-assessment; recommended challenger)
> Everyone secretly tags the five modules **0–4** and reveals. To buy a module, pay the highest other tag to that player, **and pay your own tag on it to the bank**.

- **Incentive:** protecting a module now costs you if you end up buying it. Overstating and understating both have a price. Adds the missing drain.
- **[C]** Price 0–8. Toy (random tags) lockout 2% / 10% / 15% with 8 coins and end money about 5, so it needs more starting coins or a richer scavenge; strategic players will pay less than random ones.
- **Exploit:** the first actor puts 0 on their wanted module (safe and free): measure seat advantage. Bluff tags on modules you will never buy stay free.
- **Sweep:** c, s, tag set {0–4, 0–3+one extra zero}; own tag paid to bank in full or halved.

### R4. Rotating price-setter (published precedent, not secret)
> The start player alone assigns prices {1,2,3,4,5}, openly. Others buy in turn, paying the setter. The setter buys last and pays the bank.

- **Incentive:** Castles' sell / do-not-gift / do-not-get-stuck tension; one decision per round instead of n.
- **Exploit:** spite and kingmaking by one player; downtime; loses the simultaneous secret choice testers liked, so it is a benchmark, not a favourite. Variant: setter prices secretly, revealed after the first buyer commits to scavenge or buy (adds bluff, adds procedure).
- **Sweep:** price ladder {1–5, 1,2,3,5,7}; player count (setter frequency differs with rounds: 9 does not divide evenly by 2; 8 does not by 3).

### Not recommended
- Paying the v0 sum to the bank: adds a drain but removes the sell motive; tags become pure spite.
- Isle of Skye real-coin stakes: the best-founded self-assessment, but coin handling on five modules per player is heavier than v0. Keep as fallback if R3's costs prove too opaque.

### Metrics for the simulation team
Lockout rate; voluntary scavenge rate; win rate by seat; money supply by round; share of turns where the price changed which module was bought; correlation between a player's tag and a rival's demonstrated want; score gap trajectory; regret from the own-tag (R3). Use strategic agents: the toy figures here assume random tags and random purchases and are **only scale checks**.

## Sources
Opened: [Machinations sample chapter](https://ptgmedia.pearsoncmg.com/imprint_downloads/peachpit/peachpit/samplechapters/0321820274/0321820274_gamemechanics_ch05section.pdf) · [Dormans AIIDE paper](https://cdn.aaai.org/ojs/12477/12477-52-16005-1-2-20201228.pdf) (searched passages) · [Adams, positive feedback](https://gamedeveloper.com/design/designer-s-notebook-positive-feedback) · [Van Essen 2013](https://www.mdpi.com/2073-4336/4/1/21) (searched passages) · [Cramton et al. 1987](https://cramton.umd.edu/papers1984-1989/87econ-dissolving-a-partnership-efficiently.pdf) (searched passages) · [Maasland & Onderstal](https://ideas.repec.org/p/tiu/tiucen/f9ffd48b-e33c-4443-895b-0b5cd46dbbca.html) (abstract) · [Weyl–Zhang summary](https://www.progress.org/wiki/weyl-zhang-depreciating-licenses/) · [The Estates rules](https://cs.uwaterloo.ca/~dtompkin/archive/dtlib/base/The%20Estates.pdf) · [Isle of Skye rules](https://www.spielkarten.com/wp-content/uploads/2019/07/22160078_IsleOfSkye_EN.pdf) · [Castles rules copy](https://rulespal.com/castles-of-mad-king-ludwig/rulebook) · [Meeple Like Us on Castles](https://www.meeplelikeus.co.uk/the-castles-of-mad-king-ludwig-2014/) · [League of Gamemakers](https://leagueofgamemakers.com/ask-the-league-should-games-have-a-catch-up-mechanic) · [Colony analysis](https://brandonthegamedev.com/colony-letting-leaders-lead/)

Seen only as search summaries: [Chaos Cards on Isle of Skye](https://www.chaoscards.co.uk/blog/isle-of-skye-whats-in-storr) · [Peachpit excerpt](https://peachpit.com/articles/article.aspx?p=1925649) · [closed-economy tutorial](https://code.tutsplus.com/balancing-a-closed-economy-in-multiplayer-games--cms-28730a).

Not covered by any source read: cost-curve pricing of heterogeneous items (found only second-hand notes), Dutch auctions, action/tempo valuation in board games. The tempo estimate above is my own arithmetic.
