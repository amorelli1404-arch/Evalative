"use client";

/**
 * components/dashboard/monthly/useMonthlyInput.ts
 *
 * What this month's update is made from: the workspace's real properties and
 * the open account property's last sync. Null while anything is still loading, so a
 * half-read workspace is never recorded. It reads the connection rather than
 * the assumptions, so moving a slider does not run it again.
 */

import { useUser } from "@clerk/nextjs";
import { useMemo } from "react";
import { useMarketIntelligence, useValuationReport } from "../../../lib/api/hooks";
import type { CaptureInput } from "../../../lib/monthlyReport";
import { ASSUMPTION_FIELDS, useConnectedProperty } from "../AssumptionsContext";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export function useMonthlyInput(): CaptureInput | null {
  const { isLoaded, user } = useUser();
  const agencyId = useAgencyAccount().state?.agency?.id;
  // In an agency the reports are the agency's, whoever opens the workspace first that month.
  const personId = user?.id ?? null;
  const accountId = agencyId ?? personId;
  const { records, portfolio, isLoading, isAccountUnavailable } = useWorkspace();
  const { propertyId, property, marketData } = useConnectedProperty();
  const isSynced = propertyId !== null && property?.data_sync_status === "synced";
  // The same cached requests the other views make.
  const { marketIntelligence } = useMarketIntelligence(propertyId ?? undefined, isSynced);
  const { valuationReport } = useValuationReport(propertyId ?? undefined, isSynced);

  return useMemo(() => {
    if (!isLoaded || isLoading) return null;
    const needsPortfolio = records.some((record) => record.status === "synced");
    return {
      accountId,
      personId,
      records,
      isAccountComplete: !isAccountUnavailable && (portfolio !== null || !needsPortfolio),
      connected: isSynced && propertyId !== null ? { propertyId, marketData, report: valuationReport, intelligence: marketIntelligence } : null,
      limits: ASSUMPTION_FIELDS,
    };
  }, [isLoaded, isLoading, accountId, personId, records, portfolio, isAccountUnavailable, isSynced, propertyId, marketData, valuationReport, marketIntelligence]);
}
