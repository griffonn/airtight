# Handoff: where the game stands (2027-01-02)

Airtight is a digital-only board game for 2 to 4 players: build a space station out of rooms. **The rules and the engine
are well advanced. A playable browser UI exists**, with the room pictures and the icons in it. No person has played it yet.

## Readiness

| Part | State |
|---|---|
| Rules | Written (`rules/v1.md`) |
| Rooms | 75, 15 of each of 5 types, with shapes, hatches, points and icons. Art: 64 painted, the 11 triangles still rendered; all on the shelf and board |
| Rules engine | Works, in TypeScript. Not compiled to WASM |
| Computer players | Greedy and search (MCTS) bots, built for balance testing |
| Balance | Measured by bots only; under the new tube rule (`fairness/tube-action.md`) |
| Playable app | First version in `src/web/`: no server of our own, everything runs in the browser. See below |
| Hosting | `airtight.maybenull.com` on GitHub Pages: CI deploys every push to `main` that passes the checks. Setup: see Working notes |
| Art | Rooms painted from above, triangles still from Blender (`design/rooms/`). 2D marks (type colours, icons, textures, bonus and penalty marks) in `design/marks/` (see its README). Both are in the UI |
| Animation and effects | In the game (`src/web/fx/`), see Look and motion below. The owner has not commented yet |
| Sound, 3D | **Not started** |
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
| `board/` | the station: placing, previews, zoom, docking and sealing (`effects.ts`), the held piece and the news (`strip.ts`) |
| `play/` | shelf, price tags, turn actions, pass-the-device screen; `patch.ts` updates the DOM in place so that nothing replays |
| `fx/` | what changed between two snapshots (`events.ts`), shared timing (`motion.ts`), effects that cross the parts (`index.ts`), starfield |
| `info/` | setup, lobby and connection notices (`online.ts`), players, contracts, log, rules screen, end scores |

The controller and the choice of pictures are covered by `test/web/`. The screens were checked only by scripted play and
screenshots, on a desktop and at phone size.

Layout (`style.css` places the parts):
- The shelf is one row under the station, with the corridors as three rows in its last place. On a phone the row scrolls
  sideways. Both are the owner's choice.
- Left: the turn, the held piece or the news, and the buttons. Right: players, contracts, demand; the log opens from a button.
  On a desktop, a click on a player shows their station; phones have tabs above the board.
- A shelf card is the room's picture (lying down if it is tall), name, airtight bonus as an icon with a word or two, price and
  everyone's tags. Type, points and neighbour marks are only in the picture and its tooltip.
- Yellow bars mark open hatches and green ones connected hatches; they cover the cyan strips painted at the doors. On the board the picture is
  otherwise covered only by what it cannot show: hatch states, the airtight tick, tomatoes, a rival's latest pieces.

The owner asked for a user-friendly UI: plain prompts that say what to do now, no keyboard hints on touch screens, and **little
text**. So: one short line says what to do; numbers and icons carry the rest, with the full sentence in the tooltip; the rules
screen explains every mark.

### Look and motion

Dark glass panels over a slow starfield; yellow means "do this now". Colours and sizes are variables in `style.css`.

- Parts redraw on every change, so animations are not tied to drawing: a part compares two snapshots with `events()` and animates
  what it names. Undo gives no events.
- Rooms fly from the shelf and dock, hatches flash, airtight rooms get a sweep and a tick, coins fly between players, price tags
  flip open, new rooms are dealt, tomatoes and scores count up, a band announces each round, confetti at the end.
- Nothing blocks input. With "reduced motion" set on the device, effects are left out.
- Bots wait 1.1 s before each move (was 0.7) so that one can follow them (`main.ts`).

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

## Rooms (art): painted, in the game, except the triangles

The owner found the rendered Blender rooms empty and too plastic. Now Nano Banana 3 paints every room over a drawn plan. **Done
and in the game: the hub, 3 corridors and the 64 rooms that are not triangles.** `design/rooms/painted/README.md` says how to paint, check
and change rooms; `top-rooms.jpg` there shows them all, `top-station-9.jpg` and `-11.jpg` two stations.

What the owner decided:
- **Seen from straight above, all walls leaning outwards.** Nothing covers a neighbour, and turned rooms look right.
- A hand-painted look, full of things, unmistakably a space station of the future. Each room shows its name.
- One painting per room, turned as it is.
- Points and type are one badge, always upright in the top left. The bonus or penalty stays near the middle.
- Doors belong to the wall: no plates stuck on it, nothing in front of them.
- Triangles: straight lines, no soft organic shapes.
- It is a space station: connections fit exactly, no overlaps and no gaps.

Checked: every painting against its plan (`check.py`) and by eye, all 190 doors close up; typecheck, all 147 tests and the build; three late
bot games in a browser, two at desktop size and one at phone size, without errors. On these the owner has not commented yet:
- the bonus plate covers part of the main thing in some rooms; round rooms squared off for a close neighbour may cut a thing at a corner;
- a few doors look flat (Mouldy Window Box, Tomato Tunnel) or sit slightly beside their strip (Double-Wide Slosh);
- Mostly International Station shows real flags; small rooms are busy on a phone.

Cost so far: about $12.68. The owner agreed to a limit of $13.50; the triangles need about $0.70 of it.

### The 11 triangles: waiting for a decision

They still show the rendered pictures, from an angle and with high walls, which now look out of place. The owner rejected 45 degree triangles
with docking tubes, and soft shapes. **Proposed, not decided** (`design/rooms/painted/triangles/`, picture `triangles.png`): new cells with
exact 45 degree slants, doors only on straight walls, and a rule that two slanted rooms may share a cell, half each. The owner wants it
tested first. With the greedy bot it plays about as today.

**Running now: balance tests with the search bot**, also without the sharing rule. An agent runs them in a copy outside the repository, so
nothing of it is here yet. If that session is gone, start again from `triangles/rooms.ts.txt` and `triangles/patch.py`.

Then, in this order:
1. Show the owner the results; they decide shapes, points and the sharing rule.
2. Build it: engine, deck, rules text, test reference model, search bot, placing and preview on the board. Let the owner try it with plain plans.
3. Paint the 11 rooms (ask first, it costs money), run `painted/game.py`, and remove what only rendered pictures need (listed in `painted/README.md`).

### The rendered rooms

`design/rooms/README.md` describes the Blender pictures, which only the triangles still use. `rooms.blend` has not been opened since it was saved.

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
- Decide, build and paint the triangles (see Rooms above).
- Play the browser version and fix what feels wrong. Run it with `pnpm dev`; `pnpm build` writes static files to `dist/`.
- Known gaps: the marks are small on large fitted stations (zoom in to read them); a held piece is drawn over the
  walls of a triangle in front of it until it is placed; every turn needs End turn (kept so that Undo works); on a phone not all rooms
  are in sight while setting prices.
- Hard bot: in the browser it gets 1.5 s per move and 2 s for tags, less than in balance tests.
- Sound.
- Proposed to the owner, not decided: a guided first round for new players, and ending the turn by itself when nothing is
  left to do (with a moment to undo).

**Tidy up**
- `design/rooms/painted/` still holds the earlier slanted view and trials (its README lists them). They can go; ask first, the paintings cost money.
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
