# Links: dilemmas and stories at the table

## Rules of the web
Icons on a card; only that card scores them; **each icon scores once** (not per neighbour). 1-3 icons per card, average about 2.
- **PIPED**: a hatch of mine meets theirs, directly or through **one** tube piece. Not through rooms or the Hub. +2 (weak links +1).
- **TOUCH**: we share a wall. Green +1, red -1 or -2.
- **SAME WAY** (engines only): another engine of mine fires the same direction. +2. A "tug of war" card: opposite direction -2.
- **APART** (rare, +1): I own that type and none touches me. Nearly free (see tests), so flavour only.

## The loop (every link obvious; ice is gone)
**Reactor -grow lamps-> Garden -air-> Quarters -recycled pee-> Tank -coolant-> Reactor.**
Each end may score it: the card shows "I want this pipe". The station really does drink its own urine (ISS recycles it).
Side branch, the Engine (the selfish end): Tank -fuel->, Reactor -spark->, Quarters -mechanic-> Engine.
Short loop for small stations: Tank -water-> Garden -compost water-> Tank.

## Pool (scorer wants partner). P = piped, T = touch
| Scorer | Icon | Story |
|---|---|---|
| Q | P G +2 | Somebody in here is finally breathing. |
| Q | P T +2 | Hot shower. Do not ask where the water was. |
| Q | P R +1 | Electric blanket. |
| Q | T G +1 | Wakes up smelling basil. |
| Q | T T +1 | Water wall: the best radiation shield money didn't buy. |
| Q | T Q +1 / +2 | Bunkmates; one shared kettle. |
| Q | T Q -1 | Snoring through the bulkhead. |
| Q | T R -2 | Night-light you didn't ask for. |
| Q | T E -2 | Sleeping next to a leaf blower. |
| Q | APART Q +1 | Do not disturb. |
| G | P T +2 | Watering. |
| G | P R +2 | Grow lamps. |
| G | P Q +2 | Somebody has to feed the compost. |
| G | T R +1 / +2 | Mutant tomatoes. Huge ones. (personality cards) |
| G | T R -2 | Mutant tomatoes. Hostile ones. |
| G | T E -2 | Flambeed lettuce. |
| G | P G +1 | Cross-pollination. |
| G | T G -1 | The weeds have found each other. |
| G | APART G +1 | Blight quarantine. |
| T | P Q +2 | The recycling loop closes. |
| T | P G +1 | Drip irrigation runoff. |
| T | P E +2 | Fuel line. |
| T | T R +1 | Warm water. Faintly glowing water. |
| T | T R -2 | Fuel beside fission. |
| T | T Q -1 | Sloshes all night. |
| T | T E -2 | Fuel depot at the nozzle. |
| T | T T +1 | Tank farm. |
| T | P T +1 | Pressure balancing. |
| E | P T +2 | It goes further with fuel. |
| E | P R +2 | Starts first time. |
| E | P Q +1 | A mechanic who can reach it in slippers. |
| E | T E +2 | Strapped together, more thrust. |
| E | SAME WAY E +2 | All pulling one way for once. |
| E | opposite E -2 | Station now spins. |
| E | APART Q +1 | No noise complaints. |
| E | T T -1 | Smoking area beside the fuel. |
| R | P Q +2 | Somebody to press the button. |
| R | P T +2 | Coolant. |
| R | P G +1 | Plants mop up the waste heat. |
| R | P E +1 | Customer for all that power. |
| R | T T +1 | Water jacket. |
| R | P R +1 | Backup grid. |
| R | T R -2 | Chain reaction. |

24 of the 25 ordered pairs are covered; Engine-to-Garden is left empty and Garden-to-Engine is only a penalty.

## Card personalities (a type keeps its habits, a card has a temper)
Habits: Quarters want air and water and hate R/E walls. Gardens want light and water. Tanks are walls and suppliers (all hatches on one side, so the back is a free shield). Engines want supply and make noise. Reactors want crew and coolant.
Samples: Coffin Bunk: P G, APART Q. Porthole Rotunda: P G, T Q, -T R. Four-Bed Closet: T Q +2, P R. Leaky Crew Can: P T, T G, -T E. Tomato Tunnel: P T, P R, -T E. Slumping Compost Heap: P Q, -T Q, T R. Dented Thermos: P G, T R, T Q. Discount Hydrazine: P E, -T R, APART Q. Septic Cube: P Q, P G, -T Q. Bottle Rocket: P T, SAME WAY, APART Q. Dented Funnel: P R, T E. Daisy-Chained Power Strip (4 hatches): P G, P E, P Q, all +1. Chipped Doorstop: P T, T T, -T R.

## The three triangles
1. **Bunks:** Quarters want the Garden, the Garden wants the Reactor (lamps), the Reactor wants the Quarters (crew), Quarters hate the Reactor's wall. Answer: a tube as extension cord, or a tank as lead wall.
2. **Fuel:** Engine wants the Tank, the Tank wants the Quarters (recycling), Quarters hate the Engine.
3. **Shield:** the Reactor wants a water jacket, the fuel Tank hates the Reactor, the Engine wants both.

