import type { PricingRule } from './rule.ts';

export const stake: PricingRule = {
  toBank: (own) => own,
  toOwner: (_own, top) => top,
  debt: () => 0,
};
