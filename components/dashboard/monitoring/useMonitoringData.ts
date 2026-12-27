"use client";

/**
 * components/dashboard/monitoring/useMonitoringData.ts
 *
 * Each property joined with its client, its dated values, its events and what
 * the agent chose to see. This browser's storage is read after mount, and
 * again when the properties, an entry or a setting change here or in another tab.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Notification } from "../../../lib/api/client";
import {
  homeEvents, homeValue, readEnteredPrices, readHiddenWatches, toggleWatch, valueHistory, writeHiddenWatches,
  type EnteredPrice, type HomeValue, type MonitoredHome, type ValuePoint, type WatchKey,
} from "../../../lib/monitoring";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { readValuationHistory, type ValuationHistory } from "../../../lib/valuationHistory";
import { useIntelligenceFeed } from "../home/useIntelligenceFeed";
import { browserStore } from "../usePersistedAssumptions";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { MONITORING_CHANGED_EVENT, monitoringStore } from "./monitoringStore";

/** Server notifications have their own list; passing none keeps every change in the feed. */
const NO_NOTIFICATIONS: readonly Notification[] = [];
const NO_PRICES: readonly EnteredPrice[] = [];
const NO_WATCHES: readonly WatchKey[] = [];

export interface HomeMonitor extends MonitoredHome {
  record: PropertyRecord;
  value: HomeValue;
  /** Every dated value, also when the value is turned off. */
  history: ValuePoint[];
  hidden: readonly WatchKey[];
}

interface Stored {
  /** When storage was read; ages and periods are measured from it. */
  now: Date;
  valuations: ValuationHistory;
  homes: Map<string, { entered: EnteredPrice[]; hidden: WatchKey[] }>;
}

export interface MonitoringData {
  homes: HomeMonitor[];
  /** Null until this browser's storage has been read. */
  now: Date | null;
  toggle: (propertyId: string, key: WatchKey) => void;
}

export function useMonitoringData(): MonitoringData {
  const { records } = useWorkspace();
  const feed = useIntelligenceFeed(NO_NOTIFICATIONS);
  const [stored, setStored] = useState<Stored | null>(null);

  useEffect(() => {
    const load = () =>
      setStored({
        now: new Date(),
        valuations: readValuationHistory(browserStore),
        homes: new Map(records.map(({ id }) => [id, { entered: readEnteredPrices(monitoringStore, id), hidden: readHiddenWatches(monitoringStore, id) }])),
      });
    load();
    window.addEventListener(MONITORING_CHANGED_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(MONITORING_CHANGED_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [records]);

  const homes = useMemo(
    () =>
      records.map((record): HomeMonitor => {
        const kept = stored?.homes.get(record.id);
        const hidden = kept?.hidden ?? NO_WATCHES;
        const history = valueHistory(record.id, stored?.valuations ?? [], kept?.entered ?? NO_PRICES);
        return {
          id: record.id,
          title: record.title,
          client: record.client,
          record,
          hidden,
          history,
          value: homeValue(record, history),
          points: hidden.includes("value") ? [] : history,
          events: homeEvents(record.id, history, feed.items, hidden),
        };
      }),
    [records, stored, feed.items],
  );

  const toggle = useCallback((propertyId: string, key: WatchKey) => {
    writeHiddenWatches(monitoringStore, propertyId, toggleWatch(readHiddenWatches(monitoringStore, propertyId), key));
    window.dispatchEvent(new Event(MONITORING_CHANGED_EVENT));
  }, []);

  return { homes, now: feed.isReady ? stored?.now ?? null : null, toggle };
}
