"use client";

/**
 * components/dashboard/monitoring/useSourceReadings.ts
 *
 * The latest reading from each source for one home, with its date. A home
 * kept in this browser has only what the user saved. For a synced home the
 * rent, market and rate readings are requested for the open home alone, and
 * the sample's demo figures are never used.
 */

import { enteredRentOf, type FreshnessSource, type WatchKey } from "../../../lib/monitoring";
import { monthStartDate } from "../../../lib/marketHistory";
import { useConnectedProperty } from "../AssumptionsContext";
import { formatCurrency } from "../ui";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { useMarketIntelligenceSource, useValuationReportSource, type SourcedData } from "../usePropertyData";
import type { HomeMonitor } from "./useMonitoringData";

export interface SourceReading {
  watch: WatchKey;
  label: string;
  source: FreshnessSource;
  /** Null when there is no reading; `note` then says why. */
  value: string | null;
  asOf: string | null;
  isMonthly?: boolean;
  note?: string;
}

export interface SourceReadings {
  readings: SourceReading[];
  /** A synced home that is not open: only its valuation is known here. */
  needsOpening: boolean;
  /** Asks again for what could not be read; null when nothing failed. */
  retry: (() => void) | null;
}

const LOADING = "Loading";
const FAILED = "Could not be read right now";
const NOT_REPORTED = "Not reported at the last update";
const NOT_SYNCED = "Comes with the first update";

/** Why a reading is missing. */
function missingNote({ source, isLoading, error }: Pick<SourcedData<unknown>, "source" | "isLoading" | "error">): string {
  if (error) return FAILED;
  if (isLoading) return LOADING;
  return source === "live" ? NOT_REPORTED : NOT_SYNCED;
}

function ownReadings(home: HomeMonitor, savedAt: string | null): SourceReading[] {
  const { value, asOf } = home.value;
  const rent = enteredRentOf(home.record);
  return [
    { watch: "value", label: "Price you entered", source: "entered", value: value === null ? null : formatCurrency(value), asOf: value === null ? null : asOf, note: "Not entered yet" },
    // Only the date of the last save is known, and that save may have changed something else.
    { watch: "rent", label: "Rent you entered", source: "entered", value: rent === null ? null : `${formatCurrency(rent)} per month`, asOf: null, note: "Not entered yet" },
    { watch: "assumptions", label: "All your figures for this home", source: "entered", value: "Last saved", asOf: savedAt },
  ];
}

function valuationReading(home: HomeMonitor, valuedAt: string | null): SourceReading {
  const { value } = home.value;
  const note = home.record.status === "synced" ? NOT_REPORTED : NOT_SYNCED;
  return { watch: "value", label: "Computer estimate", source: "valuation", value: value === null ? null : formatCurrency(value), asOf: value === null ? null : valuedAt, note };
}

/** The open synced home's readings. Not meaningful while another home, or the sample, is open. */
function useConnectedReadings() {
  const { propertyId, property, marketData, marketDataError, loadError, retryLoad } = useConnectedProperty();
  const intelligence = useMarketIntelligenceSource();
  const report = useValuationReportSource();

  const rentPoints = intelligence.source === "live" ? intelligence.data?.rental_trend.points ?? [] : [];
  const rent = [...rentPoints].sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at))[0];
  const market = report.source === "live" ? report.data?.market_conditions ?? null : null;
  const rate = marketData?.mortgage_rate;
  const isSynced = property?.data_sync_status === "synced";
  const syncedNote = missingNote({ source: isSynced ? "live" : "none", isLoading: isSynced && !marketData, error: loadError ?? marketDataError ?? undefined });

  const readings: SourceReading[] = [
    { watch: "rent", label: "Rent estimate", source: "rent", value: rent ? `${formatCurrency(rent.monthly_rent)} per month` : null, asOf: rent?.recorded_at ?? null, note: missingNote(intelligence) },
    {
      watch: "market",
      label: market ? `Typical asking price, ZIP ${market.zip_code}` : "Typical asking price in the ZIP code",
      source: "market",
      value: market?.median_listing_price != null ? formatCurrency(market.median_listing_price) : null,
      asOf: market?.median_listing_price != null ? monthStartDate(market.as_of_month) : null,
      isMonthly: true,
      note: missingNote(report),
    },
    {
      watch: "market",
      label: "Mortgage rate, 30-year fixed",
      source: "mortgage",
      value: rate?.current_rate_percent != null ? `${rate.current_rate_percent.toFixed(2)}%` : null,
      asOf: rate?.current_rate_percent != null ? rate.current_as_of : null,
      note: syncedNote,
    },
    {
      watch: "comparables",
      label: "Similar listings",
      source: "comparables",
      value: marketData ? `${marketData.comparables.length} from the last update` : null,
      asOf: marketData ? property?.last_synced_at ?? null : null,
      note: syncedNote,
    },
  ];
  const hasFailed = Boolean(intelligence.error || report.error || loadError || marketDataError);
  const retry = () => {
    retryLoad();
    // A failure here comes back through the hooks' own error values.
    intelligence.refresh().catch(() => undefined);
    report.refresh().catch(() => undefined);
  };
  return { propertyId, valuedAt: marketData?.current_avm_as_of ?? null, readings, retry: hasFailed ? retry : null };
}

export function useSourceReadings(home: HomeMonitor): SourceReadings {
  const connected = useConnectedReadings();
  const { properties } = useLocalPortfolio();
  const isShown = (reading: SourceReading) => !home.hidden.includes(reading.watch);

  if (home.record.status === "own") {
    const saved = Date.parse(properties.find((property) => property.id === home.id)?.savedAt ?? "");
    // An unreadable save time is stored as 1970.
    const savedAt = saved > 0 ? new Date(saved).toISOString() : null;
    return { readings: ownReadings(home, savedAt).filter(isShown), needsOpening: false, retry: null };
  }
  if (connected.propertyId !== home.id) {
    return { readings: [valuationReading(home, home.record.valuedAt)].filter(isShown), needsOpening: true, retry: null };
  }
  const readings = [valuationReading(home, connected.valuedAt ?? home.record.valuedAt), ...connected.readings];
  return { readings: readings.filter(isShown), needsOpening: false, retry: connected.retry };
}
