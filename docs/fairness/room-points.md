# Printed points under the new turn order and tube rule

Search bot, one game per deal: 1000 deals with 2 players, 350 with 3, 300 with 4. `before` is the old deck on deals from
81000000, `after` the changed one on other deals, from 82000000, so that the same luck does not pick and confirm a room:
`node bench/deck.ts src/deck/station/index.ts --bot search --players 2 --deals 1000 --seed 82000000`.

Worth is in points against the average room, before the price (`bench/worth.ts`), combined over the three player counts
by their errors: ±0.3 per room.

| Room | Printed points | Before | After |
|---|---|---|---|
| Condemned Grain Silo | 9 → 8 | +2.3 | +1.9 |
| The Mother Load | 8 → 7 | +2.1 | +1.3 |
| Rusty Afterburner | 5 → 4 | +2.1 | +1.3 |
| Dented Pressure Cooker | 8 → 7 | +1.7 | +0.1 |
| Leaky Rice Paddy | 9 → 8 | +1.7 | +0.7 |
| Bungee-Corded Boosters | 6 → 5 | +0.4 | −0.7 |
| Leaf Blower, Modified | 7 → 8 | −0.9 | +0.1 |
| Blown Fuse | 5 → 6 | −1.5 | −0.6 |
| Padded Panic Cube | 4 → 5 | −1.6 | −0.8 |
| Weedy Courtyard | 5 → 6 | −1.9 | −1.0 |
| Lit Stovepipe | 6 → 7 | −2.1 | −0.4 |

- Nine rooms were more than 1.5 from the average, the limit `bench/deck.ts` flags. They changed by 1.
- Leaf Blower and Bungee-Corded Boosters changed to keep the rule that bigger rooms of a type print more on average
  (`test/deck.test.ts`); Boosters was near the average and is now a little weak.
- The spread of all rooms fell from 0.93 to 0.84 points, the rooms beyond 1.5 from 9 to 5.
- Types stay within 0.5 of the average. Sealed rooms (60 to 61%), rounds and scores hardly changed.
- Left alone. Both runs pooled: Salvaged Booster Block +1.6, Condemned Grain Silo +1.6 (at its new points), Tomato Tunnel
  −1.6, Bulk-Discount Bunkhouse +1.5, Cracked Cupola −1.4.

All rooms: points now, worth before, worth after.
```
Salvaged Booster Block         engine     7  +0.9  +2.3
Condemned Grain Silo           tank       8  +2.3  +1.9
Mostly International Station   reactor    8  +1.0  +1.6
Bulk-Discount Bunkhouse        quarters   8  +1.4  +1.6
Gold Foil Drum                 reactor    8  +1.2  +1.3
Tapered Regret                 engine     6  +1.3  +1.3
The Mother Load                tank       7  +2.1  +1.3
Rusty Afterburner              engine     4  +2.1  +1.3
Bulk Slurry Drum               tank       8  +1.5  +1.2
Kudzu Containment Dome         garden     6  +0.9  +1.1
Bulging Bladder                tank       5  +0.7  +1.0
Leaky Radiator                 reactor    6  +0.5  +1.0
Coffin Bunk                    quarters   2  +0.1  +0.9
Four-Bed Closet                quarters   3  +0.9  +0.8
Leaky Rice Paddy               garden     8  +1.7  +0.7
Overdue Freight Pusher         engine     7  +0.4  +0.7
Two-Stroke Wonder              engine     6  +0.0  +0.7
Double-Wide Slosh              tank       8  +0.7  +0.7
Dented Funnel                  engine     4  +0.3  +0.7
Condemned Longhouse            quarters   7  +0.7  +0.5
Salami Casing                  tank       5  +1.1  +0.5
Oval Mushroom Orbit            garden     7  +0.4  +0.4
Pickle Barrel                  tank       4  +0.5  +0.4
Timeshare Duplex               quarters   3  +0.3  +0.4
Surplus Pressure Cooker        tank       7  +0.2  +0.4
Suspicious Corner Planter      garden     3  -0.3  +0.3
Salvaged Truss                 reactor    4  +0.6  +0.2
Porch Light Cabin              quarters   4  -0.1  +0.2
Recalled Sleep Drum            quarters   7  -0.1  +0.2
Dented Pressure Cooker         reactor    7  +1.7  +0.1
Leaf Blower, Modified          engine     8  -0.9  +0.1
Night Shift Tube               quarters   3  -0.6  +0.1
Extension Cord Junction        reactor    4  +0.6  +0.0
Surplus Nose Cone              engine     6  +0.8  -0.0
Overbooked Barracks            quarters   6  +0.1  -0.0
Overgrown Atrium               garden     6  -0.5  -0.1
Algae Horseshoe                garden     6  -0.3  -0.1
Slumping Compost Heap          garden     6  -1.0  -0.2
Expired Oxygen                 tank       3  -0.4  -0.2
Big Bad Backfire               engine     8  +0.1  -0.2
The Sloshing Wedge             tank       5  -0.0  -0.3
Bent Croquet Hoop              garden     5  -1.1  -0.3
Long Haul Clunker              engine     6  -0.6  -0.3
Lit Stovepipe                  engine     7  -2.1  -0.4
Bargain Bin Tokamak            reactor    7  -0.1  -0.4
Lucky Horseshoe Sump           tank       5  -0.8  -0.4
Muffler, No Warranty           engine     6  -0.1  -0.5
Split-Level Sublet             quarters   7  -0.0  -0.5
Chipped Doorstop               reactor    5  +0.2  -0.5
Aerosol Thruster               engine     4  -0.9  -0.5
Jump-Started Battery           reactor    3  -0.8  -0.5
Overwound Electromagnet        reactor    7  -1.3  -0.5
Mouldy Window Box              garden     3  -0.8  -0.5
Daisy-Chained Power Strip      reactor    5  -0.1  -0.5
Leftover Gravy Boat            tank       4  -0.4  -0.6
Bruised Grow Dome              garden     6  -0.2  -0.6
Blown Fuse                     reactor    6  -1.5  -0.6
Long Bean Trellis              garden     5  -0.3  -0.6
Dented Thermos                 tank       6  -0.4  -0.7
Bungee-Corded Boosters         engine     5  +0.4  -0.7
Dripping Herb Gutter           garden     3  -0.7  -0.7
Spent Fuel Rack                reactor    6  -0.7  -0.7
Horseshoe Magnet               reactor    6  -0.2  -0.7
Porthole Rotunda               quarters   6  -0.2  -0.7
Septic Cube                    tank       6  -0.3  -0.8
Padded Panic Cube              quarters   5  -1.6  -0.8
Discount Hydrazine             tank       5  -1.0  -0.8
Bottle Rocket                  engine     5  -0.0  -0.9
Secondhand Pyramid             reactor    6  -0.5  -1.0
Two Bad Neighbours             quarters   6  -0.1  -1.0
Weedy Courtyard                garden     6  -1.9  -1.0
Secondhand Capsule             quarters   6  -1.0  -1.2
Leaky Crew Can                 quarters   2  -0.7  -1.3
Cracked Cupola                 garden     4  -1.3  -1.4
Tomato Tunnel                  garden     4  -1.3  -1.9
```
