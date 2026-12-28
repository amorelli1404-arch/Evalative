"use client";

/**
 * components/dashboard/deals/useDealInputs.ts
 *
 * The open property's figures with where each one comes from, for the Deal
 * Analyzer and the investor report.
 */

import { useEffect, useMemo, useState } from "react";
import { onStoredChange } from "../../../lib/agency/workspaceStorage";
import { readLiveFigures } from "../../../lib/assumptionStorage";
import { checkFigures, readCheckedFigures, type CheckedFigures, type FigureKey } from "../../../lib/checkedFigures";
import type { FigureOrigin, Lookups } from "../../../lib/investorReport";
import { checkedFiguresKey } from "../../../lib/personalSlots";
import type { PropertyAssumptions } from "../../../lib/premiumTypes";
import { useAssumptions } from "../AssumptionsContext";
import { useInputProvenance } from "../Lever";
import { useMarketIntelligenceSource } from "../usePropertyData";
import { factStore } from "../usePropertyFacts";
import { useIsSampleHome, useOpenProperty } from "../workspace/useOpenProperty";

export interface DealInputs {
  assumptions: PropertyAssumptions;
  origins: Record<FigureKey, FigureOrigin>;
  lookups: Lookups;
  /** The figures are the sample property's. */
  isSample: boolean;
  /** The property or its looked-up figures are still on their way, so where a figure comes from is not known yet. */
  isLoading: boolean;
  /** The agent says these figures are right as they stand. False when the browser refused to keep that. */
  check: (keys: readonly FigureKey[]) => boolean;
}

/** What the agent said of this property's figures, on this visit or an earlier one. */
function useCheckedFigures(propertyId: string | null, assumptions: PropertyAssumptions) {
  const [stored, setStored] = useState<{ propertyId: string; figures: CheckedFigures } | null>(null);
  useEffect(() => {
    if (propertyId === null) return undefined;
    const read = () => setStored({ propertyId, figures: readCheckedFigures(factStore, propertyId) });
    read();
    return onStoredChange((key) => key === checkedFiguresKey(propertyId), read);
  }, [propertyId]);
  const checked = stored !== null && stored.propertyId === propertyId ? stored.figures : null;
  const check = (keys: readonly FigureKey[]): boolean => {
    const figures = propertyId === null ? null : checkFigures(factStore, propertyId, keys, assumptions);
    if (propertyId === null || figures === null) return false;
    setStored({ propertyId, figures });
    return true;
  };
  return { checked, check };
}

/** What the looked-up figures are and when they date from. */
function useLookups(): Lookups {
  const { marketData, rentEstimate } = useAssumptions().connectedProperty;
  return useMemo(() => ({
    homeValue: { source: "RentCast value estimate", asOf: marketData?.current_avm_as_of ?? null },
    monthlyRent: { source: "RentCast rent estimate", asOf: rentEstimate?.asOf ?? null },
    interestRatePercent: { source: "Freddie Mac average rate", asOf: marketData?.mortgage_rate.current_as_of ?? null },
  }), [marketData, rentEstimate]);
}

export function useDealInputs(): DealInputs {
  const { assumptions, wasTyped, connectedProperty } = useAssumptions();
  const { propertyId, property, loadError, marketData, marketDataError } = connectedProperty;
  const provenance = useInputProvenance();
  const intelligence = useMarketIntelligenceSource();
  const lookups = useLookups();
  const isSample = useIsSampleHome();
  const { id, ownRecord } = useOpenProperty();
  const { checked, check } = useCheckedFigures(id, assumptions);

  const isSynced = property?.data_sync_status === "synced";
  const isWaitingForProperty = propertyId !== null && !property && loadError === null;
  const isWaitingForFigures = isSynced && ((!marketData && marketDataError === null) || (intelligence.isLoading && intelligence.data === undefined && intelligence.error === undefined));

  const origins = useMemo(() => {
    const confirmed: readonly string[] = ownRecord?.confirmed ?? [];
    // Remembered from the last lookup, for when today's answer does not come.
    const lastLookup: Partial<Record<string, number>> = propertyId === null || typeof window === "undefined" ? {} : { ...readLiveFigures(factStore, propertyId) };
    const originOf = (key: FigureKey): FigureOrigin => {
      if (provenance[key] === "market data") return "lookup";
      if (wasTyped(key) || confirmed.includes(key) || checked?.[key] === assumptions[key]) return "entered";
      if (lastLookup[key] === assumptions[key]) return "lookup";
      if (provenance[key] === "your assumption") return "entered";
      return isSample ? "sample" : "starting";
    };
    return Object.fromEntries((Object.keys(assumptions) as FigureKey[]).map((key) => [key, originOf(key)])) as DealInputs["origins"];
  }, [assumptions, provenance, wasTyped, checked, isSample, ownRecord, propertyId]);

  return { assumptions, origins, lookups, isSample, isLoading: isWaitingForProperty || isWaitingForFigures || (id !== null && checked === null), check };
}
