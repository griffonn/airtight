/** Puts the parts together behind the Engine interface: which part handles a call depends on the phase. */
import { actionKind } from './actions.ts';
import { reshuffleUnseenDeck } from './deal.ts';
import { createRules, PHASE, SEAT, START_SEAT, type Rules } from './layout.ts';
import { stake } from './pricing.ts';
import { endTurn, setUpGame } from './round.ts';
import { PARTS, scoreStation } from './scoring.ts';
import { applyTags, isLegalTags, legalTags, sampleTags } from './tags.ts';
import { applyTurnAction, isLegalTurn, legalTurn, place, sampleTurn, startTurn } from './turn.ts';
import { ActionKind, Phase, type Action, type CreateEngine } from './types.ts';
import { validate } from './validate.ts';
import { gameView, scoreBreakdowns } from './view.ts';

export function applyAction(rules: Rules, s: Int32Array, action: Action, put?: typeof place): void {
  if (s[PHASE] === Phase.Tags) {
    if (applyTags(rules, s, action)) {
      s[PHASE] = Phase.Turn;
      startTurn(s, s[START_SEAT]!);
    }
  } else if (actionKind(action) === ActionKind.EndTurn) endTurn(rules, s);
  else applyTurnAction(rules, s, action, put);
}

export const createEngine: CreateEngine = (config, pricing = stake) => {
  validate(config, pricing);
  const rules = createRules(config, pricing);
  const parts = new Int32Array(PARTS);

  return {
    config,
    // Every position and orientation of 5 modules and 3 tubes, plus scavenge and end.
    maxActions: 8 * 8 * 32 * 32 + 2,
    allocState: () => new Int32Array(rules.stateSize),
    newGame: (s, deal) => setUpGame(rules, s, deal),
    phase: (s) => s[PHASE] as Phase,
    seat: (s) => s[SEAT]!,

    legalActions(s, out) {
      if (s[PHASE] === Phase.Tags) return legalTags(out);
      return s[PHASE] === Phase.Turn ? legalTurn(rules, s, out) : 0;
    },
    sampleAction(s, random) {
      if (s[PHASE] === Phase.Tags) return sampleTags(random);
      if (s[PHASE] !== Phase.Turn) throw new Error('The game is over');
      return sampleTurn(rules, s, random);
    },
    isLegal(s, action) {
      if (s[PHASE] === Phase.Tags) return isLegalTags(action);
      return s[PHASE] === Phase.Turn && isLegalTurn(rules, s, action);
    },
    apply: (s, action) => applyAction(rules, s, action),

    copy: (target, source) => target.set(source),
    totals(s, out) {
      for (let seat = 0; seat < rules.players; seat++) {
        scoreStation(rules, s, seat, parts);
        let total = 0;
        for (let i = 0; i < PARTS; i++) total += parts[i]!;
        out[seat] = total;
      }
    },
    scores: (s) => scoreBreakdowns(rules, s),
    view: (s) => gameView(rules, s, null),
    observe: (s, seat) => gameView(rules, s, seat),
    reshuffleUnseen: (s, random) => reshuffleUnseenDeck(rules, s, random),
  };
};
