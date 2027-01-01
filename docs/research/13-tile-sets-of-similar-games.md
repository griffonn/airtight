# Tile sets of similar games (comparative research for the new deck)

Castles of Mad King Ludwig is in report 10. Marks: **O** = page or PDF opened, **S** = search snippet only,
**M** = from memory, **C** = computed here. Source keys in [brackets] are listed at the end.

## Results

1. **Our rooms have few connections.** Mean 2.20 hatches, against 2.40 road/city edges in Carcassonne, 2.55 path edges in
   Saboteur and about 2.57 doors in Ludwig (C).
2. **The share of 4-hatch rooms is the outlier:** 8%, against 15% (Saboteur), 18% (Carcassonne), 21% + 3% more (Ludwig).
3. **One-connection pieces are rare elsewhere:** 5% (Saboteur), 10% (Carcassonne), 15% (Ludwig), 23% ours.
4. **More hatches is probably the lever on the 85–89% airtight rate (report 11).** Applying our greedy seal rates by hatch
   count (100/88/73/53%) to other mixes gives: ours 84% (measured 85%), Ludwig about 78%, a 5/35/35/25 mix 75% (C).
   This holds seal rates fixed, which they will not be. Simulate it.
5. **Reward follows difficulty.** A completed Carcassonne city scores double (M); Burgundy regions score superlinearly
   (1 to 36 points for 1 to 8 spaces); in Ludwig more doors bring a richer completion reward. Our printed points reward
   difficulty only through the formula's guessed P(h).
6. **Types differ by one visible rule each**, not by shape alone: price ladder (Alhambra), size tier (Bärenpark),
   own scoring rule (Burgundy, Carcassonne, Ludwig).
7. **Repetition is normal.** Saboteur has 40 cards in 16 edge designs, good ones repeated 3–5 times, blocked ones single.
   Our 60 rooms are all different.

## Connections per piece

Carcassonne counts only road and city edges. Field edges also have to match, so it has no real "closed side". This
is an analogy for features that stay open, not for doors. Saboteur counts edges touched by a path, blocked or not.

| Share of pieces, % | 0 | 1 | 2 | 3 | 4 | more | mean |
|---|---|---|---|---|---|---|---|
| Carcassonne (72) [W1], C | 6 | 10 | 42 | 25 | 18 | 0 | 2.40 |
| Saboteur (40 path cards) [W2], C | 0 | 5 | 50 | 30 | 15 | 0 | 2.55 |
| Ludwig (75), report 10 | 0 | 15 | 40 | 21 | 21 | 3 | 2.57 (C; "more" taken as 5) |
| Airtight (60) | 0 | 23 | 42 | 27 | 8 | 0 | 2.20 |
| Galaxy Trucker (144) | | | | | | | 1–4 per tile (O, [G1]); no counts found |
| Tsuro (35) | | | | | all, two points per side | | every tile alike (M) |

## The sets

| Game | Pieces | By type | Size, value and price | Player count |
|---|---|---|---|---|
| Carcassonne [W1 O, R O] | 72 | 6 monasteries; city edges on 44 tiles, roads on 45 | all one square; value comes from the finished feature | same 72 for all: about 35/23/17 turns each for 2/3/4 (C) |
| Saboteur [W2 O] | 40 path cards | 31 through (7 designs), 9 blocked or dead-end only (9 designs) = 22% blocking (C) | no values | same deck; hand size changes |
| Alhambra [Q O, L O] | 54 | 7, 7, 9, 9, 11, 11 of six types | price 2–8, 3–9, 4–10, 5–11, 6–12, 7–13; walls 0–3 | same 54 |
| Bärenpark [B O, A S] | 52 green areas, 28 houses, 12 enclosures, 16 statues | greens 1–3 cells, houses 4, enclosures 5 (sizes S) | greens score 0; houses 1–7; enclosures 6–8; statues to 16 | supply scales: food and river tiles 4 per player; houses and statues thinned for 2–3 |
| Castles of Burgundy [CB O] | 164 hexes | buildings 56, animals 28, knowledge 26, ships 26, castles 16, mines 12 | one hex each; regions 1–8 score 1–36, plus 10 to 2 by phase | market 12/18/24 spaces |
| Galaxy Trucker [G1 O, G2 S] | 144 | cannons 23+8 double, engines 19+7, batteries 15, holds 15+9, cabins 16, shields 8, structural 8, aliens 12 | no price; cost is time and risk | same pool for 2–4 |
| Patchwork [P S] | 33 patches | no types | 2–8 cells; cost 0–10 buttons; time 1–6; income 0–3; empty cell −2 | 2 players only |
| Suburbia [SU S] | 100 stacked + 24 basic | stacks A/B/C 32/36/32 | price and power rise by stack | 15/18/21 per stack for 2/3/4 |
| Between Two Castles [BT S] | 147 rooms + specialty | 7 types × 21 | | |