## Dilemmas
1. **Bunk by the reactor.** The one legal spot for the Coffin Bunk completes Crew (+2) and lines it up with the core. It has two hatches: air or crew? Through an elbow it gets the job without the glow, but that is 2 coins and the turn's tube.
2. **Which side does the tank face?** Dented Thermos' two hatches are on one side. Hatches toward the Garden, or blank back toward the Reactor as the bunks' shield?
3. **The last crossing.** One tube can give the Tomato Tunnel water and lamps and the Rocket fuel at once. Where you put it also opens two hatches you may never fill (-1 each).
4. **Mutants.** Your Compost Heap loves the reactor wall, your bunks already touch the Compost Heap's side.
5. **Twin or point away.** Turn the second engine to match the first, and its exhaust lane kills the spot you saved for the Garden.

## Two stations (real shapes, checked for legality by script; `#`/`*` hub, `+` tube, `~` exhaust lane)
Neighbour points include blocked hatches (-1 each). Not scored: printed points, sealing, contracts.

### Station A, "The Commuter" (careful; a beam-search builder, so near the ceiling)
A Coffin Bunk, B Tomato Tunnel, C Jump-Started Battery, D Discount Hydrazine, E Bottle Rocket, F Dented Thermos, G Leaky Crew Can, H Corner Planter. Two tubes.
```
....~....
....E....
....E....
...DE....
...D.....
...D.G...
...D+G...
....BG...
....B....
....B....
**..B...H
**AA+CCHH
....FF...
....FF...
```
- Bunk: air from Tomatoes +2, Do Not Disturb +2. Tomatoes: water +2, lamps +2 (reactor at the far end of a tube, so no walls). Battery: crew +2.
- Hydrazine: fuel line +2, away from bunks +1. Rocket: fuel +2, no complaints +1 (its twin-engine icon is dead: one engine).
- Thermos: water to Tomatoes +2, warm jacket on Battery +1. Crew Can: water +2, basil +1. Planter: quarantine +2, lamps +1.
- Blocked -1. **Total 24.** The story: a long skinny station with the rocket on a stalk and nobody within earshot of anything.

### Station B, "The Bunkhouse Incident" (careless: random legal spot each buy, no tubes; near the floor)
A Porthole Rotunda, B Compost Heap, C Power Strip, D Septic Cube, E Dented Funnel, F Four-Bed Closet, G Chipped Doorstop, H Bottle Rocket.
```
.~HHH....
...CC....
...CC....
...GB....
..GGBB...
...GBBBFF
....BB.FF
....B.AA.
...**AAAA
.EE**AAAA
EEEE..AA.
~~~~..DDD
......DDD
......DDD
```
- Rotunda: bunkmates +1. Compost: fed by the Closet +2 and stinks it out -1, warm by the Strip +1. Power Strip: garden +1, engine +1.
- Septic: recycles the Rotunda +2, sloshes against it -1. Closet: bunkmates +2. Doorstop (a reactor) against the other reactor -2. Rocket: quiet +1.
- Dead: Funnel 0/2, Doorstop coolant and jacket. Blocked -2. **Total 5.** The story: two reactors spooning, and the bunkroom door opens onto the compost.

## Attacking the web
- **Dodged penalties.** In optimised builds only 1 penalty fired across four stations. Open space is free. Fixes: -2 not -1; put red icons on cards that also want that partner's type nearby (Doorstop wants a Tank wall while its neighbour Hydrazine refuses it); bigger rooms carry the red icons. In real play you cannot see future buys, so they bite more than in the test.
- **Automatic points.** Every APART icon hit in every careful build. Cut to a handful of cards, +1.
- **Forgotten.** SAME WAY: keep it engine-only with an arrow on the card art. Score room by room, clockwise from the hub, finger on each icon.
- **Fiddly.** Pipes through long tube networks: cured by the one-tube rule. Never count corners.
- **Best layout:** a crossing with four rooms on its arms, nobody touching. Limits: one tube only (four rooms at most), 1-cell arms force big rooms into each other, green TOUCH icons (about a third of all icons) reward huddling, unused arms cost -1, and card mixes differ so no shape suits every station.
- **Too rich.** Careful 20-24, careless 5, target 5-12 for real players. Probably lands around 10-14. Average 1.8 icons per card, or drop PIPED to +1 on 3-icon cards, then simulate.
- **Tubes matter little:** adding them raised the builder only 20-21 to 23-24. Direct doors usually suffice. If tubes should be stars, more cards need a piped partner they hate touching.

## Cut
Ice (weak). Power to Quarters as a main link. "Facing space" windows (gardens already score empty cells). Distance in cells (counting is fiddly). Flows through rooms or the Hub (everything connects, automatic). Per-neighbour scoring (runaway). Whole-station "anywhere" icons (no placement choice; leave that space to the sealing bonuses).
