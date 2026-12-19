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
 * the real home value, living area, comparable sales and today's mortgage
 * rate seed these same assumptions once -- the user can still edit any of
 * them afterward, exactly like the sample-data flow. Everything else
 * (price trend, neighborhood scores, rate history) has no real data
 * source yet and stays sample data regardless of connection state; see
 * PremiumDashboard's disclosure banner for exactly what's real.
 */

import { useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {
  type CreatePropertyInput,
  type ComparableSale,
  type Property,
  type PropertyMarketData,
  createProperty,
  describeLoadError,
} from "../../lib/api/client";
import { useProperty, usePropertyMarketData } from "../../lib/api/hooks";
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
import { NumberField } from "./ui";

type AssumptionKey = keyof PropertyAssumptions;

export const ASSUMPTION_FIELDS: Record<AssumptionKey, { label: string; step: number; min: number }> = {
  homeValue: { label: "Home value ($)", step: 5000, min: 0 },
  livingAreaSqft: { label: "Living area (sq ft)", step: 50, min: 1 },
  monthlyRent: { label: "Market rent ($/mo)", step: 50, min: 0 },
  interestRatePercent: { label: "Interest rate (%)", step: 0.1, min: 0 },
  loanTermYears: { label: "Loan term (years)", step: 1, min: 1 },
  downPaymentPercent: { label: "Down payment (%)", step: 1, min: 0 },
  annualHoa: { label: "Annual HOA ($)", step: 50, min: 0 },
  annualInsurance: { label: "Annual insurance ($)", step: 50, min: 0 },
  annualMaintenancePercent: { label: "Maintenance (% of value/yr)", step: 0.1, min: 0 },
  annualPropertyTaxPercent: { label: "Property tax (%/yr)", step: 0.1, min: 0 },
  annualAppreciationPercent: { label: "Appreciation (%/yr)", step: 0.1, min: -20 },
  holdingYears: { label: "Holding period (years)", step: 1, min: 1 },
  sellingCostPercent: { label: "Selling costs (%)", step: 0.5, min: 0 },
  renovationBudget: { label: "Renovation budget ($)", step: 500, min: 0 },
  vacancyPercent: { label: "Vacancy (% of rent)", step: 0.5, min: 0 },
  managementPercent: { label: "Management (% of rent collected)", step: 0.5, min: 0 },
  closingCostPercent: { label: "Closing costs (% of price)", step: 0.25, min: 0 },
};

export const ASSUMPTION_GROUPS: { title: string; keys: AssumptionKey[] }[] = [
  { title: "The property", keys: ["homeValue", "livingAreaSqft", "monthlyRent", "renovationBudget", "closingCostPercent"] },
  { title: "Financing", keys: ["interestRatePercent", "loanTermYears", "downPaymentPercent"] },
  {
    title: "Running costs",
    keys: ["annualHoa", "annualInsurance", "annualMaintenancePercent", "annualPropertyTaxPercent", "vacancyPercent", "managementPercent"],
  },
  { title: "Your plans", keys: ["annualAppreciationPercent", "holdingYears", "sellingCostPercent"] },
];

const STORAGE_KEY = "evalative.dashboard.assumptions.v1";
const PROPERTY_ID_STORAGE_KEY = "evalative.dashboard.propertyId.v1";
const SAMPLE_SNAPSHOT_STORAGE_KEY = "evalative.dashboard.sampleAssumptions.v1";

/** How long the numbers must rest before they are written to this browser. The screen never waits for this. */
const PERSIST_DELAY_MS = 300;

/** The assumptions a synced property overwrites with its own real figures. */
const SEEDED_KEYS = ["homeValue", "livingAreaSqft", "interestRatePercent"] as const;
type SeededValues = Partial<Pick<PropertyAssumptions, (typeof SEEDED_KEYS)[number]>>;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage blocked (private window etc.) -- the dashboard still works, it just won't remember.
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked -- the change still applies for this session.
  }
}