Briefly (all S): Planet Unknown 144 tiles, 12 each of 12 shapes [PU]; Cottage Garden 36 flower tiles [CG]; Isle of Cats 85
cats in 5 colours, with cats drawn per day scaled 8/12/16 [IC].

### Alhambra's ladder [Q, L], points C from those

| Type | Tiles | Price range | Last-round 1st/2nd/3rd | 1st points per mid price |
|---|---|---|---|---|
| Pavilion | 7 | 2–8 | 16/8/1 | 3.2 |
| Seraglio | 7 | 3–9 | 17/9/2 | 2.8 |
| Arcades | 9 | 4–10 | 18/10/3 | 2.6 |
| Chambers | 9 | 5–11 | 19/11/4 | 2.4 |
| Garden | 11 | 6–12 | 20/12/5 | 2.2 |
| Tower | 11 | 7–13 | 21/13/6 | 2.1 |

The cheap type is scarce and pays less, but is better per coin. Unequal counts create types of different weight
without new rules.

## How risk is rewarded

- **Carcassonne:** an unfinished city scores half at game end; roads and monasteries lose nothing per tile (M). 18 of 72
  tiles (25%) have exactly one city edge and so cap a city without opening another (C). With 3 draws, about 58% to see at
  least one (C, ignoring where it fits).
- **Galaxy Trucker:** every exposed connector is a liability, to meteors and events [G1 O]. Well-connected pieces make
  building easy and leave more to close.
- **Bärenpark:** finishing earlier takes a higher statue; tiles of one shape are stacked best on top [B O].
- **Burgundy:** bigger regions pay superlinearly, earlier ones pay more [CB O].
- **Saboteur:** blocked cards are a minority used as attacks, not a gamble.

## Spread between best and worst

| Set | Range |
|---|---|
| Alhambra prices | 2–13 overall; 6 coins inside each type |
| Bärenpark houses (same size) | 1–7 |
| Bärenpark enclosures (same size, unique shapes) | 6–8 |
| Burgundy region score | 1–36 |
| Patchwork button cost | 0–10 |
| Ludwig printed points | 1–7 |
| Airtight printed points | 3–9 |

Where value is a market price (Patchwork, Alhambra), costs spread widely. Where every piece is takable by anyone and
printed points do the work (Bärenpark enclosures), unique shapes get a narrow range.

## What the average number of connections has to be

With *h* hatches on a new room and *j* of them joining, open hatches change by *h* − 2*j*. From the hub's 4, after eight
rooms: 4 + 8 × (mean *h* − 2 × mean *j*) (C). With one join each: 2.20 gives 5.6 open, 2.4 gives 7.2, 2.6 gives 8.8;
every extra double join takes 2 back. So a mean of 2 only stands still, and closing loops eats the surplus. No game found
publishes a rule for this; the three comparable sets sit at 2.4–2.6. Tubes also add or remove openings, so this is a
guide, not a prediction.

## Principles for our deck

