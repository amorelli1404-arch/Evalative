"use client";

/**
 * components/dashboard/usePropertyData.ts
 *
 * The live/demo seam. Each hook here ALWAYS calls the matching real hook
 * from lib/api/hooks.ts, unchanged, and then decides what the section may
 * show (lib/demo/mode.ts):
 *
 *   source "live"  a connected, synced property (or a real account list):
 *                  only the real data, exactly as the real hook returned it;
 *   source "demo"  no property connected: labelled sample data for the sample
 *                  property, built in memory with useMemo;
 *   source "none"  connected but still syncing or failed, or still loading:
 *                  no data at all.
 *
 * Demo objects never enter the SWR cache and are never merged with real
 * data, so connecting a property replaces them with nothing to invalidate.
 * lib/api/hooks.ts and connectedProperty.property / .marketData stay
 * real-only: anything read from those is still proof of live data.
 *
 * Sections must label demo output (DEMO_LABEL, DEMO_EXPLANATION) whenever
 * isDemo is true, and must not offer writes when canWrite is false.
 */

import { useMemo } from "react";
import type {
  Alert,
  DecisionJournalEntry,
  InvestmentMetrics,
  MarketIntelligence,
  NotificationList,
  PortfolioSummary,
  Property,
  PropertyMarketData,
  ValuationReport,
} from "../../lib/api/client";
import {
  useAlerts,
  useDecisionJournal,
  useInvestmentMetrics,
  useMarketIntelligence,
  useNotifications,
  usePortfolio,
  useProperties,
  usePropertyMarketData,
  useValuationReport,
} from "../../lib/api/hooks";
import { isNotSwitchedOn } from "../../lib/accountAccess";
import { isSampleComp } from "../../lib/sampleData";
import { buildDemoAlerts, buildDemoDecisionJournal } from "../../lib/demo/demoAlerts";
import { buildDemoInvestmentMetrics } from "../../lib/demo/demoInvestmentMetrics";
import { buildDemoMarketData } from "../../lib/demo/demoMarketData";
import { buildDemoMarketIntelligence } from "../../lib/demo/demoMarketIntelligence";
import { buildDemoPortfolio, type DemoPropertyDetails } from "../../lib/demo/demoPortfolio";
import { DEMO_SUBJECT, DEMO_TODAY } from "../../lib/demo/demoSubject";
import { buildDemoValuationReport } from "../../lib/demo/demoValuationReport";
import type { MapRelevanceContext } from "../../lib/mapListings";
import {
  DEMO_EXPLANATION,
  DEMO_LABEL,
  isDemoId,
  resolveAccountListSource,
  resolveDataSource,
  toRealPropertyId,
  type DataSource,
} from "../../lib/demo/mode";
import { useAssumptions } from "./AssumptionsContext";

export { DEMO_EXPLANATION, DEMO_LABEL };
export type { DataSource };

export interface SourcedData<T> {
  /** Real data when source is "live", sample data when "demo", otherwise undefined. */
  data: T | undefined;
  source: DataSource;
  isDemo: boolean;
  isLoading: boolean;
  /** The real request's error. Always undefined in demo mode. */
  error: unknown;
  /** Re-runs the real request. Does nothing useful in demo mode; sample data is rebuilt from the assumptions. */
  refresh: () => Promise<unknown>;
}

/** An account-level list: demo rows are read-only, so every write must check canWrite. */
export interface SourcedList<T> extends SourcedData<T> {
  /** False in demo mode. Hide or disable every create, edit and delete control when false. */
  canWrite: boolean;
  /** The real request's error even while demo rows are shown, for a "service unavailable" note. */
  liveError: unknown;
}

/** The fields of a saved property the comparison board reads; satisfied by a real Property and by a demo row. */
export type PropertyListItem = Pick<Property, "id" | "living_area_sqft" | "bedrooms" | "bathrooms" | "year_built">;

interface RealResult<T> {
  data: T | undefined;
  isLoading: boolean;
  error: unknown;
  refresh: () => Promise<unknown>;
}

