"use client";

/**
 * lib/api/hooks.ts
 *
 * SWR-based hooks over lib/api/client.ts. Centralized here so
 * data_sync_status polling (useProperty) and the dashboard panels that
 * read real backend data share one cache and one retry/refresh policy
 * instead of each component re-implementing its own fetch-in-useEffect,
 * per rules/ecc/react/patterns.md's "Never fetch in a useEffect when a
 * real cache library is available."
 */

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { type SWRConfiguration } from "swr";
import {
  ApiError,
  SYNC_POLL_MAX_MS,
  type Alert,
  type DecisionJournalEntry,
  type InvestmentMetrics,
  type MarketIntelligence,
  type NotificationList,
  type PortfolioProperty,
  type PortfolioSummary,
  type Property,
  type PropertyMarketData,
  type ValuationReport,
  createMortgageRateAlert,
  createPropertyAlert,
  deleteAlert,
  getAlerts,
  getDecisionJournal,
  getInvestmentMetrics,
  getMarketIntelligence,
  getNotifications,
  getPortfolio,
  getProperty,
  getPropertyMarketData,
  getValuationReport,
  listProperties,
  markAllNotificationsRead,
  markNotificationRead,
  nextSyncPollInterval,
  shouldRetryRequest,
  updatePortfolioGroup,
} from "./client";
import { withAllNotificationsRead, withNotificationRead } from "../notifications";

/** Cache keys of the account-wide lists, for re-reading them after a change made elsewhere. */
export const PROPERTIES_KEY = "properties:list";
export const PORTFOLIO_KEY = "portfolio:summary";

/** A failed request is asked again this many times, then the error stands until the user retries. */
const ERROR_RETRY_COUNT = 2;
/**
 * Identical requests inside this window share one call. It must stay below
 * SWR's error-retry delay (5 s and up), or a retry would be answered by the
 * failure it is retrying.
 */
const DEDUPING_INTERVAL_MS = 4000;
/** The sync poll runs every 4 s, so its own window has to be shorter than that. */
const SYNC_POLL_DEDUPING_MS = 2000;

/**
 * The one request policy for the workspace, given to <SWRConfig> in
 * PremiumDashboard: bounded retries, none for errors that cannot fix
 * themselves, and no refetch every time the tab regains focus (this data
 * changes daily at most). Coming back online still revalidates.
 *
 * keepPreviousData is deliberately left off: it would keep showing one
 * property's figures under another property's key, and after disconnecting.
 */
export const SWR_DEFAULTS: SWRConfiguration = {
  revalidateOnFocus: false,
  dedupingInterval: DEDUPING_INTERVAL_MS,
  errorRetryCount: ERROR_RETRY_COUNT,
  shouldRetryOnError: shouldRetryRequest,
};

export function useProperties() {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<Property[]>(PROPERTIES_KEY, () => listProperties(getToken));
  return { properties: data, error, isLoading, refresh: mutate };
}

export function useProperty(propertyId: string | undefined) {
  const { getToken } = useAuth();
  // A polling window is one property id plus one attempt. The ref holds when
  // the current one opened; the state holds which one has run out.
  const pollWindowRef = useRef<{ key: string | null; startedAt: number }>({ key: null, startedAt: 0 });
  const [pollAttempt, setPollAttempt] = useState(0);
  const [stalledWindow, setStalledWindow] = useState<string | null>(null);
  const windowKey = propertyId ? `${propertyId}:${pollAttempt}` : null;
  // A window that has not been stamped yet (first render with data) has used none of its time.
  const elapsedInWindow = () => (pollWindowRef.current.key === windowKey ? Date.now() - pollWindowRef.current.startedAt : 0);

  const { data, error, isLoading, isValidating, mutate } = useSWR<Property>(
    propertyId ? ["properties:detail", propertyId] : null,
    () => getProperty(getToken, propertyId as string),
    {
      dedupingInterval: SYNC_POLL_DEDUPING_MS,
      // Keep polling while the initial RentCast sync is still in flight
      // (tasks/celery_app.py's sync_property_data) -- stop once it lands
      // on a terminal status, or once it has been pending for
      // SYNC_POLL_MAX_MS, so this is never an indefinite poll.
      refreshInterval: (latest) =>
        stalledWindow !== null && stalledWindow === windowKey ? 0 : nextSyncPollInterval(latest?.data_sync_status, elapsedInWindow()),
    },
  );

  const isPending = data?.data_sync_status === "pending";

  useEffect(() => {
    if (!windowKey || !isPending) return;
    pollWindowRef.current = { key: windowKey, startedAt: Date.now() };
    const timer = window.setTimeout(() => setStalledWindow(windowKey), SYNC_POLL_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [windowKey, isPending]);

  /** Read the property again and, if its sync is still pending, poll for another window. */
  const resumePolling = useCallback(() => {
    setPollAttempt((attempt) => attempt + 1);
    return mutate();
  }, [mutate]);

  return {
    property: data,
    error,
    isLoading,
    isValidating,
    refresh: mutate,
    /** The sync has been pending for the whole polling window and polling has stopped. */
    isSyncStalled: isPending && stalledWindow !== null && stalledWindow === windowKey,
    resumePolling,
  };
}

export function usePropertyMarketData(propertyId: string | undefined, isSynced: boolean) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<PropertyMarketData>(
    propertyId && isSynced ? ["properties:market-data", propertyId] : null,
    () => getPropertyMarketData(getToken, propertyId as string),
  );
  return { marketData: data, error, isLoading, refresh: mutate };
}

export function useInvestmentMetrics(propertyId: string | undefined, isSynced: boolean, downPaymentPct?: number) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<InvestmentMetrics>(
    propertyId && isSynced ? ["properties:investment-metrics", propertyId, downPaymentPct] : null,
    () => getInvestmentMetrics(getToken, propertyId as string, downPaymentPct),
    {
      // A 409 ("no rent estimate yet") is an expected, common steady
      // state right after connecting -- not a transient failure worth
      // SWR's default exponential-backoff retries.
      shouldRetryOnError: (err) => !(err instanceof ApiError && err.status === 409),
    },
  );
  return { metrics: data, error, isLoading, refresh: mutate };
}

