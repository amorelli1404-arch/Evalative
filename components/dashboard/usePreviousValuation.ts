"use client";

/**
 * components/dashboard/usePreviousValuation.ts
 *
 * Remembers each real automated valuation of the connected property in this
 * browser and compares the current one with the one before it. The sample
 * property is never recorded and has nothing to compare with. Used once, by
 * the Overview.
 */

import { useEffect, useState } from "react";
import { compareValuations, previousValuation, readValuationHistory, recordValuation, writeValuationHistory, type ValuationComparison } from "../../lib/valuationHistory";
import { useConnectedProperty } from "./AssumptionsContext";
import { workspaceStorage } from "../../lib/agency/workspaceStorage";
import type { ValuationEvidence } from "./useValuationEvidence";

export function usePreviousValuation(evidence: ValuationEvidence): ValuationComparison | null {
  const { propertyId } = useConnectedProperty();
  const { estimatedValue, asOf, usingRealAvm } = evidence;
  const [comparison, setComparison] = useState<ValuationComparison | null>(null);

  useEffect(() => {
    if (!propertyId || !usingRealAvm || estimatedValue === null || asOf === null) {
      setComparison(null);
      return;
    }
    const history = readValuationHistory(workspaceStorage);
    const updated = recordValuation(history, { propertyId, value: estimatedValue, asOf });
    if (updated !== history) writeValuationHistory(workspaceStorage, updated);
    setComparison(compareValuations({ value: estimatedValue, asOf }, previousValuation(updated, propertyId, asOf)));
  }, [propertyId, usingRealAvm, estimatedValue, asOf]);

  return comparison;
}
