"use client";

/**
 * lib/api/hooks.ts
 *
 * SWR-based hooks over lib/api/client.ts. Centralized here so
 * data_sync_status polling (useProperty) and the 3 dashboard panels that
 * now read real backend data (useProperty + usePropertyMarketData) share
 * one cache and one retry/refresh policy instead of each component
 * re-implementing its own fetch-in-useEffect, per
 * rules/ecc/react/patterns.md's "Never fetch in a useEffect when a real
 * cache library is available."
 */

import { useAuth } from "@clerk/nextjs";
import useSWR from "swr";
import {
  type DecisionJournalEntry,
  type Property,
  type PropertyMarketData,
  getDecisionJournal,
  getProperty,
  getPropertyMarketData,
  listProperties,
} from "./client";

const SYNC_POLL_INTERVAL_MS = 4000;

export function useProperties() {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<Property[]>("properties:list", () => listProperties(getToken));
  return { properties: data, error, isLoading, refresh: mutate };
}

export function useProperty(propertyId: string | undefined) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<Property>(
    propertyId ? ["properties:detail", propertyId] : null,
    () => getProperty(getToken, propertyId as string),
    {
      // Keep polling while the initial RentCast sync is still in flight
      // (tasks/celery_app.py's sync_property_data) -- stop once it lands
      // on a terminal status so this isn't an indefinite poll.
      refreshInterval: (latest) =>
        latest && latest.data_sync_status === "pending" ? SYNC_POLL_INTERVAL_MS : 0,
    },
  );
  return { property: data, error, isLoading, refresh: mutate };
}

export function usePropertyMarketData(propertyId: string | undefined, isSynced: boolean) {
  const { getToken } = useAuth();
  const { data, error, isLoading } = useSWR<PropertyMarketData>(
    propertyId && isSynced ? ["properties:market-data", propertyId] : null,
    () => getPropertyMarketData(getToken, propertyId as string),
  );
  return { marketData: data, error, isLoading };
}

export function useDecisionJournal(propertyId: string | undefined) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<DecisionJournalEntry[]>(
    propertyId ? ["properties:decision-journal", propertyId] : null,
    () => getDecisionJournal(getToken, propertyId as string),
  );
  return { entries: data, error, isLoading, refresh: mutate };
}
