# Self-play with OpenSpiel's IS-MCTS: first fairness run (2026-12-31)

566 games. `v*` runs use a **changed ending**: the game ends early only after two rounds in a row without a purchase, not one.
`c*` runs use the rules as written. Made with `trials/openspiel-wasm/selfplay.ts` and `report.py`; c = 0.3 unless noted.
The number after the player count is playouts per decision. Another 32 two-player games with the rules as written: 16 ended early.

Read with care:
- Tags in the `v*` and `c*` runs are little better than random (`tag03`). With c = 0.1 and 8000 playouts per tag choice the
  search beats a random tagger by 5.75 ± 1.72 points (`tag01`). A run where everybody tags that well has not been done.
- ± is one standard error. Seat effects below about 7 points of win rate (2 players) or 10-11 points (3-4) would not show.
- The changed ending lives in a scratch copy only: `gameEnds` in `src/engine/round.ts` with a count of idle rounds.

## v2-1000
```
200 games, 2 players; fair share of wins 0.50
wins by position      ['0.49±0.03', '0.51±0.03']
score minus table avg ['-0.16±0.47', '0.16±0.47']
score 73.97±0.43  winner minus last 10.31±0.58  winner minus second 10.31±0.58
rounds 9.11±0.04  ended with cards left 0
parts per player {'printed': 48.9, 'neighbours': 3.4, 'blocked': -0.8, 'quarters': 4.5, 'gardens': 6.3, 'contracts': 5.2, 'demand': 5.1, 'coins': 1.4, 'total': 74.0}
modules 8.3  airtight 84%  tubes 7.0  final coins 4.9
turn order 1: nothing affordable 27%, affordable modules 2.1, purchases per turn 0.86
turn order 2: nothing affordable 12%, affordable modules 2.7, purchases per turn 0.96
  round 1: nothing affordable 0%, coins 9.1
  round 2: nothing affordable 22%, coins 4.9
  round 3: nothing affordable 35%, coins 3.8
  round 4: nothing affordable 24%, coins 4.3
  round 5: nothing affordable 22%, coins 4.3
  round 6: nothing affordable 21%, coins 4.5
price: rival tag 2.16±0.02  own tag 2.42±0.02  age 1.39±0.03  age 4+ 10%  bounty covers price 9%
own tag on bought module 1..5 ['33%', '24%', '19%', '14%', '9%']  top share of a tag search 0.07±0.00
```
## v2-4000
```
60 games, 2 players; fair share of wins 0.50
wins by position      ['0.53±0.06', '0.47±0.06']
score minus table avg ['0.30±0.67', '-0.30±0.67']
score 74.17±0.70  winner minus last 7.80±0.89  winner minus second 7.80±0.89
rounds 8.87±0.08  ended with cards left 0
parts per player {'printed': 48.1, 'neighbours': 3.6, 'blocked': -0.6, 'quarters': 4.5, 'gardens': 6.4, 'contracts': 5.5, 'demand': 5.1, 'coins': 1.5, 'total': 74.2}
modules 8.1  airtight 88%  tubes 6.7  final coins 5.4
turn order 1: nothing affordable 24%, affordable modules 2.3, purchases per turn 0.88
turn order 2: nothing affordable 12%, affordable modules 2.8, purchases per turn 0.95
  round 1: nothing affordable 0%, coins 9.0
  round 2: nothing affordable 19%, coins 5.1
  round 3: nothing affordable 32%, coins 4.2
  round 4: nothing affordable 28%, coins 4.4
  round 5: nothing affordable 18%, coins 4.9
  round 6: nothing affordable 18%, coins 5.1
price: rival tag 2.20±0.04  own tag 2.40±0.04  age 1.33±0.05  age 4+ 9%  bounty covers price 8%
own tag on bought module 1..5 ['34%', '24%', '19%', '13%', '10%']  top share of a tag search 0.10±0.00
```
## v3-1000
```
90 games, 3 players; fair share of wins 0.33
wins by position      ['0.27±0.05', '0.37±0.05', '0.37±0.05']
score minus table avg ['0.77±0.70', '-1.01±0.79', '0.24±0.86']
score 72.02±0.51  winner minus last 14.39±1.00  winner minus second 7.29±0.71
rounds 10.10±0.06  ended with cards left 0
parts per player {'printed': 48.1, 'neighbours': 3.7, 'blocked': -0.8, 'quarters': 4.5, 'gardens': 6.2, 'contracts': 4.5, 'demand': 4.0, 'coins': 1.8, 'total': 72.0}
modules 8.1  airtight 84%  tubes 8.0  final coins 6.3
turn order 1: nothing affordable 25%, affordable modules 2.4, purchases per turn 0.83
turn order 2: nothing affordable 27%, affordable modules 2.2, purchases per turn 0.78
turn order 3: nothing affordable 20%, affordable modules 2.2, purchases per turn 0.81
  round 1: nothing affordable 0%, coins 9.9
  round 2: nothing affordable 31%, coins 5.6
  round 3: nothing affordable 40%, coins 5.2
  round 4: nothing affordable 27%, coins 6.1
  round 5: nothing affordable 24%, coins 6.4
  round 6: nothing affordable 26%, coins 6.4
price: rival tag 3.51±0.03  own tag 2.20±0.03  age 0.90±0.02  age 4+ 4%  bounty covers price 2%
own tag on bought module 1..5 ['39%', '27%', '18%', '10%', '7%']  top share of a tag search 0.06±0.00
```
## v4-1000
```
60 games, 4 players; fair share of wins 0.25
wins by position      ['0.28±0.06', '0.21±0.05', '0.30±0.06', '0.21±0.05']
score minus table avg ['1.04±1.20', '-0.48±1.26', '0.44±1.08', '-1.00±1.01']
score 69.30±0.60  winner minus last 19.65±1.50  winner minus second 6.05±0.74
rounds 10.67±0.07  ended with cards left 0
parts per player {'printed': 47.0, 'neighbours': 3.1, 'blocked': -0.8, 'quarters': 4.7, 'gardens': 6.0, 'contracts': 4.0, 'demand': 3.1, 'coins': 2.2, 'total': 69.3}
modules 8.0  airtight 86%  tubes 8.6  final coins 7.3
turn order 1: nothing affordable 25%, affordable modules 2.4, purchases per turn 0.81
turn order 2: nothing affordable 29%, affordable modules 2.1, purchases per turn 0.74
turn order 3: nothing affordable 29%, affordable modules 1.9, purchases per turn 0.71
turn order 4: nothing affordable 26%, affordable modules 1.7, purchases per turn 0.75
  round 1: nothing affordable 2%, coins 10.1
  round 2: nothing affordable 35%, coins 6.5
  round 3: nothing affordable 33%, coins 6.4
  round 4: nothing affordable 34%, coins 6.5
  round 5: nothing affordable 29%, coins 7.0
  round 6: nothing affordable 29%, coins 7.1
price: rival tag 4.14±0.02  own tag 2.11±0.03  age 0.58±0.02  age 4+ 1%  bounty covers price 0%
own tag on bought module 1..5 ['41%', '27%', '16%', '10%', '5%']  top share of a tag search 0.06±0.00
```
## tag03
```
60 games, 2 players; fair share of wins 0.50
wins by position      ['0.51±0.06', '0.49±0.06']
score minus table avg ['0.49±0.86', '-0.49±0.86']
score 73.89±0.77  winner minus last 10.62±1.04  winner minus second 10.62±1.04
rounds 9.15±0.08  ended with cards left 0
parts per player {'printed': 48.6, 'neighbours': 3.9, 'blocked': -0.7, 'quarters': 4.3, 'gardens': 6.5, 'contracts': 5.0, 'demand': 4.9, 'coins': 1.4, 'total': 73.9}
modules 8.2  airtight 83%  tubes 7.0  final coins 5.1
turn order 1: nothing affordable 27%, affordable modules 2.2, purchases per turn 0.86
turn order 2: nothing affordable 12%, affordable modules 2.7, purchases per turn 0.94
  round 1: nothing affordable 0%, coins 9.1
  round 2: nothing affordable 25%, coins 4.8
  round 3: nothing affordable 30%, coins 4.4
  round 4: nothing affordable 28%, coins 4.3
  round 5: nothing affordable 18%, coins 4.5
  round 6: nothing affordable 21%, coins 4.1
price: rival tag 2.09±0.04  own tag 2.44±0.04  age 1.39±0.05  age 4+ 9%  bounty covers price 9%
own tag on bought module 1..5 ['31%', '27%', '19%', '14%', '10%']  top share of a tag search 0.11±0.00
random tagger minus others -2.75±1.69  its wins 0.46±0.06
```
## tag01
```
60 games, 2 players; fair share of wins 0.50
wins by position      ['0.53±0.06', '0.47±0.06']
score minus table avg ['1.61±0.91', '-1.61±0.91']
score 73.79±0.80  winner minus last 10.98±1.21  winner minus second 10.98±1.21
rounds 9.18±0.08  ended with cards left 0
parts per player {'printed': 48.5, 'neighbours': 3.8, 'blocked': -0.7, 'quarters': 4.7, 'gardens': 6.3, 'contracts': 4.6, 'demand': 5.1, 'coins': 1.5, 'total': 73.8}
modules 8.2  airtight 84%  tubes 7.1  final coins 5.3
turn order 1: nothing affordable 28%, affordable modules 2.1, purchases per turn 0.84
turn order 2: nothing affordable 9%, affordable modules 2.8, purchases per turn 0.95
  round 1: nothing affordable 0%, coins 9.2
  round 2: nothing affordable 23%, coins 4.9
  round 3: nothing affordable 32%, coins 4.0
  round 4: nothing affordable 22%, coins 4.3
  round 5: nothing affordable 22%, coins 4.6
  round 6: nothing affordable 20%, coins 4.9
price: rival tag 2.25±0.04  own tag 2.35±0.04  age 1.39±0.05  age 4+ 11%  bounty covers price 9%
own tag on bought module 1..5 ['35%', '26%', '17%', '12%', '9%']  top share of a tag search 0.32±0.01
random tagger minus others -5.75±1.72  its wins 0.39±0.06
```
## c3-1000
```
20 games, 3 players; fair share of wins 0.33
wins by position      ['0.30±0.10', '0.38±0.11', '0.33±0.10']
score minus table avg ['-0.17±0.93', '0.38±0.99', '-0.22±1.01']
score 62.07±3.11  winner minus last 8.90±1.03  winner minus second 3.65±0.80
rounds 8.75±0.71  ended with cards left 4
parts per player {'printed': 40.8, 'neighbours': 2.8, 'blocked': -0.5, 'quarters': 3.9, 'gardens': 5.3, 'contracts': 4.0, 'demand': 3.7, 'coins': 2.0, 'total': 62.1}
modules 6.9  airtight 85%  tubes 6.6  final coins 7.0
turn order 1: nothing affordable 26%, affordable modules 2.4, purchases per turn 0.78
turn order 2: nothing affordable 29%, affordable modules 2.3, purchases per turn 0.78
turn order 3: nothing affordable 19%, affordable modules 2.3, purchases per turn 0.81
  round 1: nothing affordable 0%, coins 9.7
  round 2: nothing affordable 35%, coins 5.8
  round 3: nothing affordable 33%, coins 5.5
  round 4: nothing affordable 33%, coins 5.5
  round 5: nothing affordable 24%, coins 6.0
  round 6: nothing affordable 31%, coins 5.9
price: rival tag 3.57±0.06  own tag 2.31±0.06  age 0.91±0.06  age 4+ 5%  bounty covers price 1%
own tag on bought module 1..5 ['36%', '26%', '19%', '12%', '8%']  top share of a tag search 0.07±0.00
```
## c4-1000
```
16 games, 4 players; fair share of wins 0.25
wins by position      ['0.31±0.12', '0.34±0.12', '0.28±0.11', '0.06±0.06']
score minus table avg ['1.67±1.64', '2.42±1.76', '0.98±1.53', '-5.08±2.59']
score 58.14±3.05  winner minus last 16.75±2.90  winner minus second 3.94±0.73
rounds 8.94±0.87  ended with cards left 3
parts per player {'printed': 39.3, 'neighbours': 2.5, 'blocked': -0.6, 'quarters': 3.7, 'gardens': 4.9, 'contracts': 3.3, 'demand': 2.8, 'coins': 2.2, 'total': 58.1}
modules 6.7  airtight 84%  tubes 7.2  final coins 7.5
turn order 1: nothing affordable 24%, affordable modules 2.4, purchases per turn 0.80
turn order 2: nothing affordable 24%, affordable modules 2.4, purchases per turn 0.78
turn order 3: nothing affordable 34%, affordable modules 1.7, purchases per turn 0.65
turn order 4: nothing affordable 31%, affordable modules 1.6, purchases per turn 0.75
  round 1: nothing affordable 0%, coins 10.3
  round 2: nothing affordable 45%, coins 5.7
  round 3: nothing affordable 35%, coins 6.8
  round 4: nothing affordable 25%, coins 7.2
  round 5: nothing affordable 31%, coins 7.1
  round 6: nothing affordable 33%, coins 6.6
price: rival tag 4.22±0.04  own tag 2.10±0.06  age 0.53±0.04  age 4+ 1%  bounty covers price 0%
own tag on bought module 1..5 ['42%', '25%', '19%', '8%', '6%']  top share of a tag search 0.06±0.00
```
