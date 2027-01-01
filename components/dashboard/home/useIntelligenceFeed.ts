"use client";

/**
 * components/dashboard/home/useIntelligenceFeed.ts
 *
 * Gathers what lib/intelligenceFeed.ts needs. Rent and market history come
 * from the open property's last sync, and only when it is real: the sample's
 * demo figures are never listed as changes, and no other property's market
 * data is requested. Saved work is read from this browser after mount, and
 * again when the properties change or another tab saves something.
 */

import { useEffect, useMemo, useState } from "react";
import type { Notification } from "../../../lib/api/client";
import { assumptionsForProperty } from "../../../lib/assumptionStorage";
import { buildIntelligenceFeed, readFeedWork, type FeedItem, type FeedWork, type OpenHome } from "../../../lib/intelligenceFeed";
import { isLocalId, readLocalProperties } from "../../../lib/localPortfolio";
import { readOwnDraft } from "../../../lib/ownDraft";
import { DEFAULT_ASSUMPTIONS } from "../../../lib/premiumTypes";
import { ASSUMPTION_FIELDS, useAssumptions } from "../AssumptionsContext";
import { useAccountId } from "../agency/useAccountId";
import { browserStore } from "../usePersistedAssumptions";
import { useMarketIntelligenceSource, useValuationReportSource } from "../usePropertyData";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { ownDraftStore, useWorkspace } from "../workspace/WorkspaceProvider";

const PARSE_OPTIONS = { limits: ASSUMPTION_FIELDS };
const NO_WORK: FeedWork = { scenarios: [], renovationPlans: [], reports: [] };

/** The selling costs each property would show if it were opened. The typed-in ones are read once for all of them. */
function storedSellingCosts(ownerId: string | null): (propertyId: string) => number {
  const ownById = new Map(readLocalProperties(browserStore, ownerId, PARSE_OPTIONS).map((property) => [property.id, property]));
  return (propertyId) => {
    if (!isLocalId(propertyId)) return assumptionsForProperty(browserStore, propertyId, PARSE_OPTIONS).sellingCostPercent;
    const own = ownById.get(propertyId);
    // Kept for this visit only when the browser refused to store it: the figures it was saved with cannot be read back.
    const figures = own ? readOwnDraft(ownDraftStore, own, PARSE_OPTIONS) ?? own.assumptions : DEFAULT_ASSUMPTIONS;
    return figures.sellingCostPercent;
  };
}

/** The open property's rent and market history. Null unless it is a synced one. */
function useOpenHome(): OpenHome | null {
  const { id, title } = useOpenProperty();
  const intelligence = useMarketIntelligenceSource();
  const report = useValuationReportSource();
  const rentPoints = intelligence.source === "live" ? intelligence.data?.rental_trend.points : undefined;
  const market = report.source === "live" ? report.data?.market_conditions : undefined;
  return useMemo(
    () => (id === null || title === null || isLocalId(id) ? null : { propertyId: id, title, rentPoints: rentPoints ?? [], market: market ?? null }),
    [id, title, rentPoints, market],
  );
}

export interface IntelligenceFeed {
  items: FeedItem[];
  /** False until this browser's saved work has been read. */
  isReady: boolean;
}

/** `notifications` must keep its identity between renders. */
export function useIntelligenceFeed(notifications: readonly Notification[]): IntelligenceFeed {
  const { records } = useWorkspace();
  const accountId = useAccountId() ?? null;
  const { sellingCostPercent } = useAssumptions().assumptions;
  const open = useOpenHome();
  const [work, setWork] = useState<FeedWork | null>(null);

  useEffect(() => {
    const activeId = records.find((record) => record.isActive)?.id;
    const read = () => {
      const storedPercentOf = storedSellingCosts(accountId);
      setWork(readFeedWork(browserStore, records, (id) => (id === activeId ? sellingCostPercent : storedPercentOf(id))));
    };
    read();
    // Fires when another tab saves something.
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [records, accountId, sellingCostPercent]);

  const items = useMemo(() => buildIntelligenceFeed({ records, notifications, open, ...(work ?? NO_WORK) }), [records, notifications, open, work]);
  return { items, isReady: work !== null };
}
