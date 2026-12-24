"use client";

/**
 * components/dashboard/advisor/useAdvisorContext.ts
 *
 * Gathers what the advisor may read about the open home from the hooks the
 * other views already use. It adds no request of its own: rent, listings
 * and valuations are the ones Rental and Valuation show. Nothing is
 * written, except that usePreviousValuation remembers a real valuation as
 * it does on the property page.
 */

import { useEffect, useMemo, useState } from "react";
import { hasPlanChoices, readKitchenPlan, type KitchenPlan } from "../../../lib/kitchenRenovation/planStorage";
import { DEFAULT_PLAN_SETTINGS, defaultPlanProjects, readPlan, readPlanSettings, type PlanProject } from "../../../lib/renovationPlan";
import { summarizeRentalComps } from "../../../lib/rentalAnalytics";
import type { AdvisorContext, HomeKind } from "../../../lib/advisor/types";
import { ASSUMPTION_FIELDS, useAssumptions } from "../AssumptionsContext";
import type { DashboardTier } from "../PremiumDashboard";
import { useDebouncedValue } from "../useDebouncedValue";
import { browserStore } from "../usePersistedAssumptions";
import { usePreviousValuation } from "../usePreviousValuation";
import { useInvestmentMetricsSource, useMarketDataSource, useMarketIntelligenceSource, useRelevanceContext } from "../usePropertyData";
import { useWorkspaceMetrics } from "../useWorkspaceMetrics";
import { useOpenProperty } from "../workspace/useOpenProperty";

const YEARS_CEILING = 40;
const RATE_CEILING = 30;
const LIMITS: AdvisorContext["limits"] = {
  years: { min: ASSUMPTION_FIELDS.holdingYears.min, max: ASSUMPTION_FIELDS.holdingYears.max ?? YEARS_CEILING },
  rate: { min: ASSUMPTION_FIELDS.interestRatePercent.min, max: ASSUMPTION_FIELDS.interestRatePercent.max ?? RATE_CEILING },
};

interface StoredPlans {
  propertyId: string | null;
  kitchenPlan: KitchenPlan | null;
  projects: PlanProject[];
  monthsOfWork: number;
}

const NO_PLANS: Omit<StoredPlans, "propertyId"> = { kitchenPlan: null, projects: defaultPlanProjects(), monthsOfWork: DEFAULT_PLAN_SETTINGS.monthsOfWork };

/** The plans saved for the open home. Held with its id, so another home's are never used while this one's load. */
function useStoredPlans(propertyId: string | null): Omit<StoredPlans, "propertyId"> {
  const [stored, setStored] = useState<StoredPlans | null>(null);
  useEffect(() => {
    const load = () => {
      const plan = readKitchenPlan(browserStore, propertyId);
      setStored({
        propertyId,
        kitchenPlan: hasPlanChoices(plan) ? plan : null,
        projects: readPlan(browserStore, propertyId),
        monthsOfWork: readPlanSettings(browserStore, propertyId).monthsOfWork,
      });
    };
    load();
    // Another tab may have the plan open.
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [propertyId]);
  return stored !== null && stored.propertyId === propertyId ? stored : NO_PLANS;
}

/** What is known about the rent: the estimate for this address and the rents advertised near it. */
function useRentEvidence() {
  const { assumptions, connectedProperty } = useAssumptions();
  // The same request Rental makes, down to the delay, so it is answered from the cache.
  const metrics = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  const market = useMarketIntelligenceSource();
  const listings = market.data?.rental_comparables;
  const { livingAreaSqft } = assumptions;
  const rentListings = useMemo(() => (listings ? summarizeRentalComps(listings, livingAreaSqft) : null), [listings, livingAreaSqft]);
  const data = metrics.data;
  // The home's own estimate is there even when the measures around it could not be worked out.
  const ownEstimate = connectedProperty.rentEstimate;
  const rentEstimate = useMemo(() => {
    if (data && data.monthly_rent_used > 0) return { value: data.monthly_rent_used, asOf: data.rent_estimate_as_of, confidence: data.rent_estimate_confidence };
    return ownEstimate === null ? null : { ...ownEstimate, confidence: null };
  }, [data, ownEstimate]);
  return { rentEstimate, rentListings, isLoading: metrics.isLoading || market.isLoading };
}

export function useAdvisorContext(tier: DashboardTier): AdvisorContext {
  const { assumptions, connectedProperty } = useAssumptions();
  const { id, ownRecord } = useOpenProperty();
  const { rentEstimate, rentListings, isLoading: isRentLoading } = useRentEvidence();
  const isOwn = ownRecord !== null;
  // The sample estimate must not count as a check on a home of the user's.
  const metrics = useWorkspaceMetrics({ rentEstimate: isOwn ? null : rentEstimate?.value ?? null });
  const { evidence, assessment, verdictChanges, missingInformation } = metrics;
  const comparison = usePreviousValuation(evidence);
  const market = useMarketDataSource();
  const relevance = useRelevanceContext();
  const plans = useStoredPlans(id);

  const { marketData, property, propertyId, loadError, marketDataError } = connectedProperty;
  const kind: HomeKind = isOwn ? "own" : evidence.status;
  const isSynced = kind === "synced";
  const isLoading = propertyId !== null && (market.isLoading || isRentLoading);

  return useMemo<AdvisorContext>(() => ({
    kind,
    tier,
    assumptions,
    confirmed: ownRecord?.confirmed ?? [],
    live: isSynced ? { homeValue: marketData?.current_avm_value, monthlyRent: connectedProperty.rentEstimate?.value, interestRatePercent: marketData?.mortgage_rate.current_rate_percent, livingAreaSqft: property?.living_area_sqft } : {},
    limits: LIMITS,
    evidence: { ...evidence, compCount: evidence.compRange?.count ?? 0 },
    isLoading,
    loadError: loadError ?? marketDataError,
    comparison,
    purchasePrice: ownRecord?.purchasePrice ?? null,
    rentEstimate,
    rentListings,
    listings: market.data?.comparables ?? [],
    relevance: { subject: relevance.subject, today: relevance.today, similarityLabel: relevance.options?.similarityLabel },
    assessment,
    verdictChanges,
    missing: missingInformation,
    kitchenPlan: plans.kitchenPlan,
    renovationProjects: plans.projects,
    renovationMonths: plans.monthsOfWork,
  }), [kind, tier, assumptions, isSynced, marketData, property, evidence, isLoading, loadError, marketDataError, comparison, ownRecord, connectedProperty.rentEstimate, rentEstimate, rentListings, market.data, relevance, assessment, verdictChanges, missingInformation, plans]);
}
