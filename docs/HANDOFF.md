# Handoff: where the game stands (2027-01-01)

Airtight is a digital-only board game for 2 to 4 players: build a space station out of rooms. **The rules and the engine
are well advanced. A first playable browser UI exists** (2027-01-01), with plain visuals.
2D art marks and pictures of all rooms from Blender are made, but not yet in the UI. No person has played it yet.

## Readiness

| Part | State |
|---|---|
| Rules | Written (`rules/v1.md`) |
| Rooms | 75, 15 of each of 5 types, with shapes, hatches, points and icons. Art: pictures in `design/rooms/`, not yet in the UI |
| Rules engine | Works, in TypeScript. Not compiled to WASM |
| Computer players | Greedy and search (MCTS) bots, built for balance testing |
| Balance | Measured by bots only; under the new tube rule (`fairness/tube-action.md`) |
| Playable app | First version in `src/web/`: no server, everything runs in the browser. See below |
| Hosting | `airtight.maybenull.com` on GitHub Pages: CI deploys every push to `main` that passes the checks. Needs the one-time setup under Working notes |
| Art, 3D, animation, sound | Rooms in Blender, all orientations (`design/rooms/`). 2D marks (type colours, icons, textures, bonus and penalty marks) in `design/marks/` (see its README), neither yet in the UI. The rest **not started** |
| Multiplayer | Pass one device around, and bots (easy, normal, hard). Online: **not started** |

## The game in brief

- Each round every player secretly tags the 5 rooms on the shelf with prices 1 to 5 ("Stake"). Buying a room pays the
  highest rival tag to that rival and your own tag to the bank. Unsold rooms gather a bounty.
- Turns go fewest rooms first; of equals, whoever played later in the previous round.
- On a turn: buy and place a room, buy and place a tube (2 coins), or scavenge 5 coins. Free tubes take no action.
- A room with all hatches connected is sealed and pays a bonus by type: quarters (points for the distance to the hub),
  garden (tomatoes), tank (a free tube), engine (coins), reactor (an extra action).
- Points come from rooms, neighbour icons, contracts, demanded types, bonuses and coins.

## The browser UI

Vanilla TypeScript and SVG, built with Vite, no framework. The engine runs in the page, bots in a web worker, and the
saved game is in `localStorage`. `pnpm dev` runs it; `pnpm build` writes static files to `dist/` (serve them: opening
`index.html` from disk does not work).

| Part of `src/web/` | Does |
|---|---|
| `core/` | the contract (`types.ts`), the game controller (`game.ts`), bots, save, shared geometry and texts |
| `board/` | the station: placing, previews, zoom, marks on what a rival placed on their last building turn |
| `play/` | shelf, price tags, turn actions, pass-the-device screen |
| `info/` | setup, players, contracts, log, rules screen, end scores |

The controller is covered by `test/web/`. The screens were checked only by scripted play and screenshots.

Working order from the owner: a playable interface with good UX first; **visuals later**.

## Marks (art): designed and chosen, not yet in the UI

In `design/marks/` (`README.md` there lists the files and colours; `sheet.png` shows them all): a colour, icon and
texture per room type, and icons for the sealing bonuses, neighbour points, blocked hatch, bounty, demand and contracts.

What the owner decided:
- In the story a tube is a **corridor or passage**, not a pipe. Rules, code and UI texts still say "tube".
- Type icons are flat solid SVG silhouettes; new icons must match that weight (no thin line drawings).
- A hatch link is two rooms joined through an opening (not a chain); a shared wall is two separate rectangles.
- Neighbour marks show their actual points (+2, −1), not a bare plus or minus. Other marks have no text.
- Textures must look like a space station (no soil or outdoor foliage).

How they were made: type icons are hand-written SVG; textures and most other icons come from Nano Banana 3
(`gemini-nano-banana-3`, key in `GAI_API_KEY`, paid per image; the owner set a 5 NIS budget for this round, of which
about $0.92 was used). A Blender set and other attempts were dropped; they are in the branch history of the art pull
request.

Readability was judged from renders and by model reviewers only.

## Rooms (art): made in Blender, not yet in the UI

`design/rooms/` has 379 pictures: all 75 rooms in every orientation, plus the hub and the corridors. The same picture is
for the shelf and the board. `sheets/` there shows all rooms by type, and three stations put together from them. Its
`README.md` has the full list of files, how the board must put the pictures together, and how to make them again.

What the owner decided:
- Seen straight on from well above (63 degrees), not turned by 45 degrees. No ground plate around a room; all walls stay.
- Walls plain and matt in the type's colour. Floors a realistic material per type, not the textures of `design/marks/`.
- Points (top left), type (top right) and the bonus or penalty (middle) are painted on the floor: plain and minimal, no
  outline, wear or hand-drawn look. Doors and furniture may cover their edges. The sealing bonus is not shown.
