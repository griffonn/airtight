# The room deck

60 modules, 12 of each type, in `src/deck/modules.ts`. A game uses 5 + 7n of them (⚙), each at most once. The same deck
serves ONE_PRICE, STAKE and IOU: nothing here depends on how modules are paid for. No simulation or human play has tested
these numbers yet.

## Design rules

**Shape tells the type.** No colour is needed. Check in this order:

| Look for | Type | The puzzle |
|---|---|---|
| a 2×2 block (4–6 cells) | Quarters | wants company: chunky, easy to surround, hard to tuck in |
| a mirrored shape with every hatch on one cell (the *valve*) | Tank | ends a branch |
| a mirrored shape with hatches on two or more cells | Engine | pays per hatch you close |
| a lopsided shape of 5–6 cells | Garden | sprawls and wants open space around it |
| a kink of 3–4 cells (small L, big L, S) | Reactor | small, fiddly, and worth sealing |

"Mirrored" means a horizontal or vertical mirror line exists. A diagonal one (the small L) does not count. A one-hatch
module trivially has one valve, so engines never have one hatch.

**Hatches** drive the game:

| Type | 1 | 2 | 3 | 4 | Mean |
|---|---|---|---|---|---|
| Quarters | 2 | 5 | 4 | 1 | 2.33 |
| Garden | 3 | 5 | 3 | 1 | 2.17 |
| Tank | 7 | 5 | 0 | 0 | 1.42 |
| Engine | 0 | 5 | 5 | 2 | 2.75 |
| Reactor | 2 | 5 | 4 | 1 | 2.33 |
| **All** | **14** | **25** | **16** | **5** | **2.20** |

A module with *h* hatches joined by one of them changes your open hatches by *h* − 2: **+0.2 on average**. A hub starts
with 4, so after eight such modules you would hold about 5 or 6, fewer if you join two at once (each extra join costs 2).

- 23% are one-hatch. Each is airtight at once and uses up an opening. Many more would leave stations with nowhere to
  build, especially after an unlucky early run.
- Two thirds have two or fewer. Without that, sealing means buying tubes all game and blocked hatches pile up.
- Three and four hatches (35%) are the growth pieces and the sealing gamble.
- Tanks hold half the one-hatch modules because ending a branch is their job. Engines have none because closing several
  hatches is theirs.

**Neighbours.** The ring is quarters – garden – tank – engine – reactor – quarters. Adjacent types are friends, the rest
foes. In each type 8 modules name a type: each friend is liked twice, each foe disliked twice, 4 have no name. So every
type is liked 8 times and disliked 8 times, and no module names its own type.

## Value formula

    printed = 7 − P(h)·B + A(h) + S + W − N + v

rounded to a whole number. The target is 7 points of expected value per module, before shape compensation.

| Term | Meaning | Values | Status |
|---|---|---|---|
| 7 | base | | guess |
| P(h) | chance of becoming airtight, by hatches 1–4 | 1, 0.8, 0.6, 0.4 | 1 is certain; the rest are **guesses** |
| B | bonus if airtight: Quarters | 3 (cap 4) | **guess** |
| | Garden | 3 (cap 4) | **guess** |
| | Tank (free tube) | 2/3 | 2 coins at 3 coins a point |
| | Engine | 2h/3 | exact for coins, ignoring what coins buy |
| | Reactor (extra action) | 4 | **weakest guess**: see below |
| A(h) | +1 for one hatch (spends an opening) or four (blocked-hatch risk) | | guess |
| S | size: (cells − 4) / 2 | −1 to +1 | guess |
| W | +1 if the shape fills under 60% of its bounding box | | guess |
| N | expected neighbour points: likes +1.5, dislikes −1 | | **guess** |
| v | deliberate variety, −1 to +1, summing to 0 per type | | design choice |

**Extra action.** An older estimate (report 06) put a whole turn at about 8.6 points. That is too high for an extra
action here: you still pay for what you buy, the shelf is finite, and only one extra action counts per turn. I use 4,
roughly a module's points less its price. If simulation says reactors win, raise this and lower their printed points.

**Neighbour points.** You place beside a friend on purpose (about 0.75 touching, +1.5) and keep away from a foe (about
0.5, −1). So a disliking module prints 2.5 more than a liking one, before rounding.

