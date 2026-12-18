"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY, SENTIMENT_STYLE, type VerdictSentiment } from "../../lib/design-tokens";
import type { CreatePropertyInput } from "../../lib/api/client";
import {
  INVESTMENT_VERDICT_LABEL,
  PROJECT_TYPES,
  calculateInvestmentVerdict,
  calculateProjectROI,
  calculateRentVsBuy,
  calculateScenarioOutcome,
  calculateSellVsRent,
  recalculateEstimateFromComps,
  type InvestmentVerdict,
  type VerdictOutcome,
} from "../../lib/premiumTypes";
import { ASSUMPTION_GROUPS, AssumptionFields, useAssumptions, type ConnectedPropertyValue } from "./AssumptionsContext";
import { Eyebrow, Meter, Panel, SectionTitle, formatCurrency, formatSignedCurrency } from "./ui";
import type { PanelProps, TabKey } from "./PremiumDashboard";

const SCENARIO_SENTIMENT: Record<VerdictOutcome, VerdictSentiment> = {
  rent_out: "favorable",
  renovate_now: "favorable",
  hold: "caution",
  wait: "caution",
  sell_now: "unfavorable",
};

const INVESTMENT_VERDICT_SENTIMENT: Record<InvestmentVerdict, VerdictSentiment> = {
  strong_buy: "favorable",
  buy: "favorable",
  fair_value: "neutral",
  overpriced: "caution",
  avoid: "unfavorable",
};

/**
 * The headline "should I buy this" read, built only from numbers the rest
 * of the dashboard already fetches or computes: the real AVM value (when a
 * property is connected and synced) or else the comps-based estimate, both
 * already used elsewhere on this tab -- never a separate valuation of its
 * own. See calculateInvestmentVerdict's doc comment for why it's price-delta
 * first rather than a multi-factor score.
 */
