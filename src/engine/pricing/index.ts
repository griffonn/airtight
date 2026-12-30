import type { Config } from '../types.ts';
import { iou } from './iou.ts';
import { onePrice } from './one-price.ts';
import type { PricingRule } from './rule.ts';
import { stake } from './stake.ts';

export type { PricingRule };

export function pricingRule(config: Config): PricingRule {
  switch (config.pricing) {
    case 'ONE_PRICE':
      return onePrice;
    case 'STAKE':
      return stake;
    case 'IOU':
      return iou(config.iouUpfront);
  }
}
