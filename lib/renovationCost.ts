/**
 * lib/renovationCost.ts
 *
 * Brings a renovation price expressed in 2024 dollars to today's cost
 * using the backend's construction-cost multiplier (BLS materials + labour
 * indexes via FRED, blended 55/45 — core/local_market.py), then works out
 * how much of that cost the resale bump recovers.
 *
 * The resale bump is the national recoup rate applied to the 2024 price:
 * a finished kitchen isn't worth more at resale just because it cost more
 * to build this year, so rising costs lower the recoup.
 */
import { NATIONAL_ROI_BY_PROJECT, type ProjectType } from "./premiumTypes";

export interface CostAdjustedRenovation {
  type: ProjectType;
  label: string;
  price2024: number;
  todayCost: number;
  extraCostSince2024: number;
  valueAdded: number;
  recoupPercent: number;
  nationalRecoupPercent: number;
}

export function calculateCostAdjustedRenovation(
  type: ProjectType,
  price2024: number,
  costMultiplierVs2024: number,
): CostAdjustedRenovation {
  const base = NATIONAL_ROI_BY_PROJECT[type];
  const todayCost = Math.round(price2024 * costMultiplierVs2024);
  const valueAdded = Math.round(price2024 * base.recoupRate);
  return {
    type,
    label: base.label,
    price2024,
    todayCost,
    extraCostSince2024: todayCost - price2024,
    valueAdded,
    recoupPercent: todayCost > 0 ? Math.round((valueAdded / todayCost) * 100) : 0,
    nationalRecoupPercent: Math.round(base.recoupRate * 100),
  };
}

export function describeCostDrift(costMultiplierVs2024: number): string {
  const pct = (costMultiplierVs2024 - 1) * 100;
  if (Math.abs(pct) < 0.05) return "the same as the 2024 average";
  return `${Math.abs(pct).toFixed(1)}% ${pct > 0 ? "more" : "less"} than the 2024 average`;
}
