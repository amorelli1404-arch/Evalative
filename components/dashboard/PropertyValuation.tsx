"use client";

/**
 * components/dashboard/PropertyValuation.tsx
 *
 * The Valuation section: estimated value against asking price on the
 * valuation spectrum, price per square foot, reliability and data
 * coverage, the property's recorded characteristics, real comparable
 * sales, and the real (state-level FHFA) price history when it exists.
 *
 * Real figures come straight from GET /properties/{id} and
 * /properties/{id}/market-data (and /market-intelligence for history);
 * before a property is synced the section still works on the labelled
 * sample comparables via useValuationEvidence, and says so. A field the
 * backend has no data for renders as "not available", never a placeholder.
 */

import type { ComparableSale, Property } from "../../lib/api/client";
import { useMarketIntelligence } from "../../lib/api/hooks";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import { PriceTrendPanel } from "./MarketIntelligence";
import { COLORS, FONT_FAMILY } from "./theme";
import {
  Disclosure, Figure, Meter, SectionTitle, SourceNote, Stat, StatRow, Stats, TableScroll, Td, Text, TextAction,
  CONNECT_LABEL, HAS_DATA_SERVICE, Th, ViewHeader, cannotLoad, formatCurrency, goToConnectForm,
} from "./ui";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";
import ValuationSpectrum from "./ValuationSpectrum";
import type { PanelProps } from "./PremiumDashboard";

const DAY_MS = 86_400_000;
const STALE_VALUATION_DAYS = 90;

function formatDate(value: string | null): string {
  if (!value) return "unknown date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function daysSince(value: string | null): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / DAY_MS));
}

function formatPricePerSqft(listingPrice: number | null, squareFootage: number | null): string {
  if (listingPrice === null || squareFootage === null || squareFootage === 0) return "—";
  return `${formatCurrency(Math.round(listingPrice / squareFootage))}`;
}

function formatSimilarity(correlation: number | null): string {
  if (correlation === null) return "—";
  const pct = correlation <= 1 ? correlation * 100 : correlation;
  return `${Math.round(pct)}%`;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function PricePerSqft({ evidence, sqft, compMedianPerSqft }: { evidence: ValuationEvidence; sqft: number; compMedianPerSqft: number | null }) {
  const rows = [
    { label: "Asking price", value: sqft > 0 ? evidence.askingPrice / sqft : null },
    { label: evidence.usingRealAvm ? "Estimated value" : "Comparables estimate", value: evidence.estimatedValue !== null && sqft > 0 ? evidence.estimatedValue / sqft : null },
    { label: "Median comparable", value: compMedianPerSqft },
  ];
  return (
    <section>
      <SectionTitle className="mb-2">Price per square foot</SectionTitle>
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body }}>
          <span className="text-[15px]" style={{ color: COLORS.inkMuted }}>{r.label}</span>
          {r.value !== null ? (
            <span className="text-[13px]" style={{ color: COLORS.inkMuted }}>
              <span className="mr-1.5 text-xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>{formatCurrency(Math.round(r.value))}</span>
              per sq ft
            </span>
          ) : (
            <span className="text-[15px]" style={{ color: COLORS.inkMuted }}>Not available</span>
          )}
        </div>
      ))}
      <div className="mt-3">
        <SourceNote>On {sqft.toLocaleString("en-US")} sq ft of living area.</SourceNote>
      </div>
    </section>
  );
}

function Reliability({ evidence, compCount }: { evidence: ValuationEvidence; compCount: number }) {
  const age = daysSince(evidence.asOf);
  const confidencePct = evidence.confidence !== null ? Math.round(evidence.confidence * 100) : null;
  return (
    <section>
      <SectionTitle className="mb-2">Reliability and coverage</SectionTitle>
      {confidencePct !== null && (
        <div className="py-3">
          <div className="flex items-baseline gap-3">
            <Figure size="md">{confidencePct}%</Figure>
            <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>model confidence</span>
          </div>
          <div className="mt-3 max-w-xs">
            <Meter percent={confidencePct} thin />
          </div>
        </div>
      )}
      <StatRow label="Valuation source" value={evidence.usingRealAvm ? "RentCast AVM" : evidence.isSampleData ? "Sample comparables" : "Real comparables"} />
      <StatRow label="Comparables used" value={compCount > 0 ? String(compCount) : "None"} />
      <StatRow label="Data age" value={age === null ? "Not available" : `${age} day${age === 1 ? "" : "s"}`} />
      {confidencePct === null && <StatRow label="Model confidence" value="Not available" />}
      <div className="mt-3 flex flex-col gap-1">
        {age !== null && age > STALE_VALUATION_DAYS && (
          <p className="text-sm" style={{ color: COLORS.ochre, fontFamily: FONT_FAMILY.body }}>Older than 90 days. Treat it with care.</p>
        )}
        {confidencePct === null && (
          <SourceNote>Confidence is only reported for a real automated valuation.{HAS_DATA_SERVICE ? " Connect and sync a property to get one." : " This version can't request one yet."}</SourceNote>
        )}
      </div>
    </section>
  );
}

function Characteristics({ property }: { property: Property }) {
  const missing = "Not reported";
  return (
    <section>
      <SectionTitle className="mb-1">Recorded characteristics</SectionTitle>
      <Stats across={4}>
        <Stat label="Bedrooms" value={property.bedrooms ?? missing} />
        <Stat label="Bathrooms" value={property.bathrooms ?? missing} />
        <Stat label="Year built" value={property.year_built ?? missing} />
        <Stat label="Living area" value={property.living_area_sqft !== null ? `${property.living_area_sqft.toLocaleString("en-US")} sq ft` : missing} />
      </Stats>
      <div className="mt-3">
        <SourceNote>From public records via RentCast. &quot;Not reported&quot; means RentCast gave no value; nothing here is a guess.</SourceNote>
      </div>
    </section>
  );
}