| # | Principle | Basis | Where our rules break the analogy |
|---|---|---|---|
| 1 | Mean hatches 2.4–2.6 (now 2.20). | computed from sourced counts | Blocked hatches cost −1 and stations are private; more hatches also means more penalty and more bought tubes. |
| 2 | Try 1/2/3/4 hatches = 10/40/30/20% (mean 2.6; about 78% sealed with fixed rates). For 75%, 5/35/35/25. | computed; the target mix is my judgment | Seal rates were measured with greedy bots on today's deck. |
| 3 | Each type has one dominant hatch count and at most two others (for example a type that is mostly 2s, one mostly 4s). | sourced (Ludwig fixes it in 6 of 8 types); numbers my judgment | Tanks' free tube makes their own difficulty interact with everyone else's. |
| 4 | The seal reward rises with the type's hatch count, worth roughly as much as the printed points for the hardest type (completion about doubles value). | Carcassonne 2× (from memory); my judgment | Our extra action and free tube are not measured in points. |
| 5 | One sentence per type: what it wants, when it pays. No two types pay on the same event. | sourced (Burgundy, Ludwig, Bärenpark); my judgment | — |
| 6 | Three size tiers with rising printed points (2–3, 4, 5–6 cells), about +1 per tier. | sourced idea (Bärenpark); numbers my judgment | Our stations are unbounded up to 31 cells, so size costs little: there is no board to fill, unlike Bärenpark or Patchwork. |
| 7 | Printed points span about 1–8; rooms with the same shape class and hatches differ by at most 2. | sourced ranges (table above); choice my judgment | Tags add a price on top, so bargains are priced by rivals. |
| 8 | Allow about 20–30 distinct (shape, hatch) designs, with common ones repeated 2–3 times, so players learn what is still to come. | sourced (Saboteur, Planet Unknown, Alhambra); number my judgment | Our design rule "shape tells the type" and unique names lose flavour. A game uses only 5 + 7n rooms. |
| 9 | Keep the awkward pieces single and well paid (4 hatches, big crooked shapes); keep easy pieces common. | sourced pattern (Saboteur singles); my judgment | — |
| 10 | Scale the supply per player and keep the type mix fixed, as we do (5 + 7n, one of each type per block). Also check hatch mix per block or per game. | sourced (Bärenpark, Burgundy, Suburbia) | A 2-player game sees 19 of 60 rooms, so random hatch mix swings much more than Carcassonne's full 72 (C). |
| 11 | Unequal type counts or prices are a usable lever (scarce and cheap against common and rich). Do not use it now. | sourced (Alhambra); my judgment | Contracts and demand assume five equal types. |
| 12 | One-hatch rooms at most 10–15%, and never the best points per coin. | sourced shares; my judgment | A one-hatch room is our only instantly airtight piece and counts for Hold Your Breath. |

## Gaps and doubts

- **Missing:** Galaxy Trucker connector counts (the figure I wanted most), Patchwork's per-patch table, Alhambra's wall
  counts, Isle of Skye. BoardGameGeek, its sister wiki and a Carcassonne wiki refused automated reading; not bypassed.
- **Carcassonne** edge totals from Wikipedia's table add to exactly the 94 road, 79 city edges on [R]. The per-tile rows
  were read from a garbled table, so single counts could be off by one.
- **Sources disagree:** Galaxy Trucker hazardous holds 9 or 6 (editions); Isle of Cats rare treasures 25 or 20.
- The other games share one board or fill a bounded one. We have private, unbounded stations and a 5-slot shelf.

## Sources

- W1 https://en.wikipedia.org/wiki/Carcassonne_(board_game) (O)
- R http://russcon.org/RussCon/carcassonne/tiles2.html (O)
- W2 https://en.wikipedia.org/wiki/Saboteur_(card_game) (O)
- Q https://rules.queen-games.com/alhambra_compact_en.pdf (O)
- L https://lehi-innovation.github.io/boardgame-rules/rules/alhambra/ (O, fan page)
- B https://www.lookout-spiele.de/upload/en_baerenpark.html_Rules_B%C3%A4renpark_EN.pdf (O)
- A https://en.boardgamearena.com/gamepanel?game=barenpark (S)
- CB https://cdn.1j1ju.com/medias/04/f5/f9-the-castles-of-burgundy-rulebook.pdf (O)
- G1 https://cdn.1j1ju.com/medias/d0/cd/ce-galaxy-trucker-rulebook.pdf (O)
- G2 https://boardgamegeek.com/wiki/page/thing:31481:moreinfo (S; page refused)
- P https://grokipedia.com/page/Patchwork_(board_game) (S; summary page, weak)
- SU https://en.wikipedia.org/wiki/Suburbia_(board_game) and https://www.ultraboardgames.com/suburbia/game-rules.php (S)
- BT https://boardgamegeek.com/boardgame/258036/between-two-castles-of-mad-king-ludwig (S)
- PU https://bghub.org/r/planetunknown.pdf (S)
- CG https://boardgamegeek.com/boardgame/204027/cottage-garden (S)
- IC https://boardgames.ca/isle-of-cats.html and https://www.gamenerdz.com/isle-of-cats (S; which listing gave which count is unclear)
