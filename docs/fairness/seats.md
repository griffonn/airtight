# Is every seat fair?

Search bot on the 75 rooms. Seats are counted from the first start player. Today the start moves one seat clockwise every
round. Not decided yet; the rules are unchanged.

With 2 and 3 players seats are about even. With 4 players they are not: the later seats win too little.

Tried in copies of the code, 240 to 360 games each, the same deals for all with the same number of players:

- the start moves the other way: moves the problem to another seat
- 3 and 5 coins more for the third and fourth seat: hardly helps
- every second round backwards: worse; also when the game always ends after a pair of rounds
- **in the last round the player with the fewest rooms goes first, of equals the one who played later the round before:**
  even for 3 and 4 players, slightly uneven for 2

Splitting games by their number of rounds misled us: the length depends on how the game went. A regression over 1,140 games
with 4 players points to the last round; the order in rounds 3 to 8 hardly matters, rounds 1, 2 and 9 are not clear.

    today, 4 players: all 300 win [0.32, 0.31, 0.2, 0.17] score [1.6, 1.3, -0.9, -2.0] ±0.4
    other way: all 240 win [0.32, 0.3, 0.15, 0.23] score [1.3, 1.3, -1.6, -1.0] ±0.4
    3 and 5 coins: all 240 win [0.36, 0.27, 0.21, 0.16] score [1.7, 0.2, -0.3, -1.6] ±0.4
    other way and 1, 2, 3 coins: all 240 win [0.27, 0.33, 0.21, 0.19] score [0.8, 0.7, -0.6, -0.9] ±0.4
    back and forth, 4 players: all 300 win [0.38, 0.27, 0.18, 0.17] score [1.8, 0.2, -0.4, -1.7] ±0.4
    back and forth, 3 players: all 240 win [0.22, 0.43, 0.36] score [-1.2, 0.8, 0.3] ±0.3
    back and forth, 2 players: all 360 win [0.44, 0.56] score [-1.1, 1.1] ±0.3
    pairs of rounds, 4 players: all 300 win [0.33, 0.29, 0.21, 0.17] score [1.6, 0.7, -0.1, -2.1] ±0.3
    pairs of rounds, 3 players: all 240 win [0.25, 0.4, 0.34] score [-1.4, 1.2, 0.1] ±0.4
    pairs of rounds, 2 players: all 360 win [0.38, 0.62] score [-1.6, 1.6] ±0.3
    fewest rooms first at the end, 4 players: all 300 win [0.27, 0.24, 0.25, 0.23] score [0.4, -0.1, 0.0, -0.3] ±0.3
    fewest rooms first at the end, 3 players: all 300 win [0.33, 0.36, 0.31] score [0.1, 0.2, -0.3] ±0.3
    fewest rooms first at the end, 2 players: all 360 win [0.45, 0.55] score [-0.8, 0.8] ±0.3

Today, win share by seat in the larger batch (900, 300 and 240 games):

    2 players: 0.493 ±0.016  0.507 ±0.016  
    3 players: 0.349 ±0.026  0.278 ±0.025  0.373 ±0.027  
    4 players: 0.299 ±0.029  0.358 ±0.030  0.193 ±0.024  0.150 ±0.023  

Points lost per place later in the order, by round (4 players):

    1 -1.03 ± 1.12
    2 0.53 ± 0.68
    3 0.16 ± 0.23
    4 0.34 ± 0.24
    5 -0.27 ± 0.23
    6 -0.23 ± 0.23
    7 0.11 ± 0.23
    8 0.39 ± 0.23
    9 2.95 ± 1.79
    10 1.33 ± 0.2

## Cause

Greedy bot only, 1,200 to 2,500 games per test; score is points above the table's average.

Going early in the last two rounds, above all the last, is worth a lot, and today's game length gives those turns to the
same seats: 81% of 4-player games end in round 9, so the first seat starts the last round. The last player there finds
0.85 rooms on average and scavenges 52% of the time.

- Start player of the last round drawn at random: 1st to 4th to act finish at +1.5, +0.8, −0.3, −2.0.
- Start drawn at random from round 8 on: seats even (−0.1, +0.1, −0.2, +0.1; today +1.6, +1.0, −1.7, −0.9).
- With 8, 9 or 10 cards per player the best seat moves with the ending (2nd, 4th, 1st).
- Gap between first and last to act in the last round: 2 players 0.6, 3 players 2.3, 4 players 3.5.
- Five rooms forced onto the shelf in the last round: gap 2.0; two or three: about 4. Few rooms make it worse, but the
  order matters even with a full shelf.
- The order in rounds 1, 4, 6 and 7 matters little.

Not tested: coins, contracts, demand, tags, bounty.
