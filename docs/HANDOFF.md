# Handoff: where the game stands (2027-01-02)

Airtight is a digital-only board game for 2 to 4 players: build a space station out of rooms. **The rules and the engine
are well advanced. A playable browser UI exists**, with the room pictures and the icons in it. No person has played it yet.

## Readiness

| Part | State |
|---|---|
| Rules | Written (`rules/v1.md`) |
| Rooms | 75, 15 of each of 5 types, with shapes, hatches, points and icons. Art: pictures in `design/rooms/`, shown on the shelf and board |
| Rules engine | Works, in TypeScript. Not compiled to WASM |
| Computer players | Greedy and search (MCTS) bots, built for balance testing |
| Balance | Measured by bots only; under the new tube rule (`fairness/tube-action.md`) |
| Playable app | First version in `src/web/`: no server of our own, everything runs in the browser. See below |
| Hosting | `airtight.maybenull.com` on GitHub Pages: CI deploys every push to `main` that passes the checks. Setup: see Working notes |
| Art, 3D, animation, sound | Rooms in Blender, all orientations (`design/rooms/`). 2D marks (type colours, icons, textures, bonus and penalty marks) in `design/marks/` (see its README). Both are in the UI. The rest **not started** |
| Multiplayer | Pass one device around, and bots (easy, normal, hard). Online with an invite link, browser to browser: works, not yet tried between real homes. See Online play |

## The game in brief

- Each round every player secretly tags the 5 rooms on the shelf with prices 1 to 5 ("Stake"). Buying a room pays the
  highest rival tag to that rival and your own tag to the bank. Unsold rooms gather a bounty.
- Turns go fewest rooms first; of equals, whoever played later in the previous round.
- On a turn: buy and place a room, buy and place a corridor (2 coins), or scavenge 5 coins. Free corridors take no action.
- A room with all hatches connected is sealed and pays a bonus by type: quarters (points for the distance to the hub),
  garden (tomatoes), tank (a free corridor), engine (coins), reactor (an extra action).
- Points come from rooms, neighbour icons, contracts, demanded types, bonuses and coins.

## The browser UI

Vanilla TypeScript and SVG, built with Vite, no framework. The engine runs in the page, bots in a web worker, and the
saved game is in `localStorage`. `pnpm dev` runs it; `pnpm build` writes static files to `dist/` (serve them: opening
`index.html` from disk does not work).

| Part of `src/web/` | Does |
|---|---|
| `core/` | the contract (`types.ts`), the game controller (`game.ts`), online play (`online.ts`, `session.ts`, `net.ts`, `trystero.ts`), bots, save, shared geometry and texts |
| `art/` | the room pictures: which one each piece gets (`choose.ts`), loading and putting a station together (`pictures.ts`) |
| `marks/` | the icons as HTML strings, with tooltips; the legend is on the rules screen |
| `board/` | the station: placing, previews, zoom, marks on what a rival placed on their last building turn |
| `play/` | shelf, price tags, turn actions, pass-the-device screen |
| `info/` | setup, lobby and connection notices (`online.ts`), players, contracts, log, rules screen, end scores |

The controller and the choice of pictures are covered by `test/web/`. The screens were checked only by scripted play and
screenshots, on a desktop and at phone size.

Layout (`style.css` places the parts):
- The shelf is one row under the station, with the corridors as three rows in its last place. On a phone the row scrolls
  sideways. Both are the owner's choice.
- Left: the turn, the held piece or the news, and the buttons. Right: players, contracts, demand, log.
- A shelf card is the room's picture (lying down if it is tall), name, airtight bonus and price. Type, points and
  neighbour marks are only in the picture and its tooltip.
- Yellow bars mark open hatches, because doors in front and side walls are hard to see. On the board the picture is
  otherwise covered only by what it cannot show: hatch states, the airtight tick, tomatoes, a rival's latest pieces.

The owner asked for a user-friendly UI: plain prompts that say what to do now, and no keyboard hints on touch screens.

## Online play

For friends, browser to browser, without a server of our own. The owner decided that cheating is not a concern: guests get
the seed, so they could work out the deck, and the host could see everything.

- `core/online.ts`: one game. The host runs it and the bots; guests send moves and get the whole action list back after
  every change, which also covers undo and reconnecting. Everyone tags at once; tags stay on the host until all people
  have chosen.
- `core/session.ts`: the people around it: lobby, seats, rematch, and giving guests their seat back (by a token kept in
  their browser, or by name once the game runs).
- `core/trystero.ts`: the connection (WebRTC, Trystero 0.27.1; public Nostr relays introduce the players). Loaded only for
  online games. The link is `#join=` + 24 letters: 8 name the meeting place, 16 are its password.
- **One connection per page load.** Entering a place again from the same page often found nobody on the public relays, so
  "Try again" and "Leave" reload the page. The stand-in relay used for testing did not show this.
