# Set: THE FLOOR PLAN
Sealing asks where a room sits in the station, not who is next door. Values below are estimates, not simulated.
S / M / L = about 2-4, 6-10, 12-24 squares.

## The set
| Type | Card sentence | Story | S / M / L (points) |
|---|---|---|---|
| Quarters | Sealed: 2 points for each room you walk through to reach the hub (max 6). | The farther from the hub, the fewer people borrow your socks. | by position, not size: 0 / 2-4 / 6 |
| Garden | Sealed: 1 point for each other sealed room that can breathe its air, at most 1 per 3 squares (round up). | Plants make air, and air only goes where the way is sealed. | 1 / 2-3 / 4-6 |
| Tank | Sealed: take 1 free tube per 4 squares (round up); a tube you never lay scores 1 point. | It holds pressure now, so strip the spare pipe. | 1 / 2-3 / 3-6 |
| Engine | Sealed: take 3 coins for each of its hatches. | It runs! Sell joyrides, one ticket gate per door. | 1 / 2 / 3-4 |
| Reactor | Sealed: take one extra action (stacks). | Fixed by the client. | 1.7 each |

Harder and bigger pays more: garden, tank, engine.
Kinds: final score for position (quarters), final score for the airtight network (garden), material now that is spend-or-keep (tank),
cash now (engine), tempo (reactor).

## Exact definitions
- Graph: pieces are nodes (hub, tubes, modules); two are joined if at least one pair of their hatches meets.
- Quarters (end of game, if airtight): over all paths from this module to the hub, take the minimum number of OTHER modules on the
  path (hub and tubes cost 0; those modules need not be airtight). Score min(6, 2 x that).
- Garden (end of game, if airtight): take the subgraph of hub, all tubes and airtight modules. n = airtight modules in the garden's
  connected component, not counting itself. Score min(n, ceil(cells / 3)).
- Tank (when it becomes airtight): free tubes += ceil(cells / 4). End of game: +1 per free tube still unplaced.
  (Tubes are unlimited and only a tank gives free ones, so nothing needs tracking.)
- Engine (when it becomes airtight): +3 coins x hatches.
- Reactor: +1 action per reactor that becomes airtight, no per-turn limit.

## What it makes players do
- Quarters: grow an arm. On the hub it is safe and worth 0; behind three rooms it is worth 6. A later loop or tube shortcut can
  lower it, so the tube that seals one room may cost you a walk.
- Garden: seal everything on the way. One leaky room in a corridor cuts off the air; sealing it late lights up a whole wing.
  The card size says how many lungs the garden can feed.
- Quarters and gardens pull apart: long arms for sleeping, a well-sealed (often looped) core for air, and loops shorten arms.
- Tank: lay the pipe to seal rooms and join the air, or keep it as points.
- Engine: seal it early, when the money still buys rooms.

## Two worst abuses
1. The snake: one long arm with every quarters at the far end. Capped at 6 each; a snake has few open hatches, so it is hard to
   extend and easy to block (-1 per blocked hatch), and touching icons and Group Hug want a compact station.
2. Several gardens in one fully sealed network, each counting every room. Each is capped by its own size, big gardens seal worst
   (h4 about 60%), and the whole thing is only as good as the sealing, which is what we want to reward.
(Also watched: a 24-square tank kept as 6 points. It is a top-of-band value for a dear room and gives the leader no engine.)

## Brainstorm: quarters
1. Distance from the hub in rooms (CHOSEN).
2. Pyjama walk: 1 per sealed room reachable without a suit (too close to the garden).
3. Two exits: 3 points if on a loop ("the insurer insists").
4. Dead end: 3 points if only one other piece is linked to it (nobody walks through your bedroom).
5. One per side: 2 points for each of the hub's four arms that has a sealed quarters.
6. Farthest bunk: points for straight-line squares from the hub (needs measuring).
7. Holes: 1 per enclosed empty square beside it ("storage under the bed").
8. Twin cabins: a mirror image across the hub (cute, not countable).
9. Hatches: 1 per hatch (safe, flat, no decision).

## Brainstorm: gardens
1. Fresh air to the sealed network, capped by size (CHOSEN).
2. Harvest: 1 per 3 squares, nothing else (clearest, but no building decision).
3. Irrigation: 1 per tube or hub it is joined to through tubes.
4. Air loop: 4 points if on a loop ("the air goes round").
5. Kudzu: 1 per enclosed empty square touching it ("vines fill every gap").
6. Quiet corner: 3 points if it is a dead end.
7. Long walk: 1 per room between it and the hub (moved to quarters).
8. Walking path: 1 per hatch of the garden that leads to a sealed piece.
9. Observation deck rebrand: 1 per empty square beside it (needs new names and icons; not worth it).
10. Early harvest: a coin each round after sealing (bookkeeping).

## Runners-up
- Quarters: two exits (on a loop: 3 points). Very quick to check, overlaps Going in Circles.
- Garden: harvest, 1 per 3 squares. The fallback if tracing the air proves fiddly.
- Tank: 2 coins for each tube and hub in its pipework ("the plumber gets paid by the metre").
- Engine: 1 coin per square of its length along the thrust line (long engines, bigger burn).
- Reactor: none, fixed.
