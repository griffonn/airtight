# Handoff: where the game stands (2027-01-01)

Airtight is a digital-only board game for 2 to 4 players: build a space station out of rooms. **The rules and the engine
are well advanced. There is no playable game yet:** nothing on screen, and no person has played it.

## Readiness

| Part | State |
|---|---|
| Rules | Written (`rules/v1.md`) |
| Rooms | 75, 15 of each of 5 types, with shapes, hatches, points and icons. Data only, no art |
| Rules engine | Works, in TypeScript. Not compiled to WASM |
| Computer players | Greedy and search (MCTS) bots, built for balance testing |
| Balance | Measured by bots only; measured under the new turn order (`fairness/turn-order.md`) |
| Playable app | **Not started** |
| Art, 3D, animation, sound | **Not started** |
| Online or local multiplayer | **Not started, not discussed** |

## The game in brief

- Each round every player secretly tags the 5 rooms on the shelf with prices 1 to 5 ("Stake"). Buying a room pays the
  highest rival tag to that rival and your own tag to the bank. Unsold rooms gather a bounty.
- Turns go fewest rooms first; of equals, whoever played later in the previous round.
- On a turn: buy and place a room, or scavenge 5 coins. Tubes connect rooms.
- A room with all hatches connected is sealed and pays a bonus by type: quarters (points for the distance to the hub),
  garden (tomatoes), tank (a free tube), engine (coins), reactor (an extra action).
- Points come from rooms, neighbour icons, contracts, demanded types, bonuses and coins.

## Turn order: built and measured

Each round, turns go in order of fewest rooms. Of equals, whoever played later in the previous round goes first. The
first round runs clockwise from a random start player. This replaced the start passing clockwise. It is in the rules,
engine, views, the balanced tagger and the reference model; typecheck and the 139 tests passed.

Why: under the old order the later seats lost with 4 players (`fairness/seats.md`). In a trial with bots, on the same
deals per rule (300 games each for 3 and 4 players, 360 for 2), win shares by seat were:

| Players | Old order | Fewest rooms first |
|---|---|---|
| 4 | 37 / 27 / 19 / 17 | 24 / 27 / 23 / 25 |
| 3 | 33 / 27 / 40 | 30 / 36 / 34 |
| 2 | 53 / 47 | 50 / 50 |

In that trial games got longer (4 players: 10.1 rounds from 9.4), players scavenged more (3.1 times each from 2.4) and
finished closer together. **Watch for stalling:** people might skip buying to go first, more than the bots do.

The built rule has since been measured with retuned greedy weights (`fairness/turn-order.md`). With 4 players it is
clearly fairer, and scores are closer. Open: stalling is untested (the greedy bot gives no value to going first);
with the search bot, 2-player rounds without a purchase rose from 0.03 to 0.34 per game (cause not tested); sealed rooms
(77 to 78%) are above the aim.

## Room and contract balance as last measured (old turn order, search bot)

- Sealed rooms: 74 to 77% (aim 65 to 75%). Types within 0.5 points of each other.
- The Hold Your Breath contract is completed in 53 to 64% of cases (aim: under 80%).
- Strongest rooms: Rusty Afterburner and Condemned Grain Silo (about +2 points). Weakest: Tomato Tunnel, Padded Panic
  Cube, Lit Stovepipe (about −1.5). Candidates for a change of 1 printed point.
- Details: `sealing-bonuses/chosen-measured.md`. Its largest batch (900, 300 and 240 games) is summarised only here.

## Open tasks

**Finish the rules**
- Look into stalling and the 2-player rounds without a purchase (above).
- Small point changes to the outlying rooms.
- Play with people: fun, clarity, game length, stalling, whether secret tagging every round drags.

**Make it a game** (none started; order is a suggestion)
- Decide how people play: one device passed around, online, against bots, or several of these.
- A plain playable version in the browser, with greedy bots as opponents first (a terminal app was discussed and is
  not recommended: hatches and links are hard to read in text, and the work would be redone). Not yet decided by the owner.
  `bench/shapes.ts` already draws rooms as SVG. It should show: shelf, tagging, placing rooms (rotate, flip, legal spots), tubes, scores.
  Show what the rules make hard to see: prices, who goes first, what is sealed, tomatoes per garden, exhaust cells.
- Bots as opponents: difficulty levels, and check the search bot's speed in a browser.
- Room design in 3D (agreed to come later) and station view; simple shapes are already fixed.
- Animations: rooms docking, coins paid, sealing bonuses, tomatoes growing, end scoring.
- Sound, tutorial, rules screen, save and resume.

**Tidy up**
- The view gives a player's tomato total only; a screen needs them per garden.
- Card pictures in `neighbours/cards-*.png` predate the last point changes.
- `src/deck/candidates/` is unused (ask before deleting).
- The bot table in `bots.md` may predate the latest deck and bonuses.

## Working notes

- Checks: `pnpm typecheck`, `pnpm test`.
- Use the search bot (MCTS) for balance decisions. Compare rules on the same deals, and do not draw causes from
  comparing long games with short ones: length depends on how a game went.
- The owner decides rule changes. Reply in English, plainly and briefly, and push back where something seems wrong.
- Delegate to a team of agents, using Sonnet or Haiku models only.
- The repository is public.

## Where to read more

`rules/v1.md` (rules), `rules/deck.md` (room design), `engine.md`, `bots.md`, `fairness/seats.md`, `neighbours/` (icons),
`sealing-bonuses/`, `research/00-synthesis.md`.