function ComparablesTable({ comparables }: { comparables: ComparableSale[] }) {
  if (comparables.length === 0) return <Text>No comparable listings found yet for this property.</Text>;
  const headers = ["Address", "Listed price", "$/sq ft", "Distance", "Listed", "Similarity"];
  return (
    <>
      <TableScroll label="Comparable listings">
        <table className="text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <Th key={h} align={i === 0 ? "left" : "right"}>{h}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comparables.map((comp, i) => (
              <tr key={`${comp.formatted_address}-${i}`} className="ws-row">
                <Td align="left" color={COLORS.ink}>{comp.formatted_address}</Td>
                <Td color={COLORS.ink}>{comp.listing_price !== null ? formatCurrency(comp.listing_price) : "—"}</Td>
                <Td>{formatPricePerSqft(comp.listing_price, comp.square_footage)}</Td>
                <Td>{comp.distance_miles !== null ? `${comp.distance_miles.toFixed(1)} mi` : "—"}</Td>
                <Td>{comp.listed_date ? formatDate(comp.listed_date) : "—"}</Td>
                <Td>{formatSimilarity(comp.correlation)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <div className="mt-3">
        <SourceNote>
          Straight from RentCast&apos;s valuation response for this address, ordered by RentCast&apos;s own similarity score. Prices are
          listing prices, not confirmed sale prices. Nothing here is estimated locally.
        </SourceNote>
      </div>
    </>
  );
}

function PriceHistory({ propertyId, isSynced }: { propertyId: string | undefined; isSynced: boolean }) {
  const { marketIntelligence, isLoading, error } = useMarketIntelligence(propertyId, isSynced);
  if (!isSynced) {
    return (
      <Text>
        Price history appears once a real property is connected and synced. No trend is shown for the sample property
        rather than a made-up one.
      </Text>
    );
  }
  if (isLoading && !error) return <Text>Loading price history…</Text>;
  if (error || !marketIntelligence) return <Text tone="ink">{cannotLoad("price history", error)}</Text>;
  return <PriceTrendPanel trend={marketIntelligence.price_trend} />;
}

export default function PropertyValuation({ onNavigate }: PanelProps) {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, marketData, propertyId } = connectedProperty;
  const isSynced = property?.data_sync_status === "synced";

  const realComps = isSynced && marketData ? marketData.comparables : [];
  const realPerSqft = realComps
    .filter((c) => c.listing_price !== null && c.square_footage !== null && c.square_footage > 0)
    .map((c) => (c.listing_price as number) / (c.square_footage as number));
  const samplePerSqft = comps.filter((c) => c.included && c.sqft > 0).map((c) => c.salePrice / c.sqft);
  const compMedianPerSqft = median(isSynced ? realPerSqft : samplePerSqft);
  const compCount = evidence.compRange?.count ?? 0;

  return (
    <div className="flex flex-col gap-14 lg:gap-16">
      <ViewHeader title="Is the asking price supported by the evidence?">
        <p>{evidence.sourceLabel}</p>
        {!isSynced && (
          <TextAction onClick={() => goToConnectForm(onNavigate)} className="mt-2 no-print">
            {CONNECT_LABEL}
          </TextAction>
        )}
      </ViewHeader>

      <section aria-label="Valuation spectrum">
        <ValuationSpectrum evidence={evidence} />
        <Disclosure summary="How to read the spectrum">
          The diamond is the estimated market value; the shaded band is the automated valuation&apos;s own likely range
          (only shown for a real, synced property). The violet bar below the axis is the range your included
          comparables imply: their lowest and highest price per square foot multiplied by this home&apos;s size. The
          ring is your asking price, and the colored segment between it and the estimate is the potential upside
          (green) or downside (red).
        </Disclosure>
      </section>

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
        <PricePerSqft evidence={evidence} sqft={assumptions.livingAreaSqft} compMedianPerSqft={compMedianPerSqft} />
        <Reliability evidence={evidence} compCount={compCount} />
      </div>

      {isSynced && property && marketData ? (
        <>
          <Characteristics property={property} />
          <section>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <SectionTitle className="">Comparable listings ({marketData.comparables.length})</SectionTitle>
              <TextAction onClick={() => onNavigate("cma")} className="no-print">Choose which comps count</TextAction>
            </div>
            <ComparablesTable comparables={marketData.comparables} />
          </section>
        </>
      ) : null}

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
        {!(isSynced && property && marketData) && (
          <section>
            <SectionTitle className="mb-2">Comparables</SectionTitle>
            <Text>
              The estimate above uses {compCount} sample comparable{compCount === 1 ? "" : "s"}. You can include or exclude
              each one in the comparables estimator; connect a property to replace them with real RentCast comparable listings.
            </Text>
            <TextAction onClick={() => onNavigate("cma")} className="mt-3 no-print">Open the comparables estimator</TextAction>
          </section>
        )}
        <section className={isSynced ? "lg:col-span-2" : ""}>
          <SectionTitle className={isSynced ? "mb-4" : "mb-2"}>Historical price movement</SectionTitle>
          <PriceHistory propertyId={propertyId ?? undefined} isSynced={isSynced} />
        </section>
      </div>

      <DisclaimerBanner variant="compact" onDark />
    </div>
  );
}
