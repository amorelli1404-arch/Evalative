/**
 * lib/kitchenRenovation/compareOptions.ts
 *
 * What the whole kitchen would cost with each option for one choice: every
 * cabinet, countertop, floor or finish quality in turn, the rest unchanged.
 * It runs the estimate once per option and adds no figure of its own.
 *
 * The estimate counts work without a measurement as nothing. An option that
 * depends on such work gets no total here, so it never looks cheap or free.
 */

import { EXTRA_KEYS, calculateKitchenEstimate, type EstimateAdjustments, type KitchenConfig, type KitchenEstimate, type KitchenMeasurements, type LineOverride } from "./estimate";
import { QUALITY_TIERS, type CostCategory, type PriceId } from "./pricing";

export type CompareField = "cabinets" | "worktop" | "flooring" | "quality";

const OPTION_VALUES = {
  cabinets: ["retain", "repaint", "reface", "stock", "semi_custom", "custom"],
  worktop: ["retain", "laminate", "wood", "quartz", "granite", "marble", "porcelain"],
  flooring: ["retain", "ceramic", "porcelain", "stone", "engineered_wood", "vinyl"],
  quality: QUALITY_TIERS,
} as const satisfies { [Field in CompareField]: readonly KitchenConfig[Field][] };

/** The one category each choice has its own line in. Finish quality moves every line. */
const LINE_CATEGORY: Partial<Record<CompareField, CostCategory>> = { cabinets: "cabinetry", worktop: "worktops", flooring: "flooring" };

export interface OptionCost {
  value: string;
  isCurrent: boolean;
  /** Totals for the whole kitchen; null when this option cannot be priced yet. */
  low: number | null;
  expected: number | null;
  high: number | null;
  /** Expected total less the current choice's. Null unless both leave out the same work. */
  differenceFromCurrent: number | null;
  /** Work that still needs a measurement, and so is not in the totals. */
  missing: string[];
  usesOwnPrice: boolean;
}

/** The configuration with one choice changed; the same object when the value is not an option for it. */
export function withOption(config: KitchenConfig, field: CompareField, value: string): KitchenConfig {
  return (OPTION_VALUES[field] as readonly string[]).includes(value) ? { ...config, [field]: value } : config;
}

const linesOf = (field: CompareField, estimate: KitchenEstimate) => {
  const category = LINE_CATEGORY[field];
  return category === undefined ? estimate.lines : estimate.lines.filter((line) => line.category === category);
};
const unmeasured = (estimate: KitchenEstimate): PriceId[] => estimate.lines.filter((line) => line.quantity === null).map((line) => line.id);

function isPriceable(field: CompareField, estimate: KitchenEstimate, current: KitchenEstimate): boolean {
  const left = unmeasured(estimate);
  if (left.length === 0) return true;
  if (estimate.expected.total === 0) return false;
  if (field === "quality") return true;
  // Strip-out work that only this option brings in is part of what it costs.
  const addsStripOut = left.includes("demolition") && !current.lines.some((line) => line.id === "demolition");
  return !addsStripOut && linesOf(field, estimate).every((line) => line.quantity !== null);
}

export function compareOptions(
  field: CompareField,
  config: KitchenConfig,
  measurements: KitchenMeasurements,
  adjustments: EstimateAdjustments,
  overrides: Partial<Record<PriceId, LineOverride>>,
): OptionCost[] {
  const estimateFor = (choice: KitchenConfig) => calculateKitchenEstimate(choice, measurements, adjustments, overrides);
  const current = estimateFor(config);
  const isCurrentPriced = isPriceable(field, current, current);

  return OPTION_VALUES[field].map((value) => {
    const estimate = estimateFor(withOption(config, field, value));
    const isPriced = isPriceable(field, estimate, current);
    const isComparable = isPriced && isCurrentPriced && unmeasured(estimate).join() === unmeasured(current).join();
    return {
      value,
      isCurrent: config[field] === value,
      low: isPriced ? estimate.low.total : null,
      expected: isPriced ? estimate.expected.total : null,
      high: isPriced ? estimate.high.total : null,
      differenceFromCurrent: isComparable ? estimate.expected.total - current.expected.total : null,
      missing: estimate.missing,
      usesOwnPrice: linesOf(field, estimate).some((line) => line.priceSource === "override"),
    };
  });
}

export function isSameConfig(a: KitchenConfig, b: KitchenConfig): boolean {
  return a.quality === b.quality && a.cabinets === b.cabinets && a.worktop === b.worktop && a.flooring === b.flooring
    && a.layoutChange === b.layoutChange && EXTRA_KEYS.every((key) => a.extras[key] === b.extras[key]);
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** The first letter no saved option's name starts with ("A · Partial renovation"). */
export function nextOptionLetter(saved: readonly { name: string }[]): string {
  const used = saved.map((option) => option.name.split(" ")[0]);
  return LETTERS.find((letter) => !used.includes(letter)) ?? LETTERS[LETTERS.length - 1];
}
