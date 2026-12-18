"use client";

/**
 * components/dashboard/useValuationEvidence.ts
 *
 * One place that decides which valuation the workspace is looking at, so
 * the Overview, the Valuation section and the investment assessment never
 * disagree:
 *   - a connected, synced property with a real AVM -> the AVM value, its
 *     confidence and its low/high range (RentCast);
 *   - otherwise -> the estimate implied by the included comparables (real
 *     RentCast comps once connected, the labelled sample set before).
 * Comparable-implied range is reported in both cases.
 */

import { recalculateEstimateFromComps } from "../../lib/premiumTypes";
import { calculateCompImpliedRange, type CompImpliedRange } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";

export type AnalysisStatus = "sample" | "syncing" | "failed" | "synced";

export interface ValuationEvidence {
  askingPrice: number;
  estimatedValue: number | null;
  confidence: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  asOf: string | null;
  compRange: CompImpliedRange | null;
  compEstimate: number | null;
  usingRealAvm: boolean;
  isSampleData: boolean;
  status: AnalysisStatus;
  sourceLabel: string;
}

export function useValuationEvidence(): ValuationEvidence {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const { propertyId, property, marketData, syncFailed } = connectedProperty;

  const isSynced = property?.data_sync_status === "synced";
  // Anything connected but neither synced nor failed is still syncing
  // (including the brief moment before the property record has loaded).
  const status: AnalysisStatus = !propertyId ? "sample" : isSynced ? "synced" : syncFailed ? "failed" : "syncing";

  const avmValue = isSynced ? marketData?.current_avm_value ?? null : null;
  const usingRealAvm = avmValue !== null;
  const compEstimate = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const compRange = calculateCompImpliedRange(comps, assumptions.livingAreaSqft);
  const includedCount = compRange?.count ?? 0;

  const sourceLabel = usingRealAvm
    ? "Automated valuation from RentCast for this address."
    : compEstimate === null
      ? "No comparables included -- include at least one, or connect a real property."
      : propertyId
        ? `Implied by ${includedCount} real comparable sale${includedCount === 1 ? "" : "s"} -- no automated valuation for this address yet.`
        : `Implied by ${includedCount} sample comparable sale${includedCount === 1 ? "" : "s"} -- connect a real property for a real valuation.`;

  return {
    askingPrice: assumptions.homeValue,
    estimatedValue: usingRealAvm ? avmValue : compEstimate,
    confidence: usingRealAvm ? marketData?.current_avm_confidence ?? null : null,
    rangeLow: usingRealAvm ? marketData?.current_avm_value_low ?? null : null,
    rangeHigh: usingRealAvm ? marketData?.current_avm_value_high ?? null : null,
    asOf: usingRealAvm ? marketData?.current_avm_as_of ?? null : null,
    compRange,
    compEstimate,
    usingRealAvm,
    isSampleData: !propertyId,
    status,
    sourceLabel,
  };
}
