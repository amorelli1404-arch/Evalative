"use client";

/**
 * components/dashboard/RentalAnalysis.tsx
 *
 * Rental Analysis section. Sourced market information (RentCast's rent
 * estimate for this address, its rental comparables and the recorded rent
 * history, with the advertised rents drawn as a distribution) is kept visibly separate from modelled figures (the user's own
 * rent assumption and the short-let comparison). With no property connected
 * the sourced half shows labelled demo data, which can never be copied into
 * the user's model.
 */

import type { MarketIntelligence, RentalComparable } from "../../lib/api/client";
import { explainComparable } from "../../lib/comparableRelevance";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { summarizeRentalComps } from "../../lib/rentalAnalytics";
import { formatPercent } from "../../lib/chartScale";
import { useAssumptions } from "./AssumptionsContext";
import { RentalTrendPanel } from "./MarketIntelligence";
import RentalStrategyComparison from "./RentalStrategyComparison";
import RentDistribution from "./RentDistribution";
import SourcedContent from "./SourcedContent";
import { DataTag, SourceLine } from "./states";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource, useMarketIntelligenceSource, useRelevanceContext } from "./usePropertyData";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { Eyebrow, Figure, PrimaryButton, TextAction, formatCurrency } from "./ui";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import YieldLadder from "./YieldLadder";
import type { PanelProps } from "./PremiumDashboard";

function formatDate(value: string | null): string {
  if (!value) return "unknown date";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function SourcedFigure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="py-5 pr-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <Figure size="md">{value}</Figure>
      <p className="mt-1.5 text-[11px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</p>
    </div>
  );
}