- Hatches are sci-fi sliding doors, flat at the bottom; no wheels.
- Round and triangular rooms are relaxed, with corners cut for hatches; octagons, not ellipses.
- It is a space station: connections fit exactly, no overlaps and no gaps.

Checked: every plan (`check.py`), and the joins in 24 stations from bot games (`compose.py`): no gaps, all doors meet.
Not checked: `rooms.blend` has not been opened since it was saved, and nobody has tried the pictures in the game.
The owner approved the look on samples and has the full sheets; no comments on those yet.

If the deck changes, the pictures of the changed rooms must be made again (about 25 minutes for all, on 4 cores).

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
clearly fairer, and scores are closer.

Stalling (`fairness/stalling.md`): with bots it does not pay. Always staying behind wins 12% of 2-player games. The
2-player rounds without a purchase (about 0.5 per game, search bot) are mostly rounds 1 and 2 and come from the tie-break:
skipping when level on rooms lets you go first next. It costs about nothing early, 2 to 7 points later. No rule change
recommended; whether people stall is still open.

## A bought tube takes the action: built and measured

It is the default (`tubeTakesAction`), in the rules and the UI. A saved game that no longer replays gets a message.
Bots buy far fewer tubes, and sealed rooms fall to 60 to 61% with the search bot, 56 to 57% with the greedy bot
(`fairness/tube-action.md`). **The
owner is happy with these numbers.**

## Room balance: eleven rooms changed by 1 printed point

Measured again under the current rules with the search bot (`fairness/room-points.md`); the earlier list of outliers was
out of date. Rooms are closer together: 5 are more than 1.5 points from the average, from 9. Types are within 0.5 points.
Candidates for another point: Salvaged Booster Block and Condemned Grain Silo (strong), Tomato Tunnel (weak).

## Open tasks

**Finish the rules**
- Play with people: fun, clarity, game length, stalling, whether secret tagging every round drags.

**Make it a game** (order is a suggestion)
- Put the marks into the browser UI: colours (`TYPE_COLOURS` in `src/web/core/text.ts`), textures and type icons on
  rooms, marks on rooms and cards in place of the letters, words and emoji. Say "shares a wall" and what each mark means
  in tooltips or a legend. Neighbour marks need 20 px or more. Check the garden green against the met-hatch green.
- Call tubes corridors in the UI and rules texts (ask the owner first: only the story is decided).
- Play the browser version and fix what feels wrong. Run it with `pnpm dev`; `pnpm build` writes static files to `dist/`.
- Known gaps: labels are tiny on large fitted stations (zoom in to read them); the phone layout is
  one long page; every turn needs End turn (kept so that Undo works).
- Hard bot: in the browser it gets 1.5 s per move and 2 s for tags, less than in balance tests.
- Show the room pictures on the shelf and board (`design/rooms/README.md`, "Using them on the board"). Walls rise over the
  cells behind them, so drawing whole pictures in order is not always right: compare depth per pixel, as `compose.py`
  does. Use the `-fit` picture where a neighbour needs the cells that a relaxed room bulges into.
- Animations: rooms docking, coins paid, sealing bonuses, tomatoes growing, end scoring.
- Sound and tutorial (a short rules screen and save/resume exist).

**Tidy up**
- The view gives a player's tomato total only; the UI works out the per-garden counts itself (`src/web/core/game.ts`).
- Card pictures in `neighbours/cards-*.png` predate the last point changes.
- The pictures in `design/rooms/` of the eleven rooms in `fairness/room-points.md` show their old printed points: make them
  again (`design/rooms/README.md`) before the UI uses them.
- `src/deck/candidates/` is unused (ask before deleting).
- The bot table in `bots.md` predates the tube rule, and may predate the latest deck and bonuses.
- The 4-player greedy weights were tuned before the tube rule; a short retune did worse and was not kept.

## Working notes

- Checks: `pnpm typecheck`, `pnpm test`, `pnpm build`. CI (`.github/workflows/ci.yml`) runs them on pull requests and pushes to `main`.
- One-time hosting setup: in this repo's Settings > Pages, source "GitHub Actions" and custom domain `airtight.maybenull.com`; at Namecheap,
  a CNAME record `airtight` to `griffonn.github.io`. The main site (`griffonn/maybenull.com`) redirects `/airtight/` there.
- Use the search bot (MCTS) for balance decisions. Compare rules on the same deals, and do not draw causes from
  comparing long games with short ones: length depends on how a game went.
- The owner decides rule changes. Reply in English, plainly and briefly, and push back where something seems wrong.
- Delegate to a team of agents, using Sonnet or Haiku models only.
- The repository is public.

## Where to read more

`rules/v1.md` (rules), `rules/deck.md` (room design), `engine.md`, `bots.md`, `fairness/seats.md`, `neighbours/` (icons),
`sealing-bonuses/`, `research/00-synthesis.md`, `../design/marks/README.md` and `../design/rooms/README.md` (art).
