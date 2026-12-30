import type { PricingRule } from './rule.ts';

export function iou(upfront: number): PricingRule {
  return {
    toBank: () => upfront,
    toOwner: () => 0,
    // The bounty is a loan that the owner collects.
    debt: (top, bounty) => top + bounty,
  };
}