function InvestmentVerdictBand({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const avmValue = isSynced ? connectedProperty.marketData?.current_avm_value ?? null : null;
  const avmConfidence = isSynced ? connectedProperty.marketData?.current_avm_confidence ?? null : null;
  const compsValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const usingRealAvm = avmValue !== null;
  const estimatedValue = usingRealAvm ? avmValue : compsValue;
  const confidence = usingRealAvm ? avmConfidence : null;

  const result = calculateInvestmentVerdict(assumptions.homeValue, estimatedValue, confidence);
  const tone = SENTIMENT_STYLE[INVESTMENT_VERDICT_SENTIMENT[result.verdict]];
  const includedComps = comps.filter((c) => c.included).length;

  const sourceLabel = usingRealAvm
    ? "Based on this property's real automated valuation (RentCast)."
    : estimatedValue !== null
      ? `Based on ${includedComps} comparable sale${includedComps === 1 ? "" : "s"}${
          connectedProperty.propertyId ? " -- no automated valuation available yet for this property." : " of sample data -- connect a real property for a real valuation."
        }`
      : "Add at least one comparable sale, or connect a real property, to see a verdict.";

  return (
    <button
      onClick={() => onNavigate(usingRealAvm ? "valuation" : "cma")}
      className="w-full text-left rounded-sm border p-6 flex flex-col gap-3 transition-shadow hover:shadow-sm"
      style={{ borderColor: COLORS.hairline, borderLeft: `4px solid ${tone.fg}`, backgroundColor: "white" }}
    >
      <Eyebrow>Investment verdict</Eyebrow>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="text-3xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 700, color: tone.fg }}>
          {INVESTMENT_VERDICT_LABEL[result.verdict]}
        </span>
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
          {formatCurrency(assumptions.homeValue)} asking · {estimatedValue !== null ? formatCurrency(estimatedValue) : "—"} estimated
        </span>
      </div>
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{result.explanation}</p>
      {confidence !== null && (
        <div className="flex items-center gap-3 max-w-xs">
          <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Confidence
          </span>
          <div className="flex-1">
            <Meter percent={confidence * 100} thin />
          </div>
          <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
            {Math.round(confidence * 100)}%
          </span>
        </div>
      )}
      <p className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {sourceLabel}
      </p>
    </button>
  );
}

interface Summary {
  title: string;
  headline: string;
  detail: string;
  sentiment: VerdictSentiment;
  tab: TabKey;
  locked?: boolean;
}

const US_STATE_PATTERN = /^[A-Za-z]{2}$/;
const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

function ConnectPropertyCard({ connectedProperty }: { connectedProperty: ConnectedPropertyValue }) {
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { propertyId, property, isConnecting, isSyncing, syncFailed, connectError, connect, disconnect } = connectedProperty;

  const inputClass = "w-full px-3 py-2 text-sm rounded-sm border";
  const inputStyle = { borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body };

  if (propertyId && property) {
    const address = `${property.address_line1}, ${property.city}, ${property.state} ${property.zip_code}`;
    return (
      <Panel tone={isSynced(property) ? "gold" : "plain"}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Eyebrow>Connected property</Eyebrow>
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {address}
            </p>
            <p className="text-xs mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {isSyncing && "Syncing live home value, square footage, comps and today's mortgage rate — this can take a minute."}
              {syncFailed && "We couldn't sync live data for this address. You can retry with a different address, or keep using the manual numbers below."}
              {isSynced(property) && "Live home value, square footage, comparable sales and today's mortgage rate are seeded below. Edit any number and it's yours from here on."}
            </p>
          </div>
          <button
            onClick={disconnect}
            className="no-print text-xs underline whitespace-nowrap"
            style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
          >
            Disconnect
          </button>
        </div>
      </Panel>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressLine1.trim() || !city.trim()) {
      setFormError("Enter a street address and city.");
      return;
    }
    if (!US_STATE_PATTERN.test(state.trim())) {
      setFormError("State should be a 2-letter code, e.g. CA.");
      return;
    }
    if (!ZIP_PATTERN.test(zipCode.trim())) {
      setFormError("Enter a valid ZIP code.");
      return;
    }
    setFormError(null);
    const input: CreatePropertyInput = {
      address_line1: addressLine1.trim(),
      city: city.trim(),
      state: state.trim().toUpperCase(),
      zip_code: zipCode.trim(),
    };
    void connect(input);
  };

  return (
    <Panel>
      <Eyebrow className="mb-1">Connect your real property</Eyebrow>
      <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Enter your address to sync real home value, square footage, comparable sales and today's mortgage rate.
        Everything below still works on sample numbers if you skip this.
      </p>
      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-3">
        <input
          value={addressLine1}
          onChange={(e) => setAddressLine1(e.target.value)}
          placeholder="Street address"
          className={`${inputClass} sm:col-span-2`}
          style={inputStyle}
        />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className={inputClass} style={inputStyle} />
        <div className="grid grid-cols-2 gap-3">
          <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" maxLength={2} className={inputClass} style={inputStyle} />
          <input value={zipCode} onChange={(e) => setZipCode(e.target.value)} placeholder="ZIP" className={inputClass} style={inputStyle} />
        </div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button
            type="submit"
            disabled={isConnecting}
            className="px-5 py-2 rounded-sm text-sm font-medium disabled:opacity-60"
            style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: "#FFFFFF" }}
          >
            {isConnecting ? "Connecting…" : "Connect property"}
          </button>
          {(formError || connectError) && (
            <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
              {formError || connectError}
            </span>
          )}
        </div>
      </form>
    </Panel>
  );
}

function isSynced(property: { data_sync_status: string }): boolean {
  return property.data_sync_status === "synced";
}

function SummaryCard({ summary, onNavigate }: { summary: Summary; onNavigate: (tab: TabKey) => void }) {
  const tone = SENTIMENT_STYLE[summary.sentiment];
  return (
    <button
      onClick={() => onNavigate(summary.tab)}
      disabled={summary.locked}
      className="text-left rounded-sm border p-5 flex flex-col transition-shadow hover:shadow-sm disabled:cursor-default"
      style={{ borderColor: COLORS.hairline, borderLeft: `3px solid ${tone.fg}`, backgroundColor: "white" }}
    >
      <Eyebrow>{summary.title}</Eyebrow>
      <span className="text-xl mb-2" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: tone.fg }}>
        {summary.headline}
      </span>
      <span className="text-sm leading-relaxed flex-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        {summary.detail}
      </span>
      {!summary.locked && (
        <span className="no-print text-xs mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          See the details →
        </span>
      )}
    </button>
  );
}

