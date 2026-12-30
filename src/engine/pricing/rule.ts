/**
 * What a purchase costs in tags, given the buyer's own tag and the top rival tag. Tags are always paid in full. The
 * bounty for the module's age is the same under every rule, so buying applies it; only IOU lets it change the debt.
 * `toOwner` and `debt` go to the rival who put the top tag; the debt is paid when the module is sealed.
 */
export interface PricingRule {
  toBank(own: number, top: number): number;
  toOwner(own: number, top: number): number;
  debt(top: number, bounty: number): number;
}
