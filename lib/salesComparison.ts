/**
 * lib/salesComparison.ts
 *
 * Presentation helpers for the backend's appraiser-style sales comparison
 * grid (core/sales_comparison.py, returned by /valuation-report). The
 * adjusting and reconciling happen in the backend; this only turns its
 * numbers into shares and labels, and restates its rules for the
 * "how is this calculated" note.
 */

/** Mirrors the named constants in the backend's core/sales_comparison.py. */
export const SALES_COMPARISON_RULES = {
  glaSharePercentOfPricePerSqft: 40,
  glaToleranceSqft: 100,
  bedroomAdjustmentPercent: 1.5,
  fullBathAdjustmentPercent: 3,
  netAdjustmentLimitPercent: 15,
  grossAdjustmentLimitPercent: 25,
  overLimitWeightPercent: 50,
  maxCompsInGrid: 6,
  maxCompReconciliationPercent: 50,
} as const;

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Each comparable's share (%) of the weighted, asking-price indicated value. */
export function weightShares(comps: readonly { weight: number }[]): number[] {
  const total = comps.reduce((sum, c) => sum + c.weight, 0);
  return comps.map((c) => (total > 0 ? round1((c.weight / total) * 100) : 0));
}

export interface ReconciliationInput {
  comp_weight_in_reconciliation: number;
  avm_value: number | null;
  indicated_value: number | null;
}

/** How much of the reconciled value comes from the AVM vs the adjusted comparables. */
export function reconciliationShares(section: ReconciliationInput): { compsPercent: number; avmPercent: number } {
  if (section.indicated_value === null) return { compsPercent: 0, avmPercent: 100 };
  if (section.avm_value === null) return { compsPercent: 100, avmPercent: 0 };
  const compsPercent = round1(section.comp_weight_in_reconciliation * 100);
  return { compsPercent, avmPercent: round1(100 - compsPercent) };
}

const TIME_SOURCES: Record<string, string> = {
  fhfa_metro_quarterly: "the FHFA metro-area price index (quarterly)",
  fhfa_state_quarterly: "the FHFA state price index (quarterly), because no metro index covers this address",
};

export function timeAdjustmentLabel(source: string | null): string {
  if (source === null) return "No time adjustment: no price index covers this address, so listings are compared at their listed prices.";
  return `Listings are brought to today's market using ${TIME_SOURCES[source] ?? source.replace(/_/g, " ")}.`;
}
