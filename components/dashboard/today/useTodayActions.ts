"use client";

/**
 * components/dashboard/today/useTodayActions.ts
 *
 * Where the rows of the Dashboard lead: each opens its own client, listing,
 * valuation, presentation or property.
 */

import { ANALYZABLE_SAMPLE_ID, isSampleId } from "../../../lib/sampleAgency";
import type { StageFilter } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import type { PanelProps } from "../PremiumDashboard";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export interface TodayActions {
  openClient: (id: string) => void;
  openListing: (id: string) => void;
  openPresentation: (id: string) => void;
  /** One valuation where it was left, or the list of them for null. */
  openValuation: (id: string | null) => void;
  newValuation: () => void;
  /** The list, with none of them chosen. */
  openClients: () => void;
  /** The pipeline, all of it or one stage. */
  openListings: (stage?: StageFilter) => void;
  openProperties: () => void;
  openProperty: (id: string) => void;
}

/** A made-up property has no analysis behind it, except the one that is the workspace's own sample. */
export const canOpenProperty = (id: string): boolean => !isSampleId(id) || id === ANALYZABLE_SAMPLE_ID;

export function useTodayActions(onNavigate: PanelProps["onNavigate"]): TodayActions {
  const { setChosenId, setChosenListingId, setStageFilter, setChosenValuationId, requestValuation } = useAgency();
  const { records, openRecord } = useWorkspace();
  const openClientAt = (id: string | null) => {
    setChosenId(id);
    onNavigate("clients");
  };
  const openListingAt = (id: string | null, view: "listings" | "presentation") => {
    setChosenListingId(id);
    onNavigate(view);
  };
  return {
    openClient: openClientAt,
    openListing: (id) => openListingAt(id, "listings"),
    openPresentation: (id) => openListingAt(id, "presentation"),
    openValuation: (id) => {
      setChosenValuationId(id);
      onNavigate("valuations");
    },
    newValuation: () => {
      requestValuation({ clientId: null, propertyId: null });
      onNavigate("valuations");
    },
    openClients: () => openClientAt(null),
    openListings: (stage = "all") => {
      setStageFilter(stage);
      openListingAt(null, "listings");
    },
    openProperties: () => onNavigate("properties"),
    openProperty: (id) => {
      if (!canOpenProperty(id)) return;
      if (isSampleId(id)) openRecord(null);
      else if (!records.some((record) => record.id === id && record.isActive)) openRecord(id);
      onNavigate("overview");
    },
  };
}