- The host's save has the code and the seats. After a reload the host continues from the start screen, and guests whose
  pages are still open return by themselves.
- Both sides must have the same `RULES_VERSION`, a hash made in `vite.config.ts` of the engine, the rooms and the message
  code. Other deploys do not disturb a running game.

Checked by `test/web/online.test.ts` and `session.test.ts` (fake network), and by scripted browsers on one machine over the
real public relays: three players, reloads on both sides, leaving and coming back, a second game, a rematch.

Open:
- Try it on real networks, above all phone data to home Wi-Fi. Some pairs cannot connect without a TURN relay, which needs
  a small cloud function to hand out credentials. The player is told to try another network. Add one only if that is common.
- A guest who never comes back blocks the game: nobody can hand their seat to a bot.
- Nothing tells a player in another tab that it is their turn.

## Marks (art): in the UI, except the textures

In `design/marks/` (`README.md` there lists the files and colours; `sheet.png` shows them all): a colour, icon and
texture per room type, and icons for the sealing bonuses, neighbour points, blocked hatch, bounty, demand and contracts.

What the owner decided:
- A connecting piece is a **corridor**, not a pipe. The rules and the UI say so; the code, older documents and the rest of
  this one say "tube" for the same thing.
- Type icons are flat solid SVG silhouettes; new icons must match that weight (no thin line drawings).
- A hatch link is two rooms joined through an opening (not a chain); a shared wall is two separate rectangles.
- Neighbour marks show their actual points (+2, −1), not a bare plus or minus. Other marks have no text.
- Textures must look like a space station (no soil or outdoor foliage).

How they were made: type icons are hand-written SVG; textures and most other icons come from Nano Banana 3
(`gemini-nano-banana-3`, key in `GAI_API_KEY`, paid per image; the owner set a 5 NIS budget for this round, of which
about $0.92 was used). A Blender set and other attempts were dropped; they are in the branch history of the art pull
request.

Coins, tomatoes and corridors have no icon of their own: the UI uses the sealing-bonus drawings for them (not yet confirmed
by the owner). All contracts share one icon.

Readability was judged from renders and by model reviewers only.

## Rooms (art): made in Blender, on the shelf and board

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

Checked: every plan (`check.py`), and the joins in 24 stations from bot games (`compose.py`): all doors meet, and
the only gaps are slivers of about 2 px where a few round walls meet a neighbour (Porthole Rotunda most).
Not checked: `rooms.blend` has not been opened since it was saved.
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
- Play the browser version and fix what feels wrong. Run it with `pnpm dev`; `pnpm build` writes static files to `dist/`.
- Known gaps: the painted marks are small on large fitted stations (zoom in to read them); a held piece is drawn over the
  walls in front of it until it is placed; every turn needs End turn (kept so that Undo works); on a phone not all rooms
  are in sight while setting prices.
- Hard bot: in the browser it gets 1.5 s per move and 2 s for tags, less than in balance tests.
- Animations: rooms docking, coins paid, sealing bonuses, tomatoes growing, end scoring.
- Sound.
- Proposed to the owner, not decided: a guided first round for new players, and ending the turn by itself when nothing is
  left to do (with a moment to undo).

**Tidy up**
- The view gives a player's tomato total only; the UI works out the per-garden counts itself (`src/web/core/game.ts`).
- Card pictures in `neighbours/cards-*.png` predate the last point changes.
- `src/deck/candidates/` is unused (ask before deleting).
- The bot table in `bots.md` predates the tube rule, and may predate the latest deck and bonuses.
- The 4-player greedy weights were tuned before the tube rule; a short retune did worse and was not kept.

## Working notes

- Checks: `pnpm typecheck`, `pnpm test`, `pnpm build`. CI (`.github/workflows/ci.yml`) runs them on pull requests and pushes to `main`.
- Hosting setup (done 2027-01-02): in this repo's Settings > Pages, source "GitHub Actions" and custom domain `airtight.maybenull.com`; at Namecheap,
  a CNAME record `airtight` to `griffonn.github.io`. The main site (`griffonn/maybenull.com`) redirects `/airtight/` there.
- Use the search bot (MCTS) for balance decisions. Compare rules on the same deals, and do not draw causes from
  comparing long games with short ones: length depends on how a game went.
- The owner decides rule changes. Reply in English, plainly and briefly, and push back where something seems wrong.
- Delegate to a team of agents, using Sonnet or Haiku models only.
- The repository is public.

## Where to read more

`rules/v1.md` (rules), `rules/deck.md` (room design), `engine.md`, `bots.md`, `fairness/seats.md`, `neighbours/` (icons),
`sealing-bonuses/`, `research/00-synthesis.md`, `../design/marks/README.md` and `../design/rooms/README.md` (art).
