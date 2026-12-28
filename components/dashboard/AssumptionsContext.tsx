"use client";

/**
 * components/dashboard/AssumptionsContext.tsx
 *
 * Holds the one set of property numbers every dashboard tab works from,
 * plus the values derived from them (financing, capital-decision inputs)
 * so no tab recomputes or re-asks for them. Numbers are remembered in this
 * browser so a returning user doesn't have to type them again.
 *
 * Optionally, a user can connect a real property (an address synced
 * against the real evalative-backend service). When that sync completes,
 * the real home value, living area, similar listings and the latest mortgage
 * rate fill in these same assumptions -- the user can still edit any of
 * them, and an edited figure is kept when the property syncs again. Each
 * property, the sample included, keeps its own numbers in this browser. A home
 * typed in by hand has no comparables at all: the samples belong to the sample
 * property only. Everything else
 * (price trend, neighborhood scores, rate history) has no real data
 * source yet and stays sample data regardless of connection state; see
 * PremiumDashboard's disclosure banner for exactly what's real.
 */

import { useAuth } from "@clerk/nextjs";
import { useSWRConfig } from "swr";
import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ApiError,
  type CreatePropertyInput,
  type ComparableSale,
  type Property,
  type PropertyMarketData,
  createProperty,
  describeLoadError,
  shouldRetryRequest,
  describeConnectError,
} from "../../lib/api/client";
import { useAccountService } from "../../lib/api/accountService";
import { PORTFOLIO_KEY, PROPERTIES_KEY, PROPERTY_DETAIL_KEY, useMarketIntelligence, useProperty, usePropertyMarketData } from "../../lib/api/hooks";
import {
  DEFAULT_ASSUMPTIONS,
  calculateFinancing,
  toCapitalInputs,
  toFinancingInputs,
  type CapitalDecisionInputs,
  type CompProperty,
  type FinancingInputs,
  type FinancingOutput,
  type PropertyAssumptions,
} from "../../lib/premiumTypes";
import { SAMPLE_COMPS } from "../../lib/sampleData";
import { excludeComps, readExcludedComps, writeExcludedComps } from "../../lib/compExclusions";
import { applyLiveFigures, clampAssumptions, keepOwed, type LiveFigures } from "../../lib/assumptionStorage";
import { afterAdding, isAnswerAbout } from "../../lib/addedHome";
import { latestRentEstimate, type RentEstimate } from "../../lib/rentEstimate";
import { browserStore, keepLiveFigures, readLastLiveFigures, usePersistedAssumptions } from "./usePersistedAssumptions";
import { NumberField } from "./ui";

type AssumptionKey = keyof PropertyAssumptions;

export const ASSUMPTION_FIELDS: Record<AssumptionKey, { label: string; step: number; min: number; max?: number }> = {
  homeValue: { label: "Purchase price ($)", step: 5000, min: 0 },
  livingAreaSqft: { label: "Living area (sq ft)", step: 50, min: 1 },
  monthlyRent: { label: "Monthly rent ($/mo)", step: 50, min: 0 },
  interestRatePercent: { label: "Interest rate (%)", step: 0.1, min: 0, max: 30 },
  loanTermYears: { label: "Loan term (years)", step: 1, min: 1, max: 50 },
  downPaymentPercent: { label: "Down payment (%)", step: 1, min: 0, max: 100 },
  annualHoa: { label: "HOA fees ($/yr)", step: 50, min: 0 },
  annualInsurance: { label: "Home insurance ($/yr)", step: 50, min: 0 },
  annualMaintenancePercent: { label: "Maintenance (% of value/yr)", step: 0.1, min: 0, max: 100 },
  annualPropertyTaxPercent: { label: "Property taxes (%/yr)", step: 0.1, min: 0, max: 100 },
  annualAppreciationPercent: { label: "Home price growth (%/yr)", step: 0.1, min: -20, max: 20 },
  holdingYears: { label: "Expected time in the home (years)", step: 1, min: 1, max: 40 },
  sellingCostPercent: { label: "Selling costs (%)", step: 0.5, min: 0, max: 100 },
  renovationBudget: { label: "Renovation budget ($)", step: 500, min: 0 },
  vacancyPercent: { label: "Rent lost to empty months (% of rent)", step: 0.5, min: 0, max: 100 },
  managementPercent: { label: "Property manager (% of rent collected)", step: 0.5, min: 0, max: 100 },
  closingCostPercent: { label: "Closing costs (% of price)", step: 0.25, min: 0, max: 100 },
  annualRentGrowthPercent: { label: "Rent growth (%/yr)", step: 0.1, min: -20, max: 20 },
  annualCostInflationPercent: { label: "Rise in costs (%/yr)", step: 0.1, min: -20, max: 20 },
};

