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
 *     RentCast comps once connected, the labelled sample set before);
 *   - a home typed in by hand -> no comparables and no estimate, until its
 *     address is looked up.
 * Comparable-implied range is reported in both cases.
 *
 * Confidence scale: the backend sends the AVM confidence as a fraction from
 * 0 to 1. `confidence` keeps that scale (the assessment maths depends on
 * it); `confidencePercent` is the same reading as a whole number from 0 to
 * 100. Print `confidencePercent` -- never multiply or round `confidence`
 * in a component, which is how the header and the Valuation section came
 * to disagree.
 *
 * This hook stays real-only: it never reads sample data. For the sample
 * property it reports the comparable-implied estimate, which the demo
 * automated valuation equals by construction.
 */

import { toConfidenceFraction, toConfidencePercent } from "../../lib/confidenceScale";
import { isFigureEntered } from "../../lib/enteredFigures";
import { DEFAULT_ASSUMPTIONS, missingSizeNote, recalculateEstimateFromComps, type CompProperty } from "../../lib/premiumTypes";
import { calculateCompImpliedRange, type CompImpliedRange } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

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
  /** The sample property itself. A home typed in by hand is not one: its figures are the reader's. */
  isSampleData: boolean;
  /** A real property is open but its price is still the untouched starting figure, so no verdict on it means anything. */
  isStartingPrice: boolean;
  /** The same for its rent: none was found for this home, and none was typed. */
  isStartingRent: boolean;
  /** The same for its living area. */
  isStartingArea: boolean;
  /** The price is still the automated valuation that was filled in, so it is not an asking price. */
  isPriceFromValuation: boolean;
  status: AnalysisStatus;
  sourceLabel: string;
}

const NO_COMPS: CompProperty[] = [];

/** What a typed-in home needs before it can have an estimate. */
export function noEstimateStep(canConnect: boolean): string {
  return canConnect ? "Look the address up, or start a valuation." : "Start a valuation with comparables you choose.";
}

export function useValuationEvidence(): ValuationEvidence {
  const { assumptions, comps: workspaceComps, connectedProperty } = useAssumptions();
  const { propertyId, property, marketData, syncFailed, rentEstimate } = connectedProperty;
  const { ownRecord } = useOpenProperty();
  const isOwn = ownRecord !== null;
  const comps = isOwn ? NO_COMPS : workspaceComps;
  const { canConnect } = useWorkspace();

  const isSynced = property?.data_sync_status === "synced";
  // Anything connected but neither synced nor failed is still syncing
  // (including the brief moment before the property record has loaded).
  const status: AnalysisStatus = !propertyId ? "sample" : isSynced ? "synced" : syncFailed ? "failed" : "syncing";

  const avmValue = isSynced ? marketData?.current_avm_value ?? null : null;
  const usingRealAvm = avmValue !== null;
  const compEstimate = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const compRange = calculateCompImpliedRange(comps, assumptions.livingAreaSqft);
  const includedCount = compRange?.count ?? 0;

  const isStartingArea = (Boolean(propertyId) || isOwn) && property?.living_area_sqft == null && !isFigureEntered("livingAreaSqft", assumptions.livingAreaSqft, ownRecord?.confirmed);
  const scaledTo = isStartingArea ? ", scaled to a starting size because the living area is not known" : "";
  const sizeNote = missingSizeNote(comps);
  const leftOut = sizeNote ? ` ${sizeNote}` : "";
  const sourceLabel = usingRealAvm
    ? "Computer estimate from RentCast for this address."
    : isOwn
      ? `No estimate yet. ${noEstimateStep(canConnect)}`
    : compEstimate === null
      ? sizeNote ?? (propertyId
        ? "No comparables available or included for this address, so no estimate is shown."
        : `No comparables included. Include at least one${canConnect ? ", or connect a real property" : ""}.`)
      : propertyId
        ? `Worked out from ${includedCount} real comparable listing${includedCount === 1 ? "" : "s"}${scaledTo}; no computer estimate for this address yet.${leftOut}`
        : `Worked out from ${includedCount} sample comparable${includedCount === 1 ? "" : "s"}${scaledTo}.${leftOut}${canConnect ? " Connect a real property for a real valuation." : ""}`;

  const rawConfidence = usingRealAvm ? marketData?.current_avm_confidence ?? null : null;

  // Saved without a price, a browser-kept home still carries the model's starting one.
  const isUntouchedOwn = isOwn && !isFigureEntered("homeValue", assumptions.homeValue, ownRecord.confirmed);

  // An estimate goes in by itself, so a starting figure that stands beside one was typed.
  const isUntouchedRent = !isFigureEntered("monthlyRent", assumptions.monthlyRent, ownRecord?.confirmed);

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
    isSampleData: !propertyId && !isOwn,
    isStartingPrice: isUntouchedOwn || (Boolean(propertyId) && assumptions.homeValue === DEFAULT_ASSUMPTIONS.homeValue && avmValue === null),
    isStartingRent: isUntouchedRent && (isOwn || (isSynced && rentEstimate === null)),
    isStartingArea,
    isPriceFromValuation: usingRealAvm && avmValue === assumptions.homeValue,
    status,
    sourceLabel,
  };
}
