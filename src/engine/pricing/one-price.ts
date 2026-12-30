import type { PricingRule } from './rule.ts';

export const onePrice: PricingRule = {
  toBank: (own, top) => (top >= own ? 0 : own),
  toOwner: (own, top) => (top >= own ? top : 0),
  debt: () => 0,
};
