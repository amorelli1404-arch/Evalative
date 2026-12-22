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
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  type CreatePropertyInput,
  type ComparableSale,
  type Property,
  type PropertyMarketData,
  createProperty,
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
import { NumberField, explainFailure } from "./ui";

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

function loadSaved(): PropertyAssumptions | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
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

function loadSavedPropertyId(): string | null {
  try {
    return window.localStorage.getItem(PROPERTY_ID_STORAGE_KEY);
  } catch {
    return null;
  }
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
  syncFailed: boolean;
  connectError: string | null;
  connect: (input: CreatePropertyInput) => Promise<void>;
  /** Make an already-saved property the one the workspace analyses. */
  open: (propertyId: string) => void;
  disconnect: () => void;
}

interface AssumptionsValue {
  assumptions: PropertyAssumptions;
  setAssumption: (key: AssumptionKey, value: number) => void;
  resetAssumptions: () => void;
  financingInputs: FinancingInputs;
  financing: FinancingOutput;
  capitalInputs: CapitalDecisionInputs;
  comps: CompProperty[];
  toggleComp: (id: string) => void;
  connectedProperty: ConnectedPropertyValue;
}

const AssumptionsContext = createContext<AssumptionsValue | null>(null);

export function AssumptionsProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const [assumptions, setAssumptions] = useState<PropertyAssumptions>(DEFAULT_ASSUMPTIONS);
  const [loaded, setLoaded] = useState(false);
  const [comps, setComps] = useState<CompProperty[]>(SAMPLE_COMPS);

  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const seededForPropertyIdRef = useRef<string | null>(null);

  const { property } = useProperty(propertyId ?? undefined);
  const isSynced = property?.data_sync_status === "synced";
  const { marketData } = usePropertyMarketData(propertyId ?? undefined, isSynced);

  // Read saved numbers after mount so server and client render the same
  // defaults first (no hydration mismatch).
  useEffect(() => {
    const saved = loadSaved();
    if (saved) setAssumptions(saved);
    setPropertyId(loadSavedPropertyId());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(assumptions));
    } catch {
      // Storage blocked (private window etc.) -- the dashboard still works, it just won't remember.
    }
  }, [assumptions, loaded]);

  // Seed the shared numbers from the real synced property exactly once per
  // connection -- after that, the user's own edits are the source of truth,
  // same as the sample-data flow.
  useEffect(() => {
    if (!propertyId || !property || property.data_sync_status !== "synced" || !marketData) return;
    if (seededForPropertyIdRef.current === propertyId) return;
    seededForPropertyIdRef.current = propertyId;

    setAssumptions((prev) => ({
      ...prev,
      ...(marketData.current_avm_value !== null ? { homeValue: marketData.current_avm_value } : {}),
      ...(property.living_area_sqft !== null ? { livingAreaSqft: property.living_area_sqft } : {}),
      ...(marketData.mortgage_rate.current_rate_percent !== null
        ? { interestRatePercent: marketData.mortgage_rate.current_rate_percent }
        : {}),
    }));

    const realComps = toCompProperties(marketData.comparables);
    if (realComps.length > 0) setComps(realComps);
  }, [propertyId, property, marketData]);

  const connect = async (input: CreatePropertyInput) => {
    setIsConnecting(true);
    setConnectError(null);
    try {
      const created = await createProperty(getToken, input);
      seededForPropertyIdRef.current = null;
      setPropertyId(created.id);
      try {
        window.localStorage.setItem(PROPERTY_ID_STORAGE_KEY, created.id);
      } catch {
        // Storage blocked -- the connection still works for this session.
      }
    } catch (err) {
      setConnectError(explainFailure(err, "Could not connect that property."));
    } finally {
      setIsConnecting(false);
    }
  };

  const open = (id: string) => {
    if (id === propertyId) return;
    seededForPropertyIdRef.current = null;
    setConnectError(null);
    setComps(SAMPLE_COMPS);
    setPropertyId(id);
    try {
      window.localStorage.setItem(PROPERTY_ID_STORAGE_KEY, id);
    } catch {
      // Storage blocked -- the switch still works for this session.
    }
  };

  const disconnect = () => {
    setPropertyId(null);
    setConnectError(null);
    seededForPropertyIdRef.current = null;
    setComps(SAMPLE_COMPS);
    try {
      window.localStorage.removeItem(PROPERTY_ID_STORAGE_KEY);
    } catch {
      // Storage blocked -- disconnecting still works for this session.
    }
  };

  const value = useMemo<AssumptionsValue>(() => {
    const financingInputs = toFinancingInputs(assumptions);
    return {
      assumptions,
      setAssumption: (key, v) => setAssumptions((prev) => ({ ...prev, [key]: v })),
      resetAssumptions: () => setAssumptions(DEFAULT_ASSUMPTIONS),
      financingInputs,
      financing: calculateFinancing(financingInputs),
      capitalInputs: toCapitalInputs(assumptions),
      comps,
      toggleComp: (id) => setComps((prev) => prev.map((c) => (c.id === id ? { ...c, included: !c.included } : c))),
      connectedProperty: {
        propertyId,
        property,
        marketData,
        isConnecting,
        isSyncing: property?.data_sync_status === "pending",
        syncFailed: property?.data_sync_status === "failed",
        connectError,
        connect,
        open,
        disconnect,
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect/open/disconnect close over stable setters and propertyId (listed)
  }, [assumptions, comps, propertyId, property, marketData, isConnecting, connectError]);

  return <AssumptionsContext.Provider value={value}>{children}</AssumptionsContext.Provider>;
}

export function useAssumptions(): AssumptionsValue {
  const ctx = useContext(AssumptionsContext);
  if (!ctx) throw new Error("useAssumptions must be used inside <AssumptionsProvider>");
  return ctx;
}

/** Editable inputs for any subset of the shared assumptions. */
export function AssumptionFields({ keys, className = "grid grid-cols-2 gap-4" }: { keys: AssumptionKey[]; className?: string }) {
  const { assumptions, setAssumption } = useAssumptions();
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