const UNTOUCHED: { typed: ReadonlySet<AssumptionKey>; isReset: boolean } = { typed: new Set(), isReset: false };

const READ_OPTIONS = { limits: ASSUMPTION_FIELDS };

/** The real figures a synced property puts into the shared assumptions. Absent ones are left alone. */
function liveFiguresFrom(property: Property, marketData: PropertyMarketData): LiveFigures {
  return {
    ...(marketData.current_avm_value !== null ? { homeValue: marketData.current_avm_value } : {}),
    ...(property.living_area_sqft !== null ? { livingAreaSqft: property.living_area_sqft } : {}),
    ...(marketData.mortgage_rate.current_rate_percent !== null
      ? { interestRatePercent: marketData.mortgage_rate.current_rate_percent }
      : {}),
  };
}

/**
 * Fresh live figures for a property, remembered so that a later edit can be
 * told from them. Gives back what turns the old numbers into the new ones.
 */
function takeLiveFigures(propertyId: string, live: LiveFigures, typed: ReadonlySet<AssumptionKey>): (prev: PropertyAssumptions) => PropertyAssumptions {
  const lastApplied = readLastLiveFigures(propertyId);
  keepLiveFigures(propertyId, { ...lastApplied, ...live });
  return (prev) => applyLiveFigures(prev, live, lastApplied, typed);
}

/** Real comps from the backend's RentCast-derived data into the dashboard's shared CompProperty shape. */
function toCompProperties(comparables: ComparableSale[]): CompProperty[] {
  return comparables
    .filter((c): c is ComparableSale & { listing_price: number; square_footage: number } =>
      c.listing_price !== null && c.square_footage !== null
    )
    .map((c, i) => ({
      id: `real-${i}`,
      addressLabel: c.formatted_address,
      salePrice: c.listing_price,
      sqft: c.square_footage,
      daysOnMarket: c.days_on_market,
      distanceMiles: c.distance_miles,
      saleDate: c.listed_date ?? "",
      included: true,
    }));
}

export interface ConnectedPropertyValue {
  propertyId: string | null;
  property: Property | undefined;
  marketData: PropertyMarketData | undefined;
  /** The rent estimated for the connected property, or null while there is none. */
  rentEstimate: RentEstimate | null;
  isConnecting: boolean;
  isSyncing: boolean;
  /** The sync failed, or the connected property could not be loaded at all (see loadError). */
  syncFailed: boolean;
  connectError: string | null;
  /** Why the connected property could not be loaded (backend unreachable, removed, signed out), else null. */
  loadError: string | null;
  /** False when asking again could not change the answer (removed, signed out, the service is not switched on). */
  canRetryLoad: boolean;
  /** Why the synced property's market data could not be loaded, else null. */
  marketDataError: string | null;
  /** A request for the connected property is in flight and nothing has loaded yet (first load or a retry). */
  isLoadingProperty: boolean;
  /** The sync has been pending longer than the polling window; polling has stopped until retryLoad. */
  isSyncStalled: boolean;
  /** Ask the backend for the connected property (and its market data) again. */
  retryLoad: () => void;
  /** The home that was added, whatever its lookup found; null when it could not be added (see connectError). */
  connect: (input: CreatePropertyInput) => Promise<Property | null>;
  /** The home added by its address on this visit, until its next step is done or put off. */
  addedId: string | null;
  closeAdded: () => void;
  /** Make an already-saved property the one the workspace analyses. */
  open: (propertyId: string) => void;
  /** Return to the sample property and its own numbers. */
  disconnect: () => void;
}

