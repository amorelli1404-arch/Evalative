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
 *
 * Confidence scale: the backend sends the AVM confidence as a fraction from
 * 0 to 1. `confidence` keeps that scale (the assessment maths depends on
 * it); `confidencePercent` is the same reading as a whole number from 0 to
 * 100. Print `confidencePercent` -- never multiply or round `confidence`
 * in a component, which is how the header and the Valuation section came
 * to disagree.
 *
 * This hook stays real-only: it never reads demo data. For the sample
 * property it reports the comparable-implied estimate, which the demo
 * automated valuation equals by construction.
 */

import { toConfidenceFraction, toConfidencePercent } from "../../lib/confidenceScale";
import { DEFAULT_ASSUMPTIONS, recalculateEstimateFromComps } from "../../lib/premiumTypes";
import { calculateCompImpliedRange, type CompImpliedRange } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { useOpenProperty } from "./workspace/useOpenProperty";

export type AnalysisStatus = "sample" | "syncing" | "failed" | "synced";

export interface ValuationEvidence {
  askingPrice: number;
  estimatedValue: number | null;
  /** AVM confidence as a fraction, 0-1 (the backend's scale). Null without a real AVM. */
  confidence: number | null;
  /** The same confidence as a whole-number percentage, 0-100, ready to print. */
  confidencePercent: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  asOf: string | null;
  compRange: CompImpliedRange | null;
  compEstimate: number | null;
  usingRealAvm: boolean;
  isSampleData: boolean;
  /** A real property is open but its price is still the untouched starting figure, so no verdict on it means anything. */
  isStartingPrice: boolean;
  /** The same for its living area. */
  isStartingArea: boolean;
  /** The price is still the automated valuation that was filled in, so it is not an asking price. */
  isPriceFromValuation: boolean;
  status: AnalysisStatus;
  sourceLabel: string;
}

export function useValuationEvidence(): ValuationEvidence {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const { propertyId, property, marketData, syncFailed } = connectedProperty;
  const isOwn = useOpenProperty().ownRecord !== null;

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
      ? propertyId
        ? "No comparables available or included for this address, so no estimate is shown."
        : "No comparables included. Include at least one, or connect a real property."
      : propertyId
        ? `Implied by ${includedCount} real comparable listing${includedCount === 1 ? "" : "s"}; no automated valuation for this address yet.`
        : `Implied by ${includedCount} sample comparable${includedCount === 1 ? "" : "s"}. Connect a real property for a real valuation.`;

  const rawConfidence = usingRealAvm ? marketData?.current_avm_confidence ?? null : null;

  // Saved without being touched, a browser-kept home still carries the model's starting figures.
  // One of them alone can be a real price, so both the price and the rent have to be untouched.
  const isUntouchedOwn = isOwn && assumptions.homeValue === DEFAULT_ASSUMPTIONS.homeValue && assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent;

  return {
    askingPrice: assumptions.homeValue,
    estimatedValue: usingRealAvm ? avmValue : compEstimate,
    confidence: toConfidenceFraction(rawConfidence),
    confidencePercent: toConfidencePercent(rawConfidence),
    rangeLow: usingRealAvm ? marketData?.current_avm_value_low ?? null : null,
    rangeHigh: usingRealAvm ? marketData?.current_avm_value_high ?? null : null,
    asOf: usingRealAvm ? marketData?.current_avm_as_of ?? null : null,
    compRange,
    compEstimate,
    usingRealAvm,
    isSampleData: !propertyId,
    isStartingPrice: isUntouchedOwn || (Boolean(propertyId) && assumptions.homeValue === DEFAULT_ASSUMPTIONS.homeValue && avmValue !== assumptions.homeValue),
    isStartingArea: (Boolean(propertyId) || isOwn) && property?.living_area_sqft == null && assumptions.livingAreaSqft === DEFAULT_ASSUMPTIONS.livingAreaSqft,
    isPriceFromValuation: usingRealAvm && avmValue === assumptions.homeValue,
    status,
    sourceLabel,
  };
}
