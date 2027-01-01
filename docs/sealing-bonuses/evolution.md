# Sealing bonuses: elegant evolution

## The five sentences
1. **Quarters** (good neighbours): At the end, a sealed quarters scores 2 points for each different type of room touching it.
2. **Garden** (windows): At the end, a sealed garden scores 1 point for every 2 empty squares beside it.
3. **Tank** (cashing in the contents): When you seal a tank, take 1 coin for each of its squares, at most 18.
4. **Engine** (thrust): When you seal an engine, take coins equal to its hatches times its dashed exhaust squares.
5. **Reactor** (power surge): When you seal a reactor, take an extra action, plus 3 coins for each hatch beyond two.

## Exact definitions
- Quarters, final scoring: A = cells sharing an edge with the room. T = set of types of the *modules* covering a cell of A (other quarters count; hub and tubes don't). Score 2 * |T|.
- Garden, final scoring: E = number of distinct unoccupied cells in A (holes and engine exhaust cells count). Score floor(E / 2).
- Tank, at the moment it becomes airtight: coins += min(cells, 18). The free tube is gone.
- Engine, at that moment: coins += hatches * w, where w = number of exhaust cells (= width of the side facing the exhaust, gaps between nozzles included).
- Reactor, at that moment: one extra action (at most one per turn, as today) and coins += 3 * max(0, hatches - 2). **The coins are paid even if this is the second reactor of the turn.**

## Values if sealed (points; coins / 3; action = 2)
Tank, engine and reactor are exact over the deck. Quarters and gardens come from a crude Python station sim (hub, 9 random rooms, up to 5 tubes, mildly airtightness-seeking placement, 30 sealed samples per room). Nobody in it plays for the bonus, so a player who does should get about 1 more.

| Type | Small (2-4) | Medium (6-10) | Large (12-24) | Range / spread |
|---|---|---|---|---|
| Quarters | 2.2 | 3.2 | 4.0 | p10-p90: S 0-4, M and L 2-6; max seen 8 |
| Garden | 2.0 | 3.4 | 4.1 | p90: S 3, M 5, L 6; max seen 9 |
| Tank | 1.1 | 2.7 | 5.5 | 0.7 to 6 |
| Engine | 1.1 | 3.8 | 4.1 | 0.3 (Aerosol) to 8 (Tapered Regret, 4 hatches x 6 wide) |
| Reactor | 2.4 | 3.0 | 3.6 | 2 / 3 / 4 by 2 / 3 / 4 hatches |
| All | ~1.8 | ~3.2 | ~4.3 | deck average about 3.1 |

Multiplied by the sealed share (100/78/74/63% by hatches), this is the gamble. A 1x2 is nearly safe and pays about 1-2. A large room pays 4-8 and can fail.

## Character
- Quarters: a small, mixed neighbourhood; plan the junction. The natural maximum is 10, so there is no written cap. A small quarters late in a crowded spot is a clever play, a large one reaches more types.
- Garden: build it on the rim or around a courtyard and keep it open. Large and ring-shaped rooms pay most, and every later room beside it costs something.
- Tank: the safe, size-driven jackpot. A big one funds the next two turns.
- Engine: wide and many-piped is the jackpot, and the width is what you pay for in dead space. Thin engines are cheap and safe.
- Reactor: tempo. Size does not matter, hatches do.

## Alternatives (one per type)
- Quarters: "1 point for each room touching it, plus 1 for each hatch beyond two." Rewards density instead of variety; rooms only average 1.1 / 1.8 / 2.3 in the sim, hence the hatch term.
- Garden: "1 point for every empty square beside it, at most 2 per hatch." Ties the reward to difficulty, but brings back a cap.
- Tank: "Take a free tube and 1 coin for every 2 squares." Keeps the sealing help; large is then only about 3-4.
- Engine: "coins equal to its hatches times its hatches" (0.3 / 1.3 / 3 / 5.3 points). Simpler to read, but ignores size and averages about 2.5.
- Reactor: "Take an extra action and 1 coin for every 2 squares." Makes big reactors exciting (up to 6), but overlaps the tank.

## Abuse
- Quarters: drop a cheap Coffin Bunk last into a spot touching four or five types for 8-10. It needs both hatches met and a spot that exists only if it was built for. Rivals can't undo it.
- Garden: stick long thin gardens (Tomato Tunnel) outwards as antennae for 3-4 each. Modest. Late placement is best, so buy timing matters. A large ring garden left open can reach about 10.
- Tank: buy old large tanks early (bounty plus up to 18 coins) and snowball into buying power. There is no loop (only 15 tanks, coins convert at 3:1), but early coins are worth more than 1/3 point.
- Engine: hoard wide engines. The exhaust squares grow with the payout, and they feed a sealed garden beside them (intended synergy, worth watching).
- Reactor: one action per turn still holds. A second 4-hatch reactor in one turn gives 6 coins only.

## Least certain
- The tank. Losing its free tube probably lowers sealing rates overall and removes a distinct tool. The coins may be too strong early, because 18 coins is more than three scavenges. It needs a tree-search run; if it snowballs, lower the maximum to 15.
- The quarters and garden numbers: they come from a toy sim, not from players who play for them.
- Tapered Regret at 8 points is above the 5-7 target (63% sealed, so about 5 expected).
