/** The numbers of the estimate and of the tag model. Stored as data in weights.json; retune with bench/tune.ts. */
import stored from './weights.json' with { type: 'json' };

export interface Weights {
  /** How much the best rival's estimate counts against my own. */
  rival: number;
  /** Purchases per player per round, to guess how many rounds remain. */
  buyRate: number;
  /** With this many rounds left or more, the game counts as young. */
  horizon: number;
  /** Extra points per coin while young, on top of 1 / coinsPerPoint, for the first `coinCap` coins. */
  coinEarly: number;
  coinCap: number;
  /** Having any open hatch at all (without one nothing can be built), and each further one up to three. */
  openFirst: number;
  openMore: number;
  /** Expected future dead end per open hatch. */
  openRisk: number;
  /** Chance that one open hatch of a module still gets closed. */
  closeChance: number;
  /** Scales the bonus of a module that could still become airtight. */
  sealScale: number;
  freeTube: number;
  /** An extra action: unused this turn, or a reactor still to be sealed. */
  action: number;
  contract: number;
  /** How much one module of lead moves the chance of winning a demand. */
  demandStep: number;
  /** Tag model: rivals put high tags on what others want (deny) and low ones on what they want (own). */
  tagDeny: number;
  tagOwn: number;
  tagNoise: number;
}

export const WEIGHTS = stored as Record<'2' | '3' | '4', Weights>;

export const weightsFor = (players: number): Weights => WEIGHTS[String(players) as '2' | '3' | '4'];