function loadSaved(): PropertyAssumptions | null {
  try {
    const raw = readStorage(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<AssumptionKey, unknown>>;
    const merged = { ...DEFAULT_ASSUMPTIONS };
    for (const key of Object.keys(DEFAULT_ASSUMPTIONS) as AssumptionKey[]) {
      const value = parsed[key];
      if (typeof value === "number" && Number.isFinite(value)) merged[key] = Math.max(ASSUMPTION_FIELDS[key].min, value);
    }
    return merged;
  } catch {
    return null;
  }
}

function loadSampleSnapshot(): SeededValues | null {
  try {
    const raw = readStorage(SAMPLE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<AssumptionKey, unknown>>;
    return SEEDED_KEYS.reduce<SeededValues>((snapshot, key) => {
      const value = parsed[key];
      return typeof value === "number" && Number.isFinite(value) ? { ...snapshot, [key]: Math.max(ASSUMPTION_FIELDS[key].min, value) } : snapshot;
    }, {});
  } catch {
    return null;
  }
}

/** The real figures a synced property puts into the shared assumptions. Absent ones are left alone. */
export function seededValuesFrom(property: Property, marketData: PropertyMarketData): SeededValues {
  return {
    ...(marketData.current_avm_value !== null ? { homeValue: marketData.current_avm_value } : {}),
    ...(property.living_area_sqft !== null ? { livingAreaSqft: property.living_area_sqft } : {}),
    ...(marketData.mortgage_rate.current_rate_percent !== null
      ? { interestRatePercent: marketData.mortgage_rate.current_rate_percent }
      : {}),
  };
}

/**
 * What to remember of the sample property before real figures overwrite it:
 * the current value of each key about to be seeded. Values already
 * remembered win, so switching between real properties never records one
 * property's figure as the sample's.
 */
export function snapshotBeforeSeeding(current: PropertyAssumptions, seeded: SeededValues, remembered: SeededValues | null): SeededValues {
  const aboutToChange = SEEDED_KEYS.reduce<SeededValues>((picked, key) => (key in seeded ? { ...picked, [key]: current[key] } : picked), {});
  return { ...aboutToChange, ...(remembered ?? {}) };
}

/** The assumptions with every real-property figure put back to what the sample property had. */
export function restoreSampleAssumptions(current: PropertyAssumptions, snapshot: SeededValues | null): PropertyAssumptions {
  return snapshot ? { ...current, ...snapshot } : current;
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
      daysOnMarket: c.days_on_market ?? 0,
      distanceMiles: c.distance_miles ?? 0,
      saleDate: c.listed_date ?? "",
      included: true,
    }));
}

export interface ConnectedPropertyValue {
  propertyId: string | null;
  property: Property | undefined;
  marketData: PropertyMarketData | undefined;
  isConnecting: boolean;
  isSyncing: boolean;
  /** The sync failed, or the connected property could not be loaded at all (see loadError). */
  syncFailed: boolean;
  connectError: string | null;
  /** Why the connected property could not be loaded (backend unreachable, removed, signed out), else null. */
  loadError: string | null;
  /** Why the synced property's market data could not be loaded, else null. */
  marketDataError: string | null;
  /** A request for the connected property is in flight and nothing has loaded yet (first load or a retry). */
  isLoadingProperty: boolean;
  /** The sync has been pending longer than the polling window; polling has stopped until retryLoad. */
  isSyncStalled: boolean;
  /** Ask the backend for the connected property (and its market data) again. */
  retryLoad: () => void;
  connect: (input: CreatePropertyInput) => Promise<void>;
  /** Make an already-saved property the one the workspace analyses. */
  open: (propertyId: string) => void;
  /** Return to the sample property, with the real property's figures taken back out of the assumptions. */
  disconnect: () => void;
}

