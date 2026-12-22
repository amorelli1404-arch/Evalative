/**
 * lib/reportKitchen.ts
 *
 * The kitchen plan as an addendum to the property report: ready-made text,
 * so a saved report never works it out again. Every figure comes from the
 * kitchen estimate and timeline; nothing is calculated here.
 */

import { calculateKitchenEstimate, type KitchenEstimate } from "./kitchenRenovation/estimate";
import { hasPlanChoices, type KitchenPlan } from "./kitchenRenovation/planStorage";
import { PRICE_REGION, QUALITY_LABELS, RETRIEVED_ON } from "./kitchenRenovation/pricing";
import { SCOPE_PRESETS, matchScope } from "./kitchenRenovation/presets";
import { buildTimeline, type RenovationTimeline } from "./kitchenRenovation/timeline";
import { formatMetricValue } from "./scenarioCompare";
import { formatAsOf } from "./sourceMeta";

export interface ReportKitchen {
  /** "Partial renovation, mid-range finish". */
  scope: string;
  /** The selected work, one line each. */
  items: string[];
  low: string;
  expected: string;
  high: string;
  /** "3 to 6 weeks", waiting for countertops included. */
  weeks: string;
  notes: string[];
  /** Where the prices come from, for the addendum's label. */
  priceTag: string;
}

const NATIONAL_PRICES = "National provisional prices";
const OWN_PRICES = "Preparer's own prices";
const MIXED_PRICES = "National provisional and own prices";

function priceTag(estimate: KitchenEstimate): string {
  const priced = estimate.lines.filter((line) => line.quantity !== null);
  const own = priced.filter((line) => line.priceSource === "override").length;
  if (own === 0) return NATIONAL_PRICES;
  return own === priced.length ? OWN_PRICES : MIXED_PRICES;
}

function priceNote(tag: string): string {
  if (tag === OWN_PRICES) return "Every price was entered by the preparer.";
  const subject = tag === MIXED_PRICES ? "Prices the preparer did not enter are" : "Prices are";
  return `${subject} national and provisional: ${PRICE_REGION}, from consumer cost guides read on ${formatAsOf(RETRIEVED_ON)}. They are not contractor quotes.`;
}

const NOT_PRICED = " (not priced, measurement missing)";
const money = (value: number): string => formatMetricValue("currency", value);

function weeksText({ minWeeks, maxWeeks }: RenovationTimeline): string {
  if (minWeeks !== maxWeeks) return `${minWeeks} to ${maxWeeks} weeks`;
  return minWeeks === 1 ? "1 week" : `${minWeeks} weeks`;
}

function kitchenNotes(plan: KitchenPlan, estimate: KitchenEstimate): string[] {
  const { localLaborPercent, salesTaxPercent, contingencyPercent } = plan.adjustments;
  const labor = localLaborPercent === 0 ? "Labor is at the national level." : `Labor is adjusted by ${localLaborPercent}% from the national level.`;
  const hasOwnPrice = estimate.lines.some((line) => line.priceSource === "override");
  const hasOwnQuantity = estimate.lines.some((line) => line.quantitySource === "override");
  return [
    priceNote(priceTag(estimate)),
    `Totals include ${salesTaxPercent}% sales tax on materials and ${contingencyPercent}% contingency. ${labor} A general contractor's fee is not included.`,
    ...(hasOwnPrice && priceTag(estimate) !== OWN_PRICES ? ["At least one line uses the preparer's own price instead of a published one."] : []),
    ...(hasOwnQuantity ? ["At least one line uses a quantity the preparer entered."] : []),
    ...(estimate.missing.length > 0 ? [`Some selected work is not in the totals, so the real cost is higher. ${estimate.missing.join(" ")}`] : []),
    ...estimate.notes,
    "The time is a planning assumption. It includes waiting for countertops to be made, but not ordering time for cabinets.",
  ];
}

/** Null when the user has made no plan, or nothing in it could be priced: a total of $0 would be false. */
export function buildReportKitchen(plan: KitchenPlan | null): ReportKitchen | null {
  if (plan === null || !hasPlanChoices(plan)) return null;
  const estimate = calculateKitchenEstimate(plan.config, plan.measurements, plan.adjustments, plan.overrides);
  if (!estimate.lines.some((line) => line.quantity !== null)) return null;
  const scope = matchScope(plan.config);
  return {
    scope: `${scope === "custom" ? "Custom scope" : SCOPE_PRESETS[scope].label}, ${QUALITY_LABELS[plan.config.quality].toLowerCase()} finish`,
    items: estimate.lines.map((line) => `${line.label}${line.quantity === null ? NOT_PRICED : ""}`),
    low: money(estimate.low.total),
    expected: money(estimate.expected.total),
    high: money(estimate.high.total),
    weeks: weeksText(buildTimeline(plan.config)),
    notes: kitchenNotes(plan, estimate),
    priceTag: priceTag(estimate),
  };
}
