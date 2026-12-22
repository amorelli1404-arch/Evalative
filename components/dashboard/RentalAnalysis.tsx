"use client";

/**
 * components/dashboard/RentalAnalysis.tsx
 *
 * Rental Analysis section. Sourced market information (RentCast's rent
 * estimate for this address, its rental comparables and the recorded rent
 * history) is kept visibly separate from modelled figures (the user's own
 * rent assumption and the short-term comparison). Without a synced property
 * the sourced half says so instead of showing sample rents.
 */

import type { RentalComparable } from "../../lib/api/client";
import { useInvestmentMetrics, useMarketIntelligence } from "../../lib/api/hooks";
import { summarizeRentalComps } from "../../lib/rentalAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { RentalTrendPanel } from "./MarketIntelligence";
import RentalStrategyComparison from "./RentalStrategyComparison";
import { COLORS, FONT_FAMILY } from "./theme";
import {
  Eyebrow, Figure, PrimaryButton, SectionTitle, SourceNote, Stat, Stats, TableScroll, Td, Text, TextAction, Th,
  ViewHeader, cannotLoad, formatCurrency,
} from "./ui";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import type { PanelProps } from "./PremiumDashboard";

function formatDate(value: string | null): string {
  if (!value) return "unknown date";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function RentalCompsTable({ comps, subjectBeds }: { comps: RentalComparable[]; subjectBeds: number | null }) {
  if (comps.length === 0) return <Text>RentCast returned no rental comparables for this address.</Text>;
  const headers = ["Address", "Rent", "$/sq ft/mo", "Beds", "Baths", "Size", "Distance", "Similarity"];
  return (
    <>
      <TableScroll label="Rental comparables">
        <table className="text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <Th key={h} align={i === 0 ? "left" : "right"}>{h}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comps.map((c, i) => {
              const perSqft = c.listing_rent !== null && c.square_footage ? c.listing_rent / c.square_footage : null;
              const bedsMatch = subjectBeds !== null && c.bedrooms === subjectBeds;
              const similarity = c.correlation === null ? "—" : `${Math.round(c.correlation <= 1 ? c.correlation * 100 : c.correlation)}%`;
              return (
                <tr key={`${c.formatted_address}-${i}`} className="ws-row">
                  <Td align="left" color={COLORS.ink}>{c.formatted_address}</Td>
                  <Td color={COLORS.ink}>{c.listing_rent !== null ? formatCurrency(c.listing_rent) : "—"}</Td>
                  <Td>{perSqft !== null ? `$${perSqft.toFixed(2)}` : "—"}</Td>
                  <Td color={bedsMatch ? COLORS.moss : undefined}>
                    {bedsMatch && <span className="mr-1.5 font-semibold">Same</span>}
                    {c.bedrooms ?? "—"}
                  </Td>
                  <Td>{c.bathrooms ?? "—"}</Td>
                  <Td>{c.square_footage ? `${c.square_footage.toLocaleString("en-US")} sq ft` : "—"}</Td>
                  <Td>{c.distance_miles !== null ? `${c.distance_miles.toFixed(1)} mi` : "—"}</Td>
                  <Td>{similarity}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <div className="mt-3">
        <SourceNote>
          Asking rents on RentCast rental listings near this address. They are advertised rents, not signed leases. &quot;Same&quot; marks
          a bedroom count that matches this property. Similarity is RentCast&apos;s own score.
        </SourceNote>
      </div>
    </>
  );
}

function SourcedRentEvidence() {
  const { assumptions, setAssumption, connectedProperty } = useAssumptions();
  const { property, propertyId } = connectedProperty;
  const isSynced = property?.data_sync_status === "synced";
  const { metrics, error: metricsError } = useInvestmentMetrics(propertyId ?? undefined, isSynced, assumptions.downPaymentPercent);
  const { marketIntelligence, isLoading, error } = useMarketIntelligence(propertyId ?? undefined, isSynced);

  if (!isSynced) {
    return (
      <Text>
        Market rent evidence (RentCast&apos;s rent estimate, nearby rental listings and rent history) appears once a real property is
        connected and synced. Until then the figures below run on your rent assumption of {formatCurrency(assumptions.monthlyRent)}/mo only.
      </Text>
    );
  }
  if (isLoading && !error) return <Text>Loading rental evidence…</Text>;
  if (error || !marketIntelligence) return <Text tone="ink">{cannotLoad("rental evidence", error)}</Text>;

  const summary = summarizeRentalComps(marketIntelligence.rental_comparables, assumptions.livingAreaSqft);
  const rentEstimate = metrics?.monthly_rent_used ?? null;
  const confidence = metrics?.rent_estimate_confidence ?? null;

  return (
    <div className="flex flex-col gap-12">
      <Stats across={4}>
        <Stat
          label="RentCast rent estimate"
          value={rentEstimate !== null ? `${formatCurrency(rentEstimate)}/mo` : "Not yet"}
          note={
            rentEstimate !== null
              ? `As of ${formatDate(metrics?.rent_estimate_as_of ?? null)}${confidence !== null ? `, ${Math.round(confidence * 100)}% confidence` : ""}.`
              : metricsError ? "No rent estimate has synced for this address yet." : "Loading…"
          }
        />
        <Stat
          label="Comparable rents"
          value={summary ? `${formatCurrency(summary.lowRent)} to ${formatCurrency(summary.highRent)}` : "None"}
          note={summary ? `Median ${formatCurrency(summary.medianRent)} across ${summary.count} listing${summary.count === 1 ? "" : "s"}.` : "No rental listings returned."}
        />
        <Stat
          label="Rent per sq ft"
          value={summary?.medianRentPerSqft != null ? `$${summary.medianRentPerSqft.toFixed(2)}/mo` : "Not available"}
          note="Median of listings that report their size."
        />
        <Stat
          label="Implied for this home"
          value={summary?.impliedRent != null ? `${formatCurrency(summary.impliedRent)}/mo` : "Not available"}
          note={`Median rent per sq ft × ${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.`}
        />
      </Stats>

      {rentEstimate !== null && Math.round(rentEstimate) !== Math.round(assumptions.monthlyRent) && (
        <div className="ws-plate flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-md p-6 sm:px-7">
          <Text tone="ink" className="min-w-0 flex-1 basis-[16rem]">
            Your model assumes {formatCurrency(assumptions.monthlyRent)}/mo, {formatCurrency(Math.abs(assumptions.monthlyRent - rentEstimate))}{" "}
            {assumptions.monthlyRent > rentEstimate ? "above" : "below"} RentCast&apos;s estimate.
          </Text>
          <PrimaryButton onClick={() => setAssumption("monthlyRent", Math.round(rentEstimate))}>Use {formatCurrency(rentEstimate)} in my model</PrimaryButton>
        </div>
      )}

      <section>
        <SectionTitle>Rental comparables ({marketIntelligence.rental_comparables.length})</SectionTitle>
        <RentalCompsTable comps={marketIntelligence.rental_comparables} subjectBeds={property?.bedrooms ?? null} />
      </section>

      <section className="grid items-start gap-10 lg:grid-cols-2">
        <RentalTrendPanel trend={marketIntelligence.rental_trend} />
        <div>
          <SectionTitle className="mb-2">Seasonal patterns and occupancy</SectionTitle>
          <Text>
            Not available. Evalative has no occupancy or seasonal booking data source yet, so it doesn&apos;t estimate them.
            Vacancy in your model is your own assumption.
          </Text>
        </div>
      </section>
    </div>
  );
}

/** Where the figures of a part come from, beside its title. */
function Origin({ title, children }: { title: string; children: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <SectionTitle size="lg" className="">{title}</SectionTitle>
      <span className="text-sm font-semibold" style={{ color: COLORS.inkMuted, fontFamily: FONT_FAMILY.body }}>{children}</span>
    </div>
  );
}

export default function RentalAnalysis({ onNavigate }: PanelProps) {
  const metrics = useWorkspaceMetrics();
  const { assumptions } = useAssumptions();
  const { yields } = metrics;

  return (
    <div className="flex flex-col gap-14 lg:gap-16">
      <ViewHeader title="What will it rent for, and which way should you rent it out?">
        <div className="grid grid-cols-2 gap-6">
          <div>
            <Eyebrow className="mb-1">Gross yield</Eyebrow>
            <Figure size="md">{yields.grossYieldPercent.toFixed(1)}%</Figure>
          </div>
          <div>
            <Eyebrow className="mb-1">Net yield</Eyebrow>
            <Figure size="md">{yields.netYieldPercent.toFixed(1)}%</Figure>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed">
          Modeled on {formatCurrency(assumptions.monthlyRent)}/mo. Gross is before any cost; net is after vacancy, management and running
          costs, on the total acquisition cost.{" "}
          <TextAction inline onClick={() => onNavigate("financial")}>Adjust in Investment Analysis</TextAction>
        </p>
      </ViewHeader>

      <section aria-label="Market rent evidence">
        <Origin title="Market evidence">Sourced from RentCast</Origin>
        <SourcedRentEvidence />
      </section>

      <section aria-label="Rental strategy comparison" style={{ borderTop: `1px solid ${COLORS.hairline}` }} className="pt-10 lg:pt-12">
        <Origin title="Long-term or short-term rental">Modeled, not sourced</Origin>
        <RentalStrategyComparison metrics={metrics} />
      </section>
    </div>
  );
}
