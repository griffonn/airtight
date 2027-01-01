/**
 * The baseline, as in trials/openspiel-wasm/play.ts: the action with the best score margin right now; tags at random.
 * Unlike every other bot it applies EndTurn too, but on the blanked state, so it learns nothing from the refill.
 */
import { Phase } from '../engine/index.ts';
import { contextOf, see, type Bot } from './bot.ts';

export function createOneStepBot(): Bot {
  return {
    name: 'onestep',
    choose(engine, state, random) {
      const context = contextOf(engine);
      const seen = see(context, state);
      if (engine.phase(seen) === Phase.Tags) return engine.sampleAction(seen, random);
      const seat = engine.seat(seen);
      const after = engine.allocState();
      const totals = new Int32Array(engine.config.players);
      let best = -Infinity;
      let choice = 0;
      let ties = 0;
      for (let i = 0, n = engine.legalActions(seen, context.legal); i < n; i++) {
        engine.copy(after, seen);
        engine.apply(after, context.legal[i]!);
        engine.totals(after, totals);
        let rival = -Infinity;
        for (let other = 0; other < totals.length; other++) if (other !== seat) rival = Math.max(rival, totals[other]!);
        const margin = totals[seat]! - rival;
        if (margin > best) [best, ties] = [margin, 0];
        if (margin === best && random(++ties) === 0) choice = context.legal[i]!;
      }
      return choice;
    },
  };
}