/** Loading for the first time. An automatic retry after a failure does not count, or demo rows would flicker. */
function isFirstLoad(request: { isLoading: boolean; error: unknown }): boolean {
  return request.isLoading && request.error === undefined;
}

function pickSourced<T>(source: DataSource, real: RealResult<T>, demo: T | null | undefined): SourcedData<T> {
  const isDemo = source === "demo";
  return {
    data: isDemo ? demo ?? undefined : source === "live" ? real.data : undefined,
    source,
    isDemo,
    isLoading: isDemo ? false : real.isLoading,
    error: isDemo ? undefined : real.error,
    refresh: real.refresh,
  };
}

function pickList<T>(source: DataSource, real: RealResult<T>, demo: T | undefined): SourcedList<T> {
  return { ...pickSourced(source, real, demo), canWrite: source !== "demo", liveError: real.error };
}

/** The connected property's id and sync state, plus the source every per-property section shares. */
/** A service that is not switched on makes no request, so it did not fail. */
const didFail = (error: unknown): boolean => error !== undefined && error !== null && !isNotSwitchedOn(error);

function usePropertyScope() {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const propertyId = connectedProperty.propertyId;
  const source = resolveDataSource(propertyId, connectedProperty.property?.data_sync_status);
  return { assumptions, comps, propertyId, realId: propertyId ?? undefined, isSynced: source === "live", source };
}

/** The data-source rule for the connected property, for sections that only need the mode. */
export function usePropertyDataSource(): { source: DataSource; isDemo: boolean } {
  const { source } = usePropertyScope();
  return { source, isDemo: source === "demo" };
}

export function useMarketDataSource(): SourcedData<PropertyMarketData> {
  const { assumptions, comps, realId, isSynced, source } = usePropertyScope();
  const real = usePropertyMarketData(realId, isSynced);
  const demo = useMemo(() => (source === "demo" ? buildDemoMarketData(assumptions, comps.filter(isSampleComp)) : undefined), [source, assumptions, comps]);
  return pickSourced(source, { data: real.marketData, isLoading: real.isLoading, error: real.error, refresh: real.refresh }, demo);
}

export function useMarketIntelligenceSource(): SourcedData<MarketIntelligence> {
  const { assumptions, realId, isSynced, source } = usePropertyScope();
  const real = useMarketIntelligence(realId, isSynced);
  const demo = useMemo(() => (source === "demo" ? buildDemoMarketIntelligence(assumptions) : undefined), [source, assumptions]);
  return pickSourced(source, { data: real.marketIntelligence, isLoading: real.isLoading, error: real.error, refresh: real.refresh }, demo);
}

export function useValuationReportSource(): SourcedData<ValuationReport> {
  const { assumptions, comps, realId, isSynced, source } = usePropertyScope();
  const real = useValuationReport(realId, isSynced);
  const demo = useMemo(() => (source === "demo" ? buildDemoValuationReport(assumptions, comps.filter(isSampleComp)) : undefined), [source, assumptions, comps]);
  return pickSourced(source, { data: real.valuationReport, isLoading: real.isLoading, error: real.error, refresh: real.refresh }, demo);
}

/** `downPaymentPct` is passed to the real endpoint unchanged; the demo metrics apply the same override. */
export function useInvestmentMetricsSource(downPaymentPct?: number): SourcedData<InvestmentMetrics> {
  const { assumptions, comps, realId, isSynced, source } = usePropertyScope();
  const real = useInvestmentMetrics(realId, isSynced, downPaymentPct);
  const demo = useMemo(
    () => (source === "demo" ? buildDemoInvestmentMetrics(assumptions, downPaymentPct, comps) : undefined),
    [source, assumptions, downPaymentPct, comps],
  );
  return pickSourced(source, { data: real.metrics, isLoading: real.isLoading, error: real.error, refresh: real.refresh }, demo);
}