/** The typed-in numbers and what is derived from them. Changes on every edit. */
export interface AssumptionsModelValue {
  assumptions: PropertyAssumptions;
  setAssumption: (key: AssumptionKey, value: number) => void;
  /** Replace every number at once, e.g. with a saved scenario. */
  applyAssumptions: (next: PropertyAssumptions) => void;
  /** Whether the user set this figure by hand since the set on screen was loaded. */
  wasTyped: (key: AssumptionKey) => boolean;
  /** Whether the set was put back to the starting values since it was loaded. */
  wasReset: () => boolean;
  /** Back to the starting values, keeping the connected property's live figures. */
  resetAssumptions: () => void;
  financingInputs: FinancingInputs;
  financing: FinancingOutput;
  capitalInputs: CapitalDecisionInputs;
  comps: CompProperty[];
  toggleComp: (id: string) => void;
}

interface AssumptionsValue extends AssumptionsModelValue {
  connectedProperty: ConnectedPropertyValue;
}

// Two contexts, so the shell and navigation (which only care which property
// is connected) do not re-render on every slider tick.
const AssumptionsContext = createContext<AssumptionsModelValue | null>(null);
const ConnectedPropertyContext = createContext<ConnectedPropertyValue | null>(null);

export function AssumptionsProvider({ children }: { children: ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const { isOn, getToken } = useAccountService();
  const { mutate } = useSWRConfig();
  const { propertyId, assumptions, setAssumptions, takeIn, switchTo } = usePersistedAssumptions(
    READ_OPTIONS,
    isOn && !isLoaded ? undefined : userId ?? null,
    isOn,
  );
  const [comps, setComps] = useState<CompProperty[]>(SAMPLE_COMPS);

  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const seededForPropertyIdRef = useRef<string | null>(null);
  const seededFromRef = useRef<PropertyMarketData | null>(null);

  const { property, error: propertyError, isValidating: isValidatingProperty, isSyncStalled, resumePolling } = useProperty(propertyId ?? undefined);
  const isSynced = property?.data_sync_status === "synced";
  const { marketData, error: marketDataLoadError } = usePropertyMarketData(propertyId ?? undefined, isSynced);
  const { marketIntelligence } = useMarketIntelligence(propertyId ?? undefined, isSynced);

  // Read when figures are saved or fresh ones come in, so it never has to redraw anything.
  // Cleared before anything below looks at it: what was typed belongs to one home.
  const handledRef = useRef<{ typed: ReadonlySet<AssumptionKey>; isReset: boolean }>(UNTOUCHED);
  useEffect(() => {
    handledRef.current = UNTOUCHED;
  }, [propertyId]);

  // Sample comparables are never evidence for a real address, so a property
  // reopened from a past visit starts with none until its own arrive.
  useEffect(() => {
    if (propertyId === null) setComps(excludeComps(SAMPLE_COMPS, readExcludedComps(browserStore, null)));
    else if (seededForPropertyIdRef.current !== propertyId) setComps([]);
  }, [propertyId]);

  // Put the synced property's real figures into its numbers when it opens and
  // whenever fresh ones arrive. A figure the user has changed since it last
  // went in is kept.
  useEffect(() => {
    if (!propertyId || !property || property.data_sync_status !== "synced" || !marketData) return;
    if (seededForPropertyIdRef.current === propertyId && seededFromRef.current === marketData) return;
    seededForPropertyIdRef.current = propertyId;
    seededFromRef.current = marketData;

    const withLive = takeLiveFigures(propertyId, liveFiguresFrom(property, marketData), handledRef.current.typed);
    takeIn((prev) => keepOwed(prev, withLive(prev), property.estimated_mortgage_balance));
    setComps(excludeComps(toCompProperties(marketData.comparables), readExcludedComps(browserStore, propertyId)));
  }, [propertyId, property, marketData, takeIn]);

  // The rent comes with another request, so it goes in when that one is answered.
  const rentEstimate = useMemo(() => latestRentEstimate(marketIntelligence?.rental_trend), [marketIntelligence]);
  useEffect(() => {
    if (!propertyId || rentEstimate === null) return;
    takeIn(takeLiveFigures(propertyId, { monthlyRent: rentEstimate.value }, handledRef.current.typed));
  }, [propertyId, rentEstimate, takeIn]);

  const show = useCallback((id: string | null) => {
    seededForPropertyIdRef.current = null;
    setConnectError(null);
    setComps(id === null ? excludeComps(SAMPLE_COMPS, readExcludedComps(browserStore, null)) : []);
    switchTo(id);
  }, [switchTo]);

  const refreshLists = useCallback(() => {
    // A failure here comes back through the lists' own error values.
    mutate(PROPERTIES_KEY).catch(() => undefined);
    mutate(PORTFOLIO_KEY).catch(() => undefined);
  }, [mutate]);

  // The saved lists show each property's sync state, so they are re-read when a sync finishes.
  const currentStatus = property?.data_sync_status;
  const previousStatusRef = useRef(currentStatus);
  useEffect(() => {
    if (previousStatusRef.current === "pending" && currentStatus !== undefined && currentStatus !== "pending") refreshLists();
    previousStatusRef.current = currentStatus;
  }, [currentStatus, refreshLists]);

  const retryLoad = useCallback(() => {
    // A failure here is not lost: it comes back through the hooks' own error values.
    resumePolling().catch(() => undefined);
    if (propertyId !== null) mutate(isAnswerAbout(propertyId)).catch(() => undefined);
  }, [resumePolling, mutate, propertyId]);

  // Latest values for callbacks that must stay stable between renders.
  const latestRef = useRef({ propertyId, getToken, retryLoad });
  useEffect(() => {
    latestRef.current = { propertyId, getToken, retryLoad };
  });

  const connect = useCallback(async (input: CreatePropertyInput) => {
    setIsConnecting(true);
    setConnectError(null);
    const openWhenAsked = latestRef.current.propertyId;
    try {
      const created = await createProperty(latestRef.current.getToken, input);
      // Its answer is here already, so the page does not wait for it a second time.
      await mutate([PROPERTY_DETAIL_KEY, created.id], created, { revalidate: false });
      const next = afterAdding(created.id, openWhenAsked, latestRef.current.propertyId);
      if (next !== "leave") setAddedId(created.id);
      if (next === "open") show(created.id);
      if (next === "reload") latestRef.current.retryLoad();
      refreshLists();
      return created;
    } catch (err) {
      setConnectError(describeConnectError(err));
      // Without an answer the home may be saved all the same: the lists know.
      if (!(err instanceof ApiError)) refreshLists();
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, [show, refreshLists, mutate]);

  const open = useCallback((id: string) => {
    if (id !== latestRef.current.propertyId) show(id);
  }, [show]);

  const disconnect = useCallback(() => show(null), [show]);
  const closeAdded = useCallback(() => setAddedId(null), []);

  const wasTyped = useCallback((key: AssumptionKey) => handledRef.current.typed.has(key), []);
  const wasReset = useCallback(() => handledRef.current.isReset, []);
  const setAssumption = useCallback((key: AssumptionKey, v: number) => {
    handledRef.current = { ...handledRef.current, typed: new Set([...Array.from(handledRef.current.typed), key]) };
    setAssumptions((prev) => ({ ...prev, [key]: v }));
  }, [setAssumptions]);
  const applyAssumptions = useCallback((next: PropertyAssumptions) => {
    handledRef.current = UNTOUCHED;
    setAssumptions(clampAssumptions(next, ASSUMPTION_FIELDS));
  }, [setAssumptions]);
  const resetAssumptions = useCallback(() => {
    const live = propertyId ? readLastLiveFigures(propertyId) : null;
    handledRef.current = { typed: new Set(), isReset: true };
    setAssumptions({ ...DEFAULT_ASSUMPTIONS, ...live });
  }, [propertyId, setAssumptions]);
  const toggleComp = useCallback((id: string) => {
    const next = comps.map((c) => (c.id === id ? { ...c, included: !c.included } : c));
    setComps(next);
    writeExcludedComps(browserStore, propertyId, next);
  }, [comps, propertyId]);

  const model = useMemo<AssumptionsModelValue>(() => {
    const financingInputs = toFinancingInputs(assumptions);
    return {
      assumptions,
      setAssumption,
      applyAssumptions,
      resetAssumptions,
      wasTyped,
      wasReset,
      financingInputs,
      financing: calculateFinancing(financingInputs),
      capitalInputs: toCapitalInputs(assumptions),
      comps,
      toggleComp,
    };
  }, [assumptions, comps, setAssumption, applyAssumptions, resetAssumptions, wasTyped, wasReset, toggleComp]);

  // Only a property that never loaded is a load failure; a failed background
  // re-read of one already on screen keeps showing what was loaded.
  const loadError = propertyId && !property && propertyError ? describeLoadError(propertyError) : null;
  const canRetryLoad = loadError === null || shouldRetryRequest(propertyError);
  const marketDataError = propertyId && isSynced && !marketData && marketDataLoadError ? describeLoadError(marketDataLoadError) : null;
  const syncStatus = property?.data_sync_status;
  const isLoadingProperty = propertyId !== null && !property && isValidatingProperty;

  const connectedProperty = useMemo<ConnectedPropertyValue>(() => ({
    propertyId,
    property,
    marketData,
    rentEstimate,
    isConnecting,
    isSyncing: syncStatus === "pending",
    syncFailed: syncStatus === "failed" || loadError !== null,
    connectError,
    loadError,
    canRetryLoad,
    marketDataError,
    isLoadingProperty,
    isSyncStalled,
    retryLoad,
    connect,
    addedId,
    closeAdded,
    open,
    disconnect,
  }), [propertyId, property, marketData, rentEstimate, isConnecting, syncStatus, connectError, loadError, canRetryLoad, marketDataError, isLoadingProperty, isSyncStalled, retryLoad, connect, addedId, closeAdded, open, disconnect]);

  return (
    <ConnectedPropertyContext.Provider value={connectedProperty}>
      <AssumptionsContext.Provider value={model}>{children}</AssumptionsContext.Provider>
    </ConnectedPropertyContext.Provider>
  );
}

/**
 * For a part of a view that only reads the numbers: it follows an edit a
 * moment later, so a slider can move before that part has been worked out.
 * Its content must be memoised, or the view's own render takes it along.
 */
export function DeferredAssumptions({ children }: { children: ReactNode }) {
  const model = useDeferredValue(useContext(AssumptionsContext));
  return <AssumptionsContext.Provider value={model}>{children}</AssumptionsContext.Provider>;
}

/** Written by WorkspaceProvider: the typed-in home whose figures stand in the sample workspace. */
const OPEN_OWN_KEY = "evalative.workspace.openOwn.v1";
const NO_COMPS: CompProperty[] = [];
/** The key is written just before the redraw that shows the home, and read again on every draw. */
const subscribeToNothing = () => () => undefined;

function isTypedHomeOpen(): boolean {
  try {
    return browserStore.getItem(OPEN_OWN_KEY) !== null;
  } catch {
    return false;
  }
}

const OUTSIDE_PROVIDER_MESSAGE = "must be used inside <AssumptionsProvider>";

/** The typed-in numbers and their derived values, without the connection. */
export function useAssumptionsModel(): AssumptionsModelValue {
  const ctx = useContext(AssumptionsContext);
  if (!ctx) throw new Error(`useAssumptionsModel ${OUTSIDE_PROVIDER_MESSAGE}`);
  return ctx;
}

/** Which property is connected and how its sync stands. Does not change when an assumption is edited. */
export function useConnectedProperty(): ConnectedPropertyValue {
  const ctx = useContext(ConnectedPropertyContext);
  if (!ctx) throw new Error(`useConnectedProperty ${OUTSIDE_PROVIDER_MESSAGE}`);
  return ctx;
}

/** Everything at once, in the shape every section already uses. */
export function useAssumptions(): AssumptionsValue {
  const model = useContext(AssumptionsContext);
  const connectedProperty = useContext(ConnectedPropertyContext);
  if (!model || !connectedProperty) throw new Error(`useAssumptions ${OUTSIDE_PROVIDER_MESSAGE}`);
  const hasTypedHome = useSyncExternalStore(subscribeToNothing, isTypedHomeOpen, () => false);
  const comps = hasTypedHome && connectedProperty.propertyId === null ? NO_COMPS : model.comps;
  return useMemo(() => ({ ...model, comps, connectedProperty }), [model, comps, connectedProperty]);
}

/** Editable inputs for any subset of the shared assumptions. */
export function AssumptionFields({ keys, className = "grid grid-cols-2 gap-4" }: { keys: AssumptionKey[]; className?: string }) {
  const { assumptions, setAssumption } = useAssumptionsModel();
  return (
    <div className={className}>
      {keys.map((key) => (
        <NumberField
          key={key}
          label={ASSUMPTION_FIELDS[key].label}
          value={assumptions[key]}
          step={ASSUMPTION_FIELDS[key].step}
          min={ASSUMPTION_FIELDS[key].min}
          max={ASSUMPTION_FIELDS[key].max}
          onChange={(v) => setAssumption(key, v)}
        />
      ))}
    </div>
  );
}