export default function DashboardOverview({ tier, onNavigate }: PanelProps) {
  const { assumptions, financing, financingInputs, capitalInputs, comps, resetAssumptions, connectedProperty } = useAssumptions();

  const cashFlow = financing.monthlyRentalYield;
  const compsValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const scenario = calculateScenarioOutcome(
    { interestRateDeltaPercent: 0, holdingPeriodYears: assumptions.holdingYears, marketAdjustmentPercent: 0, occupancyRatePercent: 95 },
    financingInputs
  );
  const bestProject = PROJECT_TYPES.map((type) => calculateProjectROI(type)).sort((a, b) => b.roiPercent - a.roiPercent)[0];

  const summaries: Summary[] = [
    {
      title: "Monthly cash flow if rented",
      headline: `${formatSignedCurrency(cashFlow)}/mo`,
      detail: `Rent of ${formatCurrency(assumptions.monthlyRent)} against ${formatCurrency(financing.totalMonthlyCost)} of mortgage, tax, insurance, HOA and upkeep.`,
      sentiment: cashFlow >= 0 ? "favorable" : "unfavorable",
      tab: "financial",
    },
    {
      title: "Value from comparable sales",
      headline: compsValue !== null ? formatCurrency(compsValue) : "No comps selected",
      detail:
        compsValue !== null
          ? `Your entered value of ${formatCurrency(assumptions.homeValue)} is ${Math.abs(Math.round(((assumptions.homeValue - compsValue) / compsValue) * 100))}% ${assumptions.homeValue >= compsValue ? "above" : "below"} what nearby sales suggest.`
          : "Include at least one comparable sale to get an estimate.",
      sentiment: "neutral",
      tab: "cma",
    },
    {
      title: "Hold, rent or sell (today's market)",
      headline: scenario.verdictLabel,
      detail: `At 95% occupancy and today's rate, the property nets ${formatSignedCurrency(scenario.projectedMonthlyNet)}/mo. Stress-test it in the What-If Builder.`,
      sentiment: SCENARIO_SENTIMENT[scenario.verdict],
      tab: "scenario",
    },
    {
      title: "Best-returning renovation",
      headline: `${bestProject.label}: ${bestProject.roiPercent}%`,
      detail: `Recoups about ${formatCurrency(bestProject.valueAdded)} of a ${formatCurrency(bestProject.costEstimate)} national-average cost.`,
      sentiment: bestProject.roiPercent >= 100 ? "favorable" : "caution",
      tab: tier === "max" ? "dynamic_renovation" : "financial",
    },
  ];

  if (tier === "max") {
    const rentVsBuy = calculateRentVsBuy(capitalInputs);
    const sellVsRent = calculateSellVsRent(capitalInputs);
    summaries.push(
      {
        title: `Rent vs. buy · ${rentVsBuy.confidenceScore}% confidence`,
        headline: rentVsBuy.recommendedAction,
        detail: rentVsBuy.reasoning,
        sentiment: rentVsBuy.recommendedAction === "Buy" ? "favorable" : "caution",
        tab: "capital_decision",
      },
      {
        title: `Sell vs. rent it out · ${sellVsRent.confidenceScore}% confidence`,
        headline: sellVsRent.recommendedAction,
        detail: sellVsRent.reasoning,
        sentiment: sellVsRent.recommendedAction === "Rent it out" ? "favorable" : "caution",
        tab: "capital_decision",
      }
    );
  } else {
    summaries.push({
      title: "Rent vs. buy · Sell vs. rent",
      headline: "Available on Max",
      detail: "Confidence-scored verdicts on your two biggest capital decisions, from these same numbers.",
      sentiment: "neutral",
      tab: "overview",
      locked: true,
    });
  }

  return (
    <div className="flex flex-col gap-10">
      <div>
        <ConnectPropertyCard connectedProperty={connectedProperty} />
      </div>

      <InvestmentVerdictBand onNavigate={onNavigate} />

      <div>
        <SectionTitle>Where you stand</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {summaries.map((s) => (
            <SummaryCard key={s.title} summary={s} onNavigate={onNavigate} />
          ))}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <SectionTitle className="">Your property&apos;s numbers</SectionTitle>
          <button
            onClick={resetAssumptions}
            className="no-print text-xs underline"
            style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
          >
            Reset to sample numbers
          </button>
        </div>
        <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Change anything here and every verdict above, and every tab, updates. Your numbers are saved in this browser.
        </p>
        <div className="grid md:grid-cols-3 gap-8">
          {ASSUMPTION_GROUPS.map((group) => (
            <div key={group.title}>
              <Eyebrow className="mb-3">{group.title}</Eyebrow>
              <AssumptionFields keys={group.keys} className="grid grid-cols-1 gap-3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