function RentalCompsTable({ comps, subjectBeds, isDemo }: { comps: RentalComparable[]; subjectBeds: number | null; isDemo: boolean }) {
  const relevance = useRelevanceContext();
  if (comps.length === 0) {
    return <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>RentCast returned no rental comparables for this address.</p>;
  }
  const headers = ["Address", "Rent", "$/sq ft/mo", "Beds · baths", "Size", "Distance", "Similarity"];
  return (
    <div className="overflow-x-auto" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={h} className={`py-2.5 pr-4 text-[11px] uppercase font-medium ${i === 0 ? "text-left" : "text-right"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.06em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comps.map((c, i) => {
            const perSqft = c.listing_rent !== null && c.square_footage ? c.listing_rent / c.square_footage : null;
            const bedsMatch = subjectBeds !== null && c.bedrooms === subjectBeds;
            const similarity = c.correlation === null ? "—" : `${Math.round(c.correlation <= 1 ? c.correlation * 100 : c.correlation)}%`;
            return (
              <tr key={`${c.formatted_address}-${i}`} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                <td className="py-3 pr-4" style={{ color: COLORS.ink, minWidth: 220 }}>
                  {c.formatted_address}
                  <span className="block text-[11px] leading-snug mt-0.5" style={{ color: COLORS.inkMuted }}>
                    {explainComparable(c, relevance.subject, relevance.today, relevance.options).summary}
                  </span>
                </td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{c.listing_rent !== null ? formatCurrency(c.listing_rent) : "—"}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{perSqft !== null ? `$${perSqft.toFixed(2)}` : "—"}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: bedsMatch ? COLORS.moss : COLORS.inkMuted }}>
                  {c.bedrooms ?? "—"} · {c.bathrooms ?? "—"}
                </td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{c.square_footage ? `${c.square_footage.toLocaleString("en-US")} sq ft` : "—"}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{c.distance_miles !== null ? `${c.distance_miles.toFixed(1)} mi` : "—"}</td>
                <td className="py-3 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{similarity}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-3">
        <SourceLine
          source="RentCast rental listings"
          limitation="These are advertised rents, not signed leases. Bedroom counts in green match this property"
          isDemo={isDemo}
        />
      </div>
    </div>
  );
}

function RentEvidence({ marketIntelligence, isDemo }: { marketIntelligence: MarketIntelligence; isDemo: boolean }) {
  const { assumptions, setAssumption, connectedProperty } = useAssumptions();
  const rentMetrics = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  const metrics = rentMetrics.data;

  const summary = summarizeRentalComps(marketIntelligence.rental_comparables, assumptions.livingAreaSqft);
  const rentEstimate = metrics?.monthly_rent_used ?? null;
  const confidence = metrics?.rent_estimate_confidence ?? null;

  return (
    <div className="flex flex-col gap-12">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4">
        <SourcedFigure
          label={isDemo ? "Rent estimate" : "RentCast rent estimate"}
          value={rentEstimate !== null ? `${formatCurrency(rentEstimate)}/mo` : "Not yet"}
          note={
            rentEstimate !== null
              ? `As of ${formatDate(metrics?.rent_estimate_as_of ?? null)}${confidence !== null ? ` · ${Math.round(confidence * 100)}% confidence` : ""}.`
              : rentMetrics.error ? "No rent estimate has synced for this address yet." : rentMetrics.isLoading ? "Loading…" : "Not available with no cash invested."
          }
        />
        <SourcedFigure
          label="Comparable rents"
          value={summary ? `${formatCurrency(summary.lowRent)}–${formatCurrency(summary.highRent)}` : "None"}
          note={summary ? `Median ${formatCurrency(summary.medianRent)} across ${summary.count} listing${summary.count === 1 ? "" : "s"}.` : "No rental listings returned."}
        />
        <SourcedFigure
          label="Rent per sq ft"
          value={summary?.medianRentPerSqft != null ? `$${summary.medianRentPerSqft.toFixed(2)}/mo` : "—"}
          note="Median of listings that report their size."
        />
        <SourcedFigure
          label="Implied for this home"
          value={summary?.impliedRent != null ? `${formatCurrency(summary.impliedRent)}/mo` : "—"}
          note={`Median rent per sq ft × ${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.`}
        />
      </div>

      {!isDemo && rentEstimate !== null && Math.round(rentEstimate) !== Math.round(assumptions.monthlyRent) && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 px-5" style={{ backgroundColor: COLORS.raised, borderLeft: `2px solid ${COLORS.accent}` }}>
          <p className="text-sm flex-1 min-w-[16rem]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            Your model assumes {formatCurrency(assumptions.monthlyRent)}/mo — {assumptions.monthlyRent > rentEstimate ? "above" : "below"} RentCast&apos;s estimate by{" "}
            {formatCurrency(Math.abs(assumptions.monthlyRent - rentEstimate))}.
          </p>
          <PrimaryButton onClick={() => setAssumption("monthlyRent", Math.round(rentEstimate))}>Use {formatCurrency(rentEstimate)} in my model</PrimaryButton>
        </div>
      )}

      <section aria-label="Spread of advertised rents">
        <Eyebrow className="mb-4">Where this home&apos;s rent sits among the listings</Eyebrow>
        <RentDistribution comps={marketIntelligence.rental_comparables} rentAssumption={assumptions.monthlyRent} rentEstimate={rentEstimate} isDemo={isDemo} />
      </section>

      <section>
        <Eyebrow className="mb-4">Rental comparables · {marketIntelligence.rental_comparables.length}</Eyebrow>
        <RentalCompsTable comps={marketIntelligence.rental_comparables} subjectBeds={isDemo ? DEMO_SUBJECT.bedrooms : connectedProperty.property?.bedrooms ?? null} isDemo={isDemo} />
      </section>

      <section className="grid lg:grid-cols-2 gap-10">
        <RentalTrendPanel trend={marketIntelligence.rental_trend} isDemo={isDemo} />
        <div>
          <Eyebrow>Seasonal patterns & occupancy</Eyebrow>
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Not available. Evalative has no occupancy or seasonal booking data source yet, so it doesn&apos;t estimate them.
            Vacancy in your model is your own assumption.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function RentalAnalysis({ onNavigate }: PanelProps) {
  const metrics = useWorkspaceMetrics();
  const { assumptions } = useAssumptions();
  const { yields } = metrics;
  const rentalEvidence = useMarketIntelligenceSource();

  return (
    <div className="flex flex-col gap-16">
      <header className="grid lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7">
          <Eyebrow>Rental analysis</Eyebrow>
          <h2 style={{ ...TYPE.viewTitle, color: COLORS.ink }}>
            What will it rent for, and which way should it be let?
          </h2>
        </div>
        <div className="lg:col-span-5 grid grid-cols-2 gap-6">
          <div>
            <Eyebrow className="mb-1">Gross yield</Eyebrow>
            <Figure size="md">{yields.grossYieldPercent.toFixed(1)}%</Figure>
          </div>
          <div>
            <Eyebrow className="mb-1">Net yield</Eyebrow>
            <Figure size="md">{formatPercent(yields.netYieldPercent)}</Figure>
          </div>
          <p className="col-span-2 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Modelled on {formatCurrency(assumptions.monthlyRent)}/mo. Gross is before any cost; net is after vacancy, management and running
            costs, on the total acquisition cost.{" "}
            <TextAction onClick={() => onNavigate("financial")}>Adjust in Investment</TextAction>
          </p>
        </div>
      </header>

      <section aria-labelledby="yield-ladder-title">
        <div className="flex items-baseline gap-3 mb-2">
          <Eyebrow className="mb-0">Yield breakdown</Eyebrow>
          <span className="text-[11px] uppercase" style={{ color: COLORS.ochre, fontFamily: FONT_FAMILY.body, letterSpacing: "0.08em" }}>Modelled</span>
        </div>
        <h3 id="yield-ladder-title" className="mb-6" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>
          Where the rent goes before it reaches you.
        </h3>
        <YieldLadder metrics={metrics} />
      </section>

      <section aria-label="Market rent evidence">
        <div className="flex items-baseline gap-3 mb-2">
          <Eyebrow className="mb-0">Market evidence</Eyebrow>
          {rentalEvidence.source !== "none" && <DataTag kind={rentalEvidence.isDemo ? "Demo data" : "Sourced"} />}
        </div>
        <SourcedContent sourced={rentalEvidence} subject="rental evidence" onNavigate={onNavigate}>
          {(evidence, isDemo) => <RentEvidence marketIntelligence={evidence} isDemo={isDemo} />}
        </SourcedContent>
      </section>

      <section aria-label="Rental strategy comparison" style={{ borderTop: `1px solid ${COLORS.hairline}` }} className="pt-10">
        <div className="flex items-baseline gap-3 mb-6">
          <Eyebrow className="mb-0">Long-term vs short-term let</Eyebrow>
          <span className="text-[11px] uppercase" style={{ color: COLORS.ochre, fontFamily: FONT_FAMILY.body, letterSpacing: "0.08em" }}>Modelled</span>
        </div>
        <RentalStrategyComparison metrics={metrics} />
      </section>
    </div>
  );
}
