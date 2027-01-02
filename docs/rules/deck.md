# The room deck

75 rooms, 15 of each type, in `src/deck/station/`, one file per type. A game uses 5 + 7n of them (⚙), each at most once.
The cards as pictures: `docs/neighbours/cards-*.png` (drawn before the last change of printed points).

## Design rules

`bench/rooms.ts` checks these, and `test/deck.test.ts` runs the checks.

- **Outlines** are simple: filled rectangles, circles and triangles, and a few half-rings with a hatch on the inside.
  Outline and hatches together are symmetrical.
- **Sizes** go from 1×2 to 4×6. Every type has rooms of 2 cells and rooms of 20 or more.
- **Hatches:** 1 to 4. Bigger rooms tend to have more.
- **The same form** may come back with other hatches. Two rooms of one type are never the same; rooms of different types
  may be.
- **Engines** have an exhaust on a side without hatches, opposite a hatch. The cells right behind it stay empty for good.
- **Icons:** a room is plain or has one value with 1 to 3 types, all link or all touch. Penalties are always touch. Big
  rooms get small bonuses, as they have more room for neighbours. No two rooms of a type have the same icons.
- **Printed points** grow with size. Otherwise they are whatever makes the rooms about equally good: first guesses, then
  changed by 1 where games of the search bot showed a room too strong or too weak.

## Balance

Measured with `node bench/deck.ts src/deck/station/index.ts --bot search`. Aims: 65 to 75% of the rooms airtight, every
type within 1.5 points of the average room, and no contract that almost everyone completes. The last results are in
`docs/fairness/room-points.md`. Since a bought corridor takes the action, 60 to 61% are airtight; the owner accepts that.
