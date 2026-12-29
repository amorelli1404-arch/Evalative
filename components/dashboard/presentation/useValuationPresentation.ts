"use client";

/**
 * components/dashboard/presentation/useValuationPresentation.ts
 *
 * The listing presentation made from a valuation, the same one wherever it
 * is opened: on the last step of the valuation and under Reports. The
 * figures of the valuation are those that were approved; the market around
 * the home is as it stands today, with its dates.
 */

import { useCallback, useMemo, useState } from "react";
import { localDay } from "../../../lib/followUps";
import type { PresentationDocument } from "../../../lib/listingPresentation";
import type { Listing } from "../../../lib/listings";
import type { PresentedValuation } from "../../../lib/presentedValuation";
import { buildClientCopy, buildValuationPresentation, type ValuationPresentationInput } from "../../../lib/valuationPresentation";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { missingIdentity, useAreaFigures } from "./usePresentation";

export interface ValuationPresentationState {
  /** Null while the valuation has no value range. */
  report: PresentationDocument | null;
  /** The figures around the property are still on their way: a print now would miss them. */
  isLoadingArea: boolean;
  hasAreaFailed: boolean;
  /** The property is still being looked up, so the figures around it come later. */
  isPending: boolean;
  retry: () => void;
  refreshDate: () => void;
  /** For a private link: with today's date, and with the net proceeds only when asked for. */
  clientCopy: (hasNetProceeds: boolean) => PresentationDocument | null;
  missingIdentity: string[];
}

/** `listing` names the client and the agent where the valuation itself has none. */
export function useValuationPresentation({ content, status }: PresentedValuation, listing: Pick<Listing, "clientId" | "agent"> | null = null): ValuationPresentationState {
  const { clients, marketRecords, isSample } = useAgency();
  const { branding } = useAgencyIdentity();
  const { recordOf } = useAgencyProperties();
  const { isLoading: isLoadingProperties } = useWorkspace();
  const record = recordOf(content.propertyId);
  const area = useAreaFigures(record);
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const { market, source: lookupSource } = area;
  const clientId = content.clientId ?? listing?.clientId ?? null;
  const agent = content.agent || (listing?.agent ?? "");
  const client = clients.find(({ id }) => id === clientId) ?? null;
  const inputOn = useCallback(
    (day: Date): ValuationPresentationInput => ({ content: { ...content, agent }, status, client, branding, marketRecords, lookedUp: market, lookupSource, today: localDay(day), generatedOn: day, isSample }),
    [content, agent, status, client, branding, marketRecords, market, lookupSource, isSample],
  );
  const report = useMemo(() => buildValuationPresentation(inputOn(generatedOn)), [inputOn, generatedOn]);
  return {
    report,
    isLoadingArea: area.isLoading || (content.propertyId !== null && record === null && isLoadingProperties),
    hasAreaFailed: area.hasFailed,
    isPending: record?.status === "pending",
    retry: area.retry,
    refreshDate: () => setGeneratedOn(new Date()),
    clientCopy: (hasNetProceeds) => buildClientCopy({ ...inputOn(new Date()), hasNetProceeds }),
    missingIdentity: missingIdentity(branding, agent),
  };
}