export function useMarketIntelligence(propertyId: string | undefined, isSynced: boolean) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<MarketIntelligence>(
    propertyId && isSynced ? ["properties:market-intelligence", propertyId] : null,
    () => getMarketIntelligence(getToken, propertyId as string),
  );
  return { marketIntelligence: data, error, isLoading, refresh: mutate };
}

export function useValuationReport(propertyId: string | undefined, isSynced: boolean) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<ValuationReport>(
    propertyId && isSynced ? ["properties:valuation-report", propertyId] : null,
    () => getValuationReport(getToken, propertyId as string),
  );
  return { valuationReport: data, error, isLoading, refresh: mutate };
}

export function usePortfolio() {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<PortfolioSummary>(PORTFOLIO_KEY, () => getPortfolio(getToken));

  async function setPortfolioGroup(propertyId: string, portfolioGroup: string | null): Promise<PortfolioProperty> {
    const updated = await updatePortfolioGroup(getToken, propertyId, portfolioGroup);
    await mutate();
    return updated;
  }

  return { portfolio: data, error, isLoading, refresh: mutate, setPortfolioGroup };
}

export function useAlerts() {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<Alert[]>("alerts:list", () => getAlerts(getToken));

  async function addPropertyAlert(propertyId: string, alertType: "price_change" | "rent_change", thresholdPct: number) {
    await createPropertyAlert(getToken, propertyId, alertType, thresholdPct);
    await mutate();
  }

  async function addMortgageRateAlert(targetRatePct: number, direction: "at_or_below" | "at_or_above") {
    await createMortgageRateAlert(getToken, targetRatePct, direction);
    await mutate();
  }

  async function removeAlert(alertId: string) {
    await deleteAlert(getToken, alertId);
    await mutate();
  }

  return { alerts: data, error, isLoading, refresh: mutate, addPropertyAlert, addMortgageRateAlert, removeAlert };
}

/** How often an open dashboard re-reads notifications. The backend writes them once a day. */
const NOTIFICATIONS_REFRESH_MS = 10 * 60 * 1000;

/**
 * The signed-in user's notifications. Makes no request at all until Clerk
 * says someone is signed in, so a signed-out preview never calls the API.
 * Marking read shows at once, then the list is re-read; if the server
 * refuses, the list goes back to what it was and the call rejects.
 */
export function useNotifications(options: { limit?: number } = {}) {
  const { getToken, isSignedIn } = useAuth();
  const limit = options.limit;
  const { data, error, isLoading, mutate } = useSWR<NotificationList>(
    isSignedIn ? ["notifications:list", limit ?? null] : null,
    () => getNotifications(getToken, { limit }),
    { refreshInterval: NOTIFICATIONS_REFRESH_MS },
  );

  const markRead = useCallback(
    async (notificationId: string) => {
      const readAt = new Date().toISOString();
      await mutate(
        async (current) => {
          await markNotificationRead(getToken, notificationId);
          return current ? withNotificationRead(current, notificationId, readAt) : current;
        },
        {
          optimisticData: (current) => (current ? withNotificationRead(current, notificationId, readAt) : (current as unknown as NotificationList)),
          rollbackOnError: true,
          revalidate: true,
        },
      );
    },
    [getToken, mutate],
  );

  const markAllRead = useCallback(async () => {
    const readAt = new Date().toISOString();
    await mutate(
      async (current) => {
        await markAllNotificationsRead(getToken);
        return current ? withAllNotificationsRead(current, readAt) : current;
      },
      {
        optimisticData: (current) => (current ? withAllNotificationsRead(current, readAt) : (current as unknown as NotificationList)),
        rollbackOnError: true,
        revalidate: true,
      },
    );
  }, [getToken, mutate]);

  return { notifications: data, error, isLoading, isEnabled: Boolean(isSignedIn), refresh: mutate, markRead, markAllRead };
}

export function useDecisionJournal(propertyId: string | undefined) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<DecisionJournalEntry[]>(
    propertyId ? ["properties:decision-journal", propertyId] : null,
    () => getDecisionJournal(getToken, propertyId as string),
  );
  return { entries: data, error, isLoading, refresh: mutate };
}
