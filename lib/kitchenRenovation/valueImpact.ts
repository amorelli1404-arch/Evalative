/**
 * lib/kitchenRenovation/valueImpact.ts
 *
 * What a kitchen renovation may do to the property's value. Evalative has
 * no local evidence of how much buyers pay for a renovated kitchen, so the
 * only built-in figure is the NATIONAL average share of cost recovered at
 * resale: Zonda's 2024 Cost vs. Value report, midrange minor and major
 * kitchen remodels, read on 2026-12-18 at
 * https://www.jlconline.com/cost-vs-value/2024/national/ (minor: $27,492
 * cost, $26,406 resale value, 96.1%; major: $79,982, $39,587, 49.5%).
 * NOTE: evalative-backend core/roi_engine.py holds 0.58 for the major
 * remodel, which does not match that table and should be corrected there.
 * Spending is never assumed to turn into equal value, and the
 * user's own after-renovation value, when given, replaces the average.
 */

import type { KitchenConfig } from "./estimate";

export type RemodelClass = "minor" | "major";

export const NATIONAL_KITCHEN_RECOUP_RATE: Record<RemodelClass, number> = { minor: 0.961, major: 0.495 };
export const RECOUP_RATE_SOURCE = "Zonda 2024 Cost vs. Value report, US national average for a midrange project";

const NEW_CABINETS: readonly KitchenConfig["cabinets"][] = ["stock", "semi_custom", "custom"];

/** New cabinets or a changed layout is a major remodel; refreshing what is there is a minor one. */
export function classifyRemodel(config: KitchenConfig): RemodelClass {
  return NEW_CABINETS.includes(config.cabinets) || config.layoutChange ? "major" : "minor";
}

export interface ValueImpactInput {
  currentValue: number | null;
  renovationCost: number;
  remodelClass: RemodelClass;
  /** The user's own expected value after the work, if they have one. */
  userAfterValue?: number | null;
}

export interface ValueImpact {
  basis: "national_recoup_rate" | "user_after_value";
  recoupRatePercent: number | null;
  valueAdded: number;
  afterValue: number;
  /** (value added - cost) / cost. Negative when the work adds less than it costs. */
  roiPercent: number;
  netGain: number;
  costShareOfValuePercent: number;
}

function validAmount(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Returns null when there is no property value or no cost to work from: nothing is guessed. */
export function calculateValueImpact(input: ValueImpactInput): ValueImpact | null {
  if (!validAmount(input.currentValue) || !validAmount(input.renovationCost)) return null;
  const { currentValue, renovationCost } = input;

  const usesUserValue = validAmount(input.userAfterValue);
  const rate = NATIONAL_KITCHEN_RECOUP_RATE[input.remodelClass];
  const valueAdded = usesUserValue ? (input.userAfterValue as number) - currentValue : Math.round(renovationCost * rate);
  const netGain = valueAdded - renovationCost;

  return {
    basis: usesUserValue ? "user_after_value" : "national_recoup_rate",
    recoupRatePercent: usesUserValue ? null : Math.round(rate * 1000) / 10,
    valueAdded,
    afterValue: currentValue + valueAdded,
    roiPercent: Math.round((netGain / renovationCost) * 1000) / 10,
    netGain,
    costShareOfValuePercent: Math.round((renovationCost / currentValue) * 1000) / 10,
  };
}