**Variety.** v is −1 on convenient pieces and +1 on awkward ones, so some cards are bargains. It is judgment, not
measurement. Rounding adds up to half a point more; every card is within 1.5 of the formula without v.

## Check by type

Means per module. *Net* is printed + P·B + N − A − S − W, and should be 7.

| Type | Cells | Printed | P·B | N | A+S+W | Net |
|---|---|---|---|---|---|---|
| Quarters | 5.50 | 5.75 | 2.20 | 0.17 | 1.00 | 7.12 |
| Garden | 5.42 | 6.33 | 2.30 | 0.17 | 1.63 | 7.17 |
| Tank | 3.83 | 6.83 | 0.61 | 0.17 | 0.67 | 6.94 |
| Engine | 4.42 | 6.25 | 1.12 | 0.17 | 0.63 | 6.91 |
| Reactor | 3.75 | 4.08 | 2.93 | 0.17 | 0.13 | 7.06 |

## What simulation should correct

1. P(h): measure the share of modules sealed, by hatch count and pricing rule.
2. Reactor B: regress final score on reactors bought.
3. Garden and Quarters B: record the actual bonus at game end.
4. N: count touching named neighbours.
5. Whether any card is bought far more or less often than others at the same price. Fix that card's v.

`test/deck.test.ts` holds these coefficients too; change both together.

## All modules

Shape rows are separated by `/`. A hatch `21E` is on the east side of the cell in column 2, row 1, counting from 0 at the
top left. *Formula* is the value before v and rounding.

### Quarters

| Name | Shape | Hatches | Printed | Names | Formula |
|---|---|---|---|---|---|
| The Broom Closet Suite | `## / ##` | 00W | 4 | +Garden | 3.5 |
| Solitary, With Window | `### / ###` | 11S | 6 |  | 6.0 |
| Bunk Bed Surplus | `## / ##` | 00N 11S | 4 | +Reactor | 3.1 |
| Capsule Motel Leftovers | `## / ## / #.` | 00W 10E | 5 | −Tank | 6.1 |
| Mom's Orbital Basement | `### / ###` | 01W 21E | 5 | +Garden | 4.1 |
| Repossessed Penthouse | `##.. / ####` | 00N 31E | 6 | −Engine | 6.6 |
| Timeshare, Week 53 | `##. / .## / .##` | 00W 22S | 6 |  | 5.6 |
| The Snoring Ward | `##. / ### / .#.` | 00N 21E 12S | 5 | +Reactor | 4.7 |
| Frat Pod | `#### / .##.` | 00W 30E 11S | 6 | −Tank | 7.2 |
| Gently Used Nursery | `## / ## / #.` | 00N 11E 02S | 7 | −Engine | 6.7 |
| Lightly Haunted Dorm | `### / .## / .#.` | 00W 20E 12W | 7 |  | 6.2 |
| Grand Central Couch | `### / ##. / #..` | 00N 20E 02S 11S | 8 |  | 7.8 |

### Garden

| Name | Shape | Hatches | Printed | Names | Formula |
|---|---|---|---|---|---|
| Forgotten Salad Bar | `#... / ####` | 00N | 4 | +Quarters | 4.0 |
| Mushroom Situation | `#.. / ##. / .##` | 22E | 7 | −Engine | 7.5 |
| The Compost Annex | `##. / .#. / .##` | 00W | 7 |  | 6.5 |
| Tomato Gutter | `##.. / .###` | 00W 31E | 5 | +Tank | 3.6 |
| Astro-Turf Remnant | `#.. / #.. / ###` | 00N 22E | 5 |  | 6.1 |
| Zucchini Overflow | `.#.. / ####` | 10N 01W | 6 | −Reactor | 6.1 |
| Weeds (Organic) | `#.#. / ####` | 00N 31E | 6 | −Engine | 6.6 |
| Retired Cactus Farm | `#... / #### / ...#` | 00W 32S | 6 | +Quarters | 5.1 |
| Kudzu Containment | `.## / ##. / .#.` | 10N 01W 12S | 8 | −Reactor | 7.7 |
| Hydroponic Spaghetti | `##.. / .#.. / .###` | 00W 11W 32E | 7 | +Tank | 5.7 |
| Allotment Dispute | `#.# / ### / #..` | 00N 20N 02S | 6 |  | 6.2 |
| Jungle, Some Assembly | `#... / ##.. / .###` | 00N 01W 11N 32E | 9 |  | 8.8 |

