/**
 * lib/kitchenRenovation/presets.ts
 *
 * Starting points for the configurator (the four named scopes), the default
 * adjustments, and the rule that turns the user's own condition checklist
 * into a suggested scope. The suggestion is a plain rule of thumb on what
 * the user reported -- nothing here inspects a photo.
 */

import { EXTRA_KEYS, type EstimateAdjustments, type ExtraKey, type KitchenConfig } from "./estimate";

export type ScopeKey = "cosmetic" | "partial" | "complete" | "premium";

function extras(...on: ExtraKey[]): Record<ExtraKey, boolean> {
  return Object.fromEntries(EXTRA_KEYS.map((key) => [key, on.includes(key)])) as Record<ExtraKey, boolean>;
}

export const SCOPE_PRESETS: Record<ScopeKey, { label: string; description: string; config: KitchenConfig }> = {
  cosmetic: {
    label: "Cosmetic refresh",
    description: "Repaint cabinets and walls, new backsplash, sink and faucet. Countertops and floor stay.",
    config: { quality: "standard", cabinets: "repaint", worktop: "retain", flooring: "retain", layoutChange: false, extras: extras("backsplash", "sinkAndTap", "wallPainting") },
  },
  partial: {
    label: "Partial renovation",
    description: "New cabinet fronts, quartz countertops, vinyl floor and lighting. Cabinet boxes and layout stay.",
    config: { quality: "mid_range", cabinets: "reface", worktop: "quartz", flooring: "vinyl", layoutChange: false, extras: extras("backsplash", "sinkAndTap", "wallPainting", "lighting") },
  },
  complete: {
    label: "Complete renovation",
    description: "New semi-custom cabinets, quartz countertops, tile floor, appliances and rewiring, same layout.",
    config: { quality: "mid_range", cabinets: "semi_custom", worktop: "quartz", flooring: "porcelain", layoutChange: false, extras: extras("backsplash", "sinkAndTap", "appliances", "lighting", "wallPainting", "electricalUpgrade") },
  },
  premium: {
    label: "Premium luxury",
    description: "Custom cabinets, marble, stone floor, island and a new layout with plumbing and electrical moved.",
    config: { quality: "luxury", cabinets: "custom", worktop: "marble", flooring: "stone", layoutChange: true, extras: extras(...EXTRA_KEYS) },
  },
};

export const SCOPE_KEYS = Object.keys(SCOPE_PRESETS) as ScopeKey[];

function sameConfig(a: KitchenConfig, b: KitchenConfig): boolean {
  return a.quality === b.quality && a.cabinets === b.cabinets && a.worktop === b.worktop && a.flooring === b.flooring
    && a.layoutChange === b.layoutChange && EXTRA_KEYS.every((key) => a.extras[key] === b.extras[key]);
}

/** The named scope a configuration equals, or "custom" once any choice differs. */
export function matchScope(config: KitchenConfig): ScopeKey | "custom" {
  return SCOPE_KEYS.find((key) => sameConfig(SCOPE_PRESETS[key].config, config)) ?? "custom";
}

/**
 * Contingency has no published source: 10% is Evalative's starting
 * assumption and the user can change it. Sales tax starts at 0 because it
 * depends on the state and locality, which the user must supply.
 */
export const DEFAULT_ADJUSTMENTS: EstimateAdjustments = { localLaborPercent: 0, salesTaxPercent: 0, contingencyPercent: 10 };

export type Condition = "good" | "worn" | "damaged" | "unknown";
export const ASSESSED_PARTS = ["cabinets", "worktops", "flooring", "walls", "plumbing", "electrical"] as const;
export type AssessedPart = (typeof ASSESSED_PARTS)[number];
export type KitchenAssessment = Record<AssessedPart, Condition>;

export const EMPTY_ASSESSMENT: KitchenAssessment = { cabinets: "unknown", worktops: "unknown", flooring: "unknown", walls: "unknown", plumbing: "unknown", electrical: "unknown" };

export interface ScopeSuggestion {
  scope: ScopeKey | null;
  reason: string;
}

const SURFACES: readonly AssessedPart[] = ["cabinets", "worktops", "flooring"];

/** A rule of thumb from the user's own checklist. Returns no scope until the main surfaces are rated. */
export function suggestScope(assessment: KitchenAssessment): ScopeSuggestion {
  if (SURFACES.some((part) => assessment[part] === "unknown")) {
    return { scope: null, reason: "Rate the cabinets, countertops and flooring to get a suggested scope." };
  }
  if (assessment.cabinets === "damaged") {
    return { scope: "complete", reason: "Damaged cabinet boxes cannot be repainted or refaced reliably, so a complete renovation is the usual route." };
  }
  const damaged = ASSESSED_PARTS.filter((part) => assessment[part] === "damaged");
  const worn = ASSESSED_PARTS.filter((part) => assessment[part] === "worn");
  if (damaged.length > 0 || worn.length >= 2) {
    const named = [...damaged, ...worn].map((part) => (part === "worktops" ? "countertops" : part)).join(", ");
    return { scope: "partial", reason: `The cabinet boxes are usable but these need work: ${named}. A partial renovation replaces surfaces and keeps the boxes.` };
  }
  return { scope: "cosmetic", reason: "The main surfaces are in good shape, so a cosmetic refresh is usually enough." };
}
