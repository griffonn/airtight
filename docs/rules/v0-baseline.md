# Airtight v0: baseline rules

Transcribed from the "Airtight: the rules" artifact (version of 2026-12-30). This is the starting point we intend to
change, not the target. "Classic" mode is out of scope unless stated.

## Overview
2–4 players each build a space station from tiles (modules). Most points wins; ties are shared wins.
9 rounds with 2 or 3 players, 8 with 4 players.

## Setup
- Each player: a hub (2×2, one hatch per side) and 8 coins.
- 3 of 6 contracts are drawn, public. 2 of the 5 module types are drawn as "in demand".
- Random start player. The start passes one seat clockwise each round.
- Public: stations, coins, points, contracts, demand, shelf. Hidden: tags until revealed, and future modules.

## Round
1. **Shelf.** +1 bank coin on every leftover module, then refill to 5 modules (always 5, at any player count).
2. **Tags.** Everyone secretly assigns tags {1,2,3,4,5}, one per module (a permutation). Reveal together.
3. **Turns** in order. One action: buy a module and place it at once, OR scavenge (+5 coins from bank).
4. Tags come off; start passes left.

**Price** = sum of the OTHER players' tags on the module − bank coins on it. Each other player is paid their own tag in
full immediately, and can spend it the same round. If bank coins exceed tags, the buyer keeps the difference. No credit.
Price range/mean before bank coins: 2p 1–5/3, 3p 2–10/6, 4p 3–15/9.

**Tubes.** At most one bought per turn: 2 coins, paid to the player on your left. Free tubes (from tanks): unlimited,
saveable, used before paid ones. Before or after the action. Supply unlimited.
Shapes: crossing (1 cell, 4 hatches); long tube (3 in a row, hatch at each end and one in the middle); elbow (3 cells, L, hatch at each end).

## Placement
Rotate and flip freely; no overlap; unbounded grid; pieces never move. At least one hatch of the new piece must meet a
hatch of the station. A hatch facing a wall is *blocked* (−1 at the end, on modules, tubes and hub). A hatch facing
empty space is *open* (no cost). You may only buy a module you can place.

## Airtight
A module whose every hatch meets another hatch is airtight and pays once, immediately:
| Type | Bonus | Printed points |
|---|---|---|
| Quarters | 1 pt per piece touching it (tubes and hub count), max 4 | 3–7 |
| Garden | 1 pt per empty cell beside it, max 4 | 3–6 |
| Tank | a free tube | 5–8 |
| Engine | 2 coins per hatch | 4–8 |
| Reactor | one extra action this turn (not saveable) | 0–3 |

Modules: 2–6 cells, at most 4×3, 1–4 hatches, all different. Each block of five in the deck holds one of every type.

## Neighbours
A module may name ONE type and gain or lose 2 or 3 points per touching module of that type (shared wall, no hatch
needed), counted at the end. Types form a ring: quarters–garden–tank–engine–reactor–quarters. Adjacent = friends
(gain), others = foes (lose).

## Goals
Contracts: first to complete scores 5, everyone later scores 2. Permanent once scored.
- One of Each: modules of all five types.
- Birds of a Feather: three modules of one type in a touching group.
- Hold Your Breath: six airtight modules.
- Wingspan: a station 11 cells long across or down (all pieces).
- Going in Circles: two loops through connected hatches.
- Group Hug: one module touching four other modules.

Demand: at the end, most modules of each demanded type scores 4 (ties all score 4; need at least one).

## Scoring
Printed + neighbours − blocked hatches + airtight points + contracts + demand. Leftover coins are worth nothing.
The rulebook's sample final station (9 modules, 5 tubes) scores 83: 61 pieces, 16 airtight, 2 contract, 4 demand.

## Rulings (from the rulebook)
- Two modules in one turn: only via a reactor's extra action; full price each time.
- A tube that closes a reactor grants the action even if the normal action is already used. Several reactors in one
  turn give one action each. The extra action may be a buy or a scavenge, and may be skipped.
- An engine's coins can be spent at once.
- Two hatches joining the same two pieces both count as connected but do NOT make a loop for Going in Circles.
- Scored contracts are never lost. An empty shelf means you scavenge.
- Tags are discarded each round; bank coins stay and grow by one per round.
- One piece can make several modules airtight; all of them pay.
- Hub cells (x,y),(x+1,y),(x,y+1),(x+1,y+1) have hatches: top-left faces west, top-right north, bottom-right east,
  bottom-left south.

## Known evidence from earlier AI playtests (2-player only; LLM testers, so weak evidence)
- Those tests used an OLDER tag rule: secret +4 and +2 surcharges on top of a bank price. The 1–5 permutation is untested.
- Versus Countdown (a Dutch-clock rule), tags won 7–3: more real choices and engagement, but harder, slower, less intuitive.
- Main flaw of tags: lockouts (a player can afford nothing), 21 of 180 turns; 37 of 180 turns spent scavenging.
- A favourite move existed: the +4 on what the rival wants and can only just afford.
- Hot Market (price drifts with purchases, no pricing step): easiest and loneliest. "It felt like solitaire".