### Tank

| Name | Shape | Hatches | Printed | Names | Formula |
|---|---|---|---|---|---|
| Mystery Soup Drum | `##` | 00W | 6 |  | 6.3 |
| Recycled Coffee | `###` | 00W | 7 | −Quarters | 7.8 |
| Expired Oxygen | `####` | 00W | 7 | +Garden | 5.8 |
| The Sloshing Hammer | `### / .#.` | 11S | 6 | +Engine | 5.8 |
| Septic Lollipop | `### / .#. / .#.` | 12S | 9 | −Reactor | 9.8 |
| Lucky Horseshoe Sump | `#.# / ###` | 11S | 8 |  | 7.8 |
| Inflatable Cross | `.#. / ### / .#.` | 12S | 8 |  | 8.8 |
| Dented Thermos | `##` | 00W 00N | 5 | +Engine | 4.0 |
| Pickle Barrel | `###` | 10N 10S | 7 | −Reactor | 7.0 |
| Discount Hydrazine | `####` | 00W 00S | 6 | −Quarters | 7.5 |
| Leftover Gravy Boat | `#.# / ###` | 00N 00W | 6 | +Garden | 5.5 |
| Ex-Fire Extinguisher | `### / .#.` | 11W 11E | 7 |  | 6.5 |

### Engine

| Name | Shape | Hatches | Printed | Names | Formula |
|---|---|---|---|---|---|
| Two-Stroke Wonder | `##` | 00W 10E | 4 | +Tank | 3.4 |
| Lawnmower of the Void | `### / .#.` | 00W 20E | 6 | −Garden | 6.9 |
| Rusty Afterburner | `####` | 00W 30N | 5 | +Reactor | 4.4 |
| Wobbly Thruster | `#.# / ###` | 00N 20N | 7 | −Quarters | 7.4 |
| Leaf Blower, Modified | `### / .#. / .#.` | 00W 12S | 7 |  | 7.4 |
| Sputtering Trio | `###` | 00W 10N 20E | 5 | +Tank | 3.8 |
| Backfiring Triplets | `### / .#.` | 00N 20N 11S | 6 | −Garden | 6.8 |
| Surplus Booster Fork | `#.# / ### / .#.` | 00N 20N 12S | 7 |  | 6.8 |
| The Coughing Trident | `### / .#. / .#.` | 00W 20E 12S | 6 | +Reactor | 5.8 |
| Grandpa's V8 Cluster | `#..# / ####` | 00N 30N 11S | 7 | −Quarters | 7.8 |
| Jury-Rigged Pinwheel | `.#. / ### / .#.` | 10N 01W 21E 12S | 8 |  | 8.4 |
| Octopus Exhaust | `####` | 00W 10N 20S 30E | 7 |  | 6.9 |

### Reactor

| Name | Shape | Hatches | Printed | Names | Formula |
|---|---|---|---|---|---|
| Microwave With Ambition | `#. / ##` | 00N | 4 | −Tank | 4.5 |
| Glowing Doorstop | `.## / ##.` | 01W | 4 |  | 4.0 |
| Hamster-Wheel Core | `#. / ##` | 00N 11E | 3 | +Engine | 1.8 |
| Fusion-ish | `#.. / ###` | 00W 21E | 3 | +Quarters | 2.3 |
| Do Not Lick | `.## / ##.` | 20E 01S | 4 | −Garden | 4.8 |
| Yard-Sale Isotope | `#.. / ###` | 00N 11S | 4 |  | 3.8 |
| Slightly Critical | `.## / ##.` | 10N 11S | 5 | −Tank | 4.8 |
| Warranty Void Core | `#. / ##` | 00W 01S 11E | 4 | −Garden | 5.1 |
| Tepid Fusion | `#.. / ###` | 00N 01W 21E | 4 | +Engine | 3.1 |
| Uranium Piñata | `.## / ##.` | 20N 01W 11S | 4 | +Quarters | 3.1 |
| Ticking Teakettle | `#.. / ###` | 00W 11N 21S | 5 |  | 4.6 |
| Meltdown-ish | `.## / ##.` | 10N 20E 01W 11S | 5 |  | 6.4 |
