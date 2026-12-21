"use client";

/**
 * components/dashboard/workspace/useRecentActivity.ts
 *
 * The homes worked on last (lib/recentActivity.ts), read after mount and
 * shared by everything that shows them. A list the browser refuses to store
 * still lasts for this visit.
 */

import { useCallback, useEffect, useState } from "react";
import { withMemoryFallback } from "../../../lib/ownDraft";
import { RECENT_KEY, parseRecent, recordVisit, type RecentVisit } from "../../../lib/recentActivity";
import type { WorkspaceViewKey } from "../../../lib/workspaceNav";
import { factStore } from "../usePropertyFacts";

const RECENT_CHANGED_EVENT = "evalative:recent-changed";
const recentStore = withMemoryFallback(factStore);

function readRecent(): RecentVisit[] {
  try {
    return parseRecent(recentStore.getItem(RECENT_KEY));
  } catch {
    // Storage is blocked and nothing has been recorded in this visit.
    return [];
  }
}

export interface RecentActivity {
  /** Newest first. May still name a home that was removed; join it with resolveRecent. */
  recent: RecentVisit[];
  /** Stable, so an effect can depend on it. Ignores the dashboard and views that span all homes. */
  record: (propertyId: string, view: WorkspaceViewKey) => void;
  /** False when the browser refused, in which case the list is still there. */
  clear: () => boolean;
}

export function useRecentActivity(): RecentActivity {
  const [recent, setRecent] = useState<RecentVisit[]>([]);

  useEffect(() => {
    const load = () => setRecent(readRecent());
    const onStorage = (event: StorageEvent) => {
      // A null key means the whole store was cleared.
      if (event.key === RECENT_KEY || event.key === null) load();
    };
    load();
    window.addEventListener(RECENT_CHANGED_EVENT, load);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(RECENT_CHANGED_EVENT, load);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const record = useCallback((propertyId: string, view: WorkspaceViewKey) => {
    // Read again rather than taken from state, so another tab's visits are kept.
    recentStore.setItem(RECENT_KEY, JSON.stringify(recordVisit(readRecent(), { propertyId, view, at: new Date().toISOString() })));
    window.dispatchEvent(new Event(RECENT_CHANGED_EVENT));
  }, []);

  const clear = useCallback(() => {
    try {
      recentStore.removeItem(RECENT_KEY);
    } catch {
      // Blocked storage held nothing; what this visit recorded is gone already.
    }
    window.dispatchEvent(new Event(RECENT_CHANGED_EVENT));
    return readRecent().length === 0;
  }, []);

  return { recent, record, clear };
}
