# Design brief: new sealing bonuses for Airtight
Airtight is a 2-4 player board game: build a space station from polyomino rooms bought in an auction-like market. It is
related to Castles of Mad King Ludwig. Exact rules: docs/rules/v1.md. Rooms: src/deck/station/*.ts
(75 rooms, 15 per type, 2-24 cells, 1-4 hatches, printed points 3-9; pictures: docs/deck-station/).
A room is airtight (sealed) when every one of its hatches meets a hatch. The client asks for UPDATED SEALING BONUSES:
what a player gets for sealing a room of each type.

## Today
quarters: at the end 1 point per distinct touching piece, max 4. garden: at the end 1 point per empty neighbour cell, max 4.
tank: 1 free tube (a tube costs 2 coins). engine: 2 coins per hatch. reactor: one extra action, at most one per turn.
3 coins = 1 point at the end. Scavenging (the fallback action) gives 5 coins. A player ends with about 8.5 rooms and
75 points, of which 46 printed, 11 quarters and garden bonuses, 7 contracts, 5 demand, 4 likes, 2 coins.

## What is wrong with it (measured with a strong tree-search player)
- Big rooms are never a gamble. Printed points count whether sealed or not (client's decision, FINAL), and the bonus does
  not grow with the room or with the difficulty, so a big room with 4 hatches (sealed 65%) offers the same bonus as a tiny one.
- Quarters and gardens cap at 4 and nearly always reach it in a large room: about 3.5 points for the average sealed one, no decision left.
- A tank's bonus (one tube, worth about 0.7 points) is feeble next to the others: tanks are the weakest type or need higher printed points.
- Sealed shares by hatches: 1: 100%, 2: 78%, 3: 74%, 4: 63%. By type: quarters 77%, gardens 80%, tanks 67%, engines 70%, reactors 73%.

## Constraints
- Printed points are never touched. Scavenging, pricing (Stake), tags, contracts and tube prices stay as they are.
- One short sentence per type, understandable without an example, computed at a glance at a real table; no new
  components beyond coins, tubes, cards and points; no hidden bookkeeping during the game.
- Each type keeps its own character and asks for a different way of building. The theme helps to remember the rule.
- A sealing bonus should feel like an event worth planning for, larger for larger or harder rooms, but never so large that
  failing once loses the game: aim at 1-2 points for the easiest small room to 5-7 for a large, hard one; about 3-4 on
  average per type, all five types close to each other. Convert coins at 3 per point; an extra action is worth about 2
  points early (a scavenge is 5 coins); a free tube about 0.7.
- No runaway leader, no endless loop, no bonus that a rival can easily take away, nothing that makes turns much longer.
- 2, 3 and 4 players alike. Think about degenerate play: what would a player who only wants to abuse your bonus do?
