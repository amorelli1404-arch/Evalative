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
import useSWR from "swr";
import {
  ApiError,
  type Alert,
  type DecisionJournalEntry,
  type InvestmentMetrics,
  type MarketIntelligence,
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
  getPortfolio,
  getProperty,
  getPropertyMarketData,
  getValuationReport,
  listProperties,
  updatePortfolioGroup,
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
  const { data, error, isLoading, mutate } = useSWR<PortfolioSummary>("portfolio:summary", () => getPortfolio(getToken));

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

export function useDecisionJournal(propertyId: string | undefined) {
  const { getToken } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<DecisionJournalEntry[]>(
    propertyId ? ["properties:decision-journal", propertyId] : null,
    () => getDecisionJournal(getToken, propertyId as string),
  );
  return { entries: data, error, isLoading, refresh: mutate };
}