/** Two sources a section needs together: loading or failed if either is, and data only when both have arrived. */
export function combineSources<A, B>(a: SourcedData<A>, b: SourcedData<B>): SourcedData<{ first: A; second: B }> {
  const hasBoth = a.data !== undefined && b.data !== undefined;
  return {
    data: hasBoth ? { first: a.data as A, second: b.data as B } : undefined,
    source: a.source,
    isDemo: a.isDemo,
    isLoading: a.isLoading || b.isLoading,
    error: a.error ?? b.error,
    refresh: () => Promise.all([a.refresh(), b.refresh()]),
  };
}

/** What a listing is compared against when explaining why it is relevant: the connected home, or the demo one. */
export function useRelevanceContext(): MapRelevanceContext {
  const { assumptions, connectedProperty } = useAssumptions();
  const { propertyId, property } = connectedProperty;
  const isDemo = propertyId === null;
  const sqft = assumptions.livingAreaSqft > 0 ? assumptions.livingAreaSqft : null;
  const bedrooms = isDemo ? DEMO_SUBJECT.bedrooms : property?.bedrooms ?? null;
  const bathrooms = isDemo ? DEMO_SUBJECT.bathrooms : property?.bathrooms ?? null;
  return useMemo(
    () => ({
      subject: { sqft, bedrooms, bathrooms },
      today: isDemo ? DEMO_TODAY : new Date(),
      options: isDemo ? { similarityLabel: "Demo similarity" } : undefined,
    }),
    [sqft, bedrooms, bathrooms, isDemo],
  );
}

/** Whether the two joined account lists are real, demo or withheld -- one answer for both, so they are never mixed. */
function useAccountLists() {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const propertyId = connectedProperty.propertyId;
  const portfolio = usePortfolio();
  const properties = useProperties();
  const hasPortfolio = portfolio.portfolio !== undefined;
  const hasProperties = properties.properties !== undefined;
  const portfolioSource = resolveAccountListSource({
    propertyId,
    hasRealData: hasPortfolio,
    isLoading: isFirstLoad(portfolio) || isFirstLoad(properties),
    relatedListHasRealData: hasProperties,
    hasFailed: didFail(portfolio.error),
  });
  const propertiesSource = resolveAccountListSource({
    propertyId,
    hasRealData: hasProperties,
    isLoading: isFirstLoad(portfolio) || isFirstLoad(properties),
    relatedListHasRealData: hasPortfolio,
    hasFailed: didFail(properties.error),
  });
  const needsDemo = portfolioSource === "demo" || propertiesSource === "demo";
  const demo = useMemo(() => (needsDemo ? buildDemoPortfolio(assumptions, comps) : undefined), [needsDemo, assumptions, comps]);
  return { portfolio, properties, portfolioSource, propertiesSource, demo };
}

export interface PortfolioSource extends SourcedList<PortfolioSummary> {
  /** The real PATCH, passed through untouched. Call only when canWrite is true and never with a demo id. */
  setPortfolioGroup: ReturnType<typeof usePortfolio>["setPortfolioGroup"];
}

export function usePortfolioSource(): PortfolioSource {
  const { portfolio, portfolioSource, demo } = useAccountLists();
  const real = { data: portfolio.portfolio, isLoading: portfolio.isLoading, error: portfolio.error, refresh: portfolio.refresh };
  return { ...pickList(portfolioSource, real, demo?.portfolio), setPortfolioGroup: portfolio.setPortfolioGroup };
}

export interface PropertiesSource extends SourcedList<PropertyListItem[]> {
  /** The real saved properties, only when source is "live". Use this wherever a full Property is needed. */
  liveProperties: Property[] | undefined;
  /** The demo rows, only when source is "demo". Not `Property` objects; they cannot be opened or connected. */
  demoProperties: DemoPropertyDetails[] | undefined;
}

export function usePropertiesSource(): PropertiesSource {
  const { properties, propertiesSource, demo } = useAccountLists();
  const real: RealResult<PropertyListItem[]> = {
    data: properties.properties,
    isLoading: properties.isLoading,
    error: properties.error,
    refresh: properties.refresh,
  };
  const demoRows: PropertyListItem[] | undefined = demo?.properties;
  return {
    ...pickList(propertiesSource, real, demoRows),
    liveProperties: propertiesSource === "live" ? properties.properties : undefined,
    demoProperties: propertiesSource === "demo" ? demo?.properties : undefined,
  };
}