/** The typed-in numbers and what is derived from them. Changes on every edit. */
export interface AssumptionsModelValue {
  assumptions: PropertyAssumptions;
  setAssumption: (key: AssumptionKey, value: number) => void;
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

type SetAssumptions = Dispatch<SetStateAction<PropertyAssumptions>>;

/** The shared numbers, read from this browser after mount and written back once they rest. */
function usePersistedAssumptions(): [PropertyAssumptions, SetAssumptions] {
  const [assumptions, setAssumptions] = useState<PropertyAssumptions>(DEFAULT_ASSUMPTIONS);
  const [loaded, setLoaded] = useState(false);
  const unsavedRef = useRef<PropertyAssumptions | null>(null);

  // Read saved numbers after mount so server and client render the same
  // defaults first (no hydration mismatch).
  useEffect(() => {
    const saved = loadSaved();
    if (saved) setAssumptions(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const flush = () => {
      if (unsavedRef.current === null) return;
      writeStorage(STORAGE_KEY, JSON.stringify(unsavedRef.current));
      unsavedRef.current = null;
    };
    // Closing or leaving the page must not lose the last edits.
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    unsavedRef.current = assumptions;
    const timer = window.setTimeout(() => {
      if (unsavedRef.current === null) return;
      writeStorage(STORAGE_KEY, JSON.stringify(unsavedRef.current));
      unsavedRef.current = null;
    }, PERSIST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [assumptions, loaded]);

  return [assumptions, setAssumptions];
}

export function AssumptionsProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const [assumptions, setAssumptions] = usePersistedAssumptions();
  const [comps, setComps] = useState<CompProperty[]>(SAMPLE_COMPS);

  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const seededForPropertyIdRef = useRef<string | null>(null);
  /** The sample property's own values for the keys a real property has overwritten. */
  const sampleSnapshotRef = useRef<SeededValues | null>(null);
  // Latest values for callbacks that must stay stable between renders.
  const latestRef = useRef({ assumptions, propertyId, getToken });
  useEffect(() => {
    latestRef.current = { assumptions, propertyId, getToken };
  });

  const { property, error: propertyError, isValidating: isValidatingProperty, isSyncStalled, resumePolling } = useProperty(propertyId ?? undefined);
  const isSynced = property?.data_sync_status === "synced";
  const { marketData, error: marketDataLoadError, refresh: refreshMarketData } = usePropertyMarketData(propertyId ?? undefined, isSynced);

  useEffect(() => {
    const savedId = readStorage(PROPERTY_ID_STORAGE_KEY);
    const savedSnapshot = loadSampleSnapshot();
    // A property connected before snapshots existed: its figures may already
    // be in the saved numbers, so the sample defaults are what to go back to.
    const legacySnapshot = SEEDED_KEYS.reduce<SeededValues>((picked, key) => ({ ...picked, [key]: DEFAULT_ASSUMPTIONS[key] }), {});
    sampleSnapshotRef.current = savedSnapshot ?? (savedId ? legacySnapshot : null);
    // Sample comparables are never evidence for a real address.
    if (savedId) setComps([]);
    setPropertyId(savedId);
  }, []);

  // Seed the shared numbers from the real synced property exactly once per
  // connection -- after that, the user's own edits are the source of truth,
  // same as the sample-data flow. What the sample property had is remembered
  // first, so disconnecting can put it back.
  useEffect(() => {
    if (!propertyId || !property || property.data_sync_status !== "synced" || !marketData) return;
    if (seededForPropertyIdRef.current === propertyId) return;
    seededForPropertyIdRef.current = propertyId;

    const seeded = seededValuesFrom(property, marketData);
    const snapshot = snapshotBeforeSeeding(latestRef.current.assumptions, seeded, sampleSnapshotRef.current);
    sampleSnapshotRef.current = snapshot;
    writeStorage(SAMPLE_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    setAssumptions((prev) => ({ ...prev, ...seeded }));

    setComps(toCompProperties(marketData.comparables));
  }, [propertyId, property, marketData, setAssumptions]);

  /** Leave the current property's figures behind: sample comps, and the sample's own seeded values. */
  const clearRealFigures = useCallback(() => {
    const snapshot = sampleSnapshotRef.current;
    seededForPropertyIdRef.current = null;
    setConnectError(null);
    setComps(SAMPLE_COMPS);
    setAssumptions((prev) => restoreSampleAssumptions(prev, snapshot));
  }, [setAssumptions]);

  /**
   * Records that nothing has been seeded yet, so a property that never syncs
   * is not mistaken after a reload for one connected before snapshots existed.
   */
  const markUnseeded = useCallback(() => {
    if (sampleSnapshotRef.current !== null) return;
    sampleSnapshotRef.current = {};
    writeStorage(SAMPLE_SNAPSHOT_STORAGE_KEY, "{}");
  }, []);

  const connect = useCallback(async (input: CreatePropertyInput) => {
    setIsConnecting(true);
    setConnectError(null);
    try {
      const created = await createProperty(latestRef.current.getToken, input);
      if (latestRef.current.propertyId !== null) clearRealFigures();
      seededForPropertyIdRef.current = null;
      markUnseeded();
      setComps([]);
      setPropertyId(created.id);
      writeStorage(PROPERTY_ID_STORAGE_KEY, created.id);
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : "Could not connect that property.");
    } finally {
      setIsConnecting(false);
    }
  }, [clearRealFigures, markUnseeded]);

  const open = useCallback((id: string) => {
    if (id === latestRef.current.propertyId) return;
    clearRealFigures();
    markUnseeded();
    setComps([]);
    setPropertyId(id);
    writeStorage(PROPERTY_ID_STORAGE_KEY, id);
  }, [clearRealFigures, markUnseeded]);

  const disconnect = useCallback(() => {
    clearRealFigures();
    sampleSnapshotRef.current = null;
    setPropertyId(null);
    writeStorage(PROPERTY_ID_STORAGE_KEY, null);
    writeStorage(SAMPLE_SNAPSHOT_STORAGE_KEY, null);
  }, [clearRealFigures]);

  const retryLoad = useCallback(() => {
    // A failure here is not lost: it comes back through the hooks' own error values.
    resumePolling().catch(() => undefined);
    refreshMarketData().catch(() => undefined);
  }, [resumePolling, refreshMarketData]);

  const setAssumption = useCallback((key: AssumptionKey, v: number) => setAssumptions((prev) => ({ ...prev, [key]: v })), [setAssumptions]);
  const resetAssumptions = useCallback(() => setAssumptions(DEFAULT_ASSUMPTIONS), [setAssumptions]);
  const toggleComp = useCallback((id: string) => setComps((prev) => prev.map((c) => (c.id === id ? { ...c, included: !c.included } : c))), []);

  const model = useMemo<AssumptionsModelValue>(() => {
    const financingInputs = toFinancingInputs(assumptions);
    return {
      assumptions,
      setAssumption,
      resetAssumptions,
      financingInputs,
      financing: calculateFinancing(financingInputs),
      capitalInputs: toCapitalInputs(assumptions),
      comps,
      toggleComp,
    };
  }, [assumptions, comps, setAssumption, resetAssumptions, toggleComp]);

  // Only a property that never loaded is a load failure; a failed background
  // re-read of one already on screen keeps showing what was loaded.
  const loadError = propertyId && !property && propertyError ? describeLoadError(propertyError) : null;
  const marketDataError = propertyId && isSynced && !marketData && marketDataLoadError ? describeLoadError(marketDataLoadError) : null;
  const syncStatus = property?.data_sync_status;
  const isLoadingProperty = propertyId !== null && !property && isValidatingProperty;

  const connectedProperty = useMemo<ConnectedPropertyValue>(() => ({
    propertyId,
    property,
    marketData,
    isConnecting,
    isSyncing: syncStatus === "pending",
    syncFailed: syncStatus === "failed" || loadError !== null,
    connectError,
    loadError,
    marketDataError,
    isLoadingProperty,
    isSyncStalled,
    retryLoad,
    connect,
    open,
    disconnect,
  }), [propertyId, property, marketData, isConnecting, syncStatus, connectError, loadError, marketDataError, isLoadingProperty, isSyncStalled, retryLoad, connect, open, disconnect]);

  return (
    <ConnectedPropertyContext.Provider value={connectedProperty}>
      <AssumptionsContext.Provider value={model}>{children}</AssumptionsContext.Provider>
    </ConnectedPropertyContext.Provider>
  );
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
  return useMemo(() => ({ ...model, connectedProperty }), [model, connectedProperty]);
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
          onChange={(v) => setAssumption(key, v)}
        />
      ))}
    </div>
  );
}
