"use client";

/**
 * components/dashboard/monthly/useMonthlyInput.ts
 *
 * What this month's report is made from: the workspace's real homes and the
 * open account home's last sync. Null while anything is still loading, so a
 * half-read workspace is never recorded. It reads the connection rather than
 * the assumptions, so moving a slider does not run it again.
 */

import { useUser } from "@clerk/nextjs";
import { useMemo } from "react";
import { useMarketIntelligence, useValuationReport } from "../../../lib/api/hooks";
import type { CaptureInput } from "../../../lib/monthlyReport";
import { ASSUMPTION_FIELDS, useConnectedProperty } from "../AssumptionsContext";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export function useMonthlyInput(): CaptureInput | null {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const { records, portfolio, isLoading, isAccountUnavailable } = useWorkspace();
  const { propertyId, property, marketData } = useConnectedProperty();
  const isSynced = propertyId !== null && property?.data_sync_status === "synced";
  // The same cached requests the home screen makes.
  const { marketIntelligence } = useMarketIntelligence(propertyId ?? undefined, isSynced);
  const { valuationReport } = useValuationReport(propertyId ?? undefined, isSynced);

  return useMemo(() => {
    if (!isLoaded || isLoading) return null;
    const needsPortfolio = records.some((record) => record.status === "synced");
    return {
      accountId,
      records,
      isAccountComplete: !isAccountUnavailable && (portfolio !== null || !needsPortfolio),
      connected: isSynced && propertyId !== null ? { propertyId, marketData, report: valuationReport, intelligence: marketIntelligence } : null,
      limits: ASSUMPTION_FIELDS,
    };
  }, [isLoaded, isLoading, accountId, records, portfolio, isAccountUnavailable, isSynced, propertyId, marketData, valuationReport, marketIntelligence]);
}