export interface AlertsSource extends SourcedList<Alert[]> {
  /** The real writes, passed through untouched. Call only when canWrite is true and never with a demo id. */
  addPropertyAlert: ReturnType<typeof useAlerts>["addPropertyAlert"];
  addMortgageRateAlert: ReturnType<typeof useAlerts>["addMortgageRateAlert"];
  removeAlert: ReturnType<typeof useAlerts>["removeAlert"];
}

export function useAlertsSource(): AlertsSource {
  const { assumptions, connectedProperty } = useAssumptions();
  const alerts = useAlerts();
  const source = resolveAccountListSource({
    propertyId: connectedProperty.propertyId,
    hasRealData: alerts.alerts !== undefined,
    isLoading: isFirstLoad(alerts),
    hasFailed: didFail(alerts.error),
  });
  const demo = useMemo(() => (source === "demo" ? buildDemoAlerts(assumptions) : undefined), [source, assumptions]);
  const real = { data: alerts.alerts, isLoading: alerts.isLoading, error: alerts.error, refresh: alerts.refresh };
  return {
    ...pickList(source, real, demo),
    addPropertyAlert: alerts.addPropertyAlert,
    addMortgageRateAlert: alerts.addMortgageRateAlert,
    removeAlert: alerts.removeAlert,
  };
}

/**
 * The decision journal for one property. With no argument it follows the
 * connected property. A demo id (a row of the demo portfolio) is never sent
 * to the backend. Demo entries appear only when no property is connected
 * and the journal asked for is not a real property's.
 */
export function useDecisionJournalSource(propertyId?: string | null): SourcedList<DecisionJournalEntry[]> {
  const { assumptions, connectedProperty } = useAssumptions();
  const requestedId = propertyId === undefined ? connectedProperty.propertyId : propertyId;
  const realId = toRealPropertyId(requestedId);
  const journal = useDecisionJournal(realId);
  const isRealProperty = realId !== undefined;
  const source = resolveAccountListSource({
    // A real property's journal is never replaced by demo entries, connected or not.
    propertyId: isRealProperty ? realId : connectedProperty.propertyId,
    hasRealData: journal.entries !== undefined,
    isLoading: isFirstLoad(journal),
    hasFailed: didFail(journal.error),
  });
  const showDemo = source === "demo" && (requestedId === null || requestedId === undefined || isDemoId(requestedId));
  const demo = useMemo(() => (showDemo ? buildDemoDecisionJournal(assumptions) : undefined), [showDemo, assumptions]);
  const real = { data: journal.entries, isLoading: journal.isLoading, error: journal.error, refresh: journal.refresh };
  return pickList(showDemo ? "demo" : source === "demo" ? "none" : source, real, demo);
}

/**
 * The signed-in user's notifications (the backend's daily alert check and
 * what happens in their agency).
 * There is no demo version: a made-up "your value rose 4%" would be a fake
 * result. So the source is "live" once real data has arrived and "none"
 * otherwise, and when nobody is signed in no request is made at all.
 */
export interface NotificationsSource {
  data: NotificationList | undefined;
  source: "live" | "none";
  isLoading: boolean;
  error: unknown;
  refresh: () => Promise<unknown>;
  /** Shows as read at once, then re-reads. Rejects, and undoes the change, if the server refuses. */
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export function useNotificationsSource(options: { limit?: number } = {}): NotificationsSource {
  const real = useNotifications(options);
  const hasData = real.isEnabled && real.notifications !== undefined;
  return {
    data: hasData ? real.notifications : undefined,
    source: hasData ? "live" : "none",
    isLoading: real.isEnabled ? real.isLoading : false,
    error: real.isEnabled ? real.error : undefined,
    refresh: real.refresh,
    markRead: real.markRead,
    markAllRead: real.markAllRead,
  };
}
