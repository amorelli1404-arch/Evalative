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

import type { ComparableSale } from "../../lib/api/client";
import { median } from "../../lib/chartScale";
import { describeRelevanceRules, explainComparable } from "../../lib/comparableRelevance";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import DistributionChart, { type DistributionDot, type DistributionMarker } from "./charts/DistributionChart";
import { PriceTrendPanel } from "./MarketIntelligence";
import SourcedContent from "./SourcedContent";
import { DataTag, SourceLine } from "./states";
import { useMarketDataSource, useMarketIntelligenceSource, useRelevanceContext } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, Eyebrow, Figure, Meter, SourceNote, TextAction, formatCurrency } from "./ui";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";
import ValuationSpectrum from "./ValuationSpectrum";
import AdjustedComparisons from "./AdjustedComparisons";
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

function PricePerSqft({ evidence, sqft, compMedianPerSqft }: { evidence: ValuationEvidence; sqft: number; compMedianPerSqft: number | null }) {
  const rows = [
    { label: "Asking price", value: sqft > 0 ? evidence.askingPrice / sqft : null },
    { label: evidence.usingRealAvm ? "Estimated value" : "Comps estimate", value: evidence.estimatedValue !== null && sqft > 0 ? evidence.estimatedValue / sqft : null },
    { label: "Median comparable", value: compMedianPerSqft },
  ];
  return (
    <div>
      <Eyebrow className="mb-3">Price per square foot</Eyebrow>
      <div style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between items-baseline py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.label}</span>
            <span className="text-xl" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.ink }}>
              {r.value !== null ? `${formatCurrency(Math.round(r.value))}` : "—"}
              <span className="text-xs ml-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>/sq ft</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <SourceNote>On {sqft.toLocaleString("en-US")} sq ft of living area.</SourceNote>
      </div>
    </div>
  );
}

function Reliability({ evidence, compCount }: { evidence: ValuationEvidence; compCount: number }) {
  const age = daysSince(evidence.asOf);
  const confidencePct = evidence.confidencePercent;
  const rows: { label: string; value: string; note?: string }[] = [
    { label: "Valuation source", value: evidence.usingRealAvm ? "RentCast AVM" : evidence.isSampleData ? "Sample comparables" : "Real comparables" },
    { label: "Comparables used", value: compCount > 0 ? String(compCount) : "None" },
    {
      label: "Data age",
      value: age === null ? "—" : `${age} day${age === 1 ? "" : "s"}`,
      note: age !== null && age > STALE_VALUATION_DAYS ? "Older than 90 days — treat with care." : undefined,
    },
  ];
  return (
    <div>
      <Eyebrow className="mb-3">Reliability & coverage</Eyebrow>
      <div className="flex items-baseline gap-3">
        <Figure size="md">{confidencePct !== null ? `${confidencePct}%` : "—"}</Figure>
        <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>model confidence</span>
      </div>
      <div className="mt-3 max-w-xs">
        <Meter percent={confidencePct ?? 0} thin />
      </div>
      <dl className="mt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {rows.map((r) => (
          <div key={r.label} className="py-2.5" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <div className="flex justify-between gap-4 text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
              <dt style={{ color: COLORS.inkMuted }}>{r.label}</dt>
              <dd style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{r.value}</dd>
            </div>
            {r.note && <p className="text-[11px] mt-1" style={{ color: COLORS.ochre, fontFamily: FONT_FAMILY.body }}>{r.note}</p>}
          </div>
        ))}
      </dl>
      {confidencePct === null && (
        <div className="mt-3">
          <SourceNote>Confidence is only reported for a real automated valuation. Connect and sync a property to get one.</SourceNote>
        </div>
      )}
    </div>
  );
}

interface HomeFacts {
  bedrooms: number | null;
  bathrooms: number | null;
  year_built: number | null;
  living_area_sqft: number | null;
}

function Characteristics({ property, isDemo }: { property: HomeFacts; isDemo: boolean }) {
  const items = [
    { label: "Bedrooms", value: property.bedrooms !== null ? String(property.bedrooms) : "—" },
    { label: "Bathrooms", value: property.bathrooms !== null ? String(property.bathrooms) : "—" },
    { label: "Year built", value: property.year_built !== null ? String(property.year_built) : "—" },
    { label: "Living area", value: property.living_area_sqft !== null ? `${property.living_area_sqft.toLocaleString("en-US")} sq ft` : "—" },
  ];
  return (
    <div>
      <Eyebrow className="mb-3">Recorded characteristics</Eyebrow>
      <dl className="grid grid-cols-2 sm:grid-cols-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {items.map((item) => (
          <div key={item.label} className="py-3 pr-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <dt className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{item.label}</dt>
            <dd className="text-base mt-0.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{item.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2">
        <SourceLine source="Public records via RentCast" limitation="A dash means no value was reported" isDemo={isDemo} />
      </div>
    </div>
  );
}

/** The listing, why it is comparable, and anything about it to be careful with. */
function ComparableName({ comparable, relevance }: { comparable: ComparableSale; relevance: ReturnType<typeof useRelevanceContext> }) {
  const { summary, cautions } = explainComparable(comparable, relevance.subject, relevance.today, relevance.options);
  return (
    <td className="py-3 pr-4" style={{ color: COLORS.ink, minWidth: 240 }}>
      {comparable.formatted_address}
      <span className="block text-[11px] leading-snug mt-0.5" style={{ color: COLORS.inkMuted }}>{summary}</span>
      {cautions.length > 0 && (
        <span className="block text-[11px] leading-snug mt-0.5" style={{ color: COLORS.ochre }}>Check: {cautions.map((c) => c.text).join(" · ")}</span>
      )}
    </td>
  );
}

function ComparablesTable({ comparables, isDemo }: { comparables: ComparableSale[]; isDemo: boolean }) {
  const relevance = useRelevanceContext();
  if (comparables.length === 0) {
    return <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No comparable listings found yet for this property.</p>;
  }
  const headers = ["Address", "Listed price", "$/sq ft", "Distance", "Listed", "Similarity"];
  return (
    <div className="overflow-x-auto" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={h} className={`py-2.5 pr-4 text-[10.5px] uppercase font-medium ${i > 0 ? "text-right" : "text-left"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.1em" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparables.map((comp, i) => (
            <tr key={`${comp.formatted_address}-${i}`} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <ComparableName comparable={comp} relevance={relevance} />
              <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                {comp.listing_price !== null ? formatCurrency(comp.listing_price) : "—"}
              </td>
              <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{formatPricePerSqft(comp.listing_price, comp.square_footage)}</td>
              <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {comp.distance_miles !== null ? `${comp.distance_miles.toFixed(1)} mi` : "—"}
              </td>
              <td className="py-3 pr-4 text-right whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{comp.listed_date ? formatDate(comp.listed_date) : "—"}</td>
              <td className="py-3 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{formatSimilarity(comp.correlation)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3">
        <SourceLine source="RentCast valuation response" limitation="Prices are listing prices, not confirmed sale prices" isDemo={isDemo} />
        <Disclosure summary="How a listing's relevance is described">
          <ul className="list-disc pl-5 flex flex-col gap-1">
            {describeRelevanceRules(relevance.options).map((rule) => <li key={rule}>{rule}</li>)}
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}

const perSqft = (value: number) => `${formatCurrency(Math.round(value))}/sq ft`;

interface ComparableSpreadProps {
  dots: DistributionDot[];
  askingPerSqft: number | null;
  medianPerSqft: number | null;
  isSample: boolean;
}

/** Each comparable's price per square foot along one axis, with this home's asking price drawn through them. */
function ComparableSpread({ dots, askingPerSqft, medianPerSqft, isSample }: ComparableSpreadProps) {
  if (dots.length === 0) return null;
  const markers: DistributionMarker[] = [
    ...(askingPerSqft !== null ? [{ key: "asking", label: "Your asking price", value: askingPerSqft, color: COLORS.ink }] : []),
    ...(medianPerSqft !== null ? [{ key: "median", label: "Median comparable", value: medianPerSqft, color: COLORS.gold, dashed: true }] : []),
  ];
  const below = askingPerSqft !== null ? dots.filter((d) => d.value < askingPerSqft).length : null;
  const reading =
    below === null
      ? null
      : below === 0
        ? "Your asking price per square foot is below every comparable."
        : below === dots.length
          ? "Your asking price per square foot is above every comparable."
          : `${below} of ${dots.length} comparables are priced below your asking price per square foot, ${dots.length - below} at or above it.`;

  return (
    <section aria-labelledby="comp-spread-title">
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 mb-6">
        <div className="lg:col-span-5">
          <Eyebrow>Comparable prices{isSample ? " · sample data" : ""}</Eyebrow>
          <h3 id="comp-spread-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1.15, color: COLORS.ink }}>
            Where this price sits among the comparables.
          </h3>
        </div>
        {reading && (
          <p className="lg:col-span-7 text-sm leading-relaxed self-end" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {reading} Price per square foot puts homes of different sizes on one scale.
          </p>
        )}
      </div>
      <DistributionChart dots={dots} markers={markers} metric="Price per square foot" axisCaption="Listing price, $ per sq ft" isDemo={isSample} formatValue={perSqft} formatTick={(v) => formatCurrency(Math.round(v))} />
      <div className="mt-3">
        <SourceNote>
          {isSample
            ? "One dot per included sample comparable. These are demonstration figures, not real listings."
            : "One dot per RentCast comparable listing with a price and a size. Listing prices, not confirmed sale prices."}{" "}
          Hover or tab to a dot for its details.
        </SourceNote>
      </div>
    </section>
  );
}

function PriceHistory() {
  const sourced = useMarketIntelligenceSource();
  return (
    <SourcedContent sourced={sourced} subject="price history">
      {(intelligence, isDemo) => <PriceTrendPanel trend={intelligence.price_trend} isDemo={isDemo} />}
    </SourcedContent>
  );
}

export default function PropertyValuation({ onNavigate }: PanelProps) {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, marketData } = connectedProperty;
  const market = useMarketDataSource();
  const isSynced = property?.data_sync_status === "synced";

  const realComps = isSynced && marketData ? marketData.comparables : [];
  const realPerSqft = realComps
    .filter((c) => c.listing_price !== null && c.square_footage !== null && c.square_footage > 0)
    .map((c) => (c.listing_price as number) / (c.square_footage as number));
  const samplePerSqft = comps.filter((c) => c.included && c.sqft > 0).map((c) => c.salePrice / c.sqft);
  const compMedianPerSqft = median(isSynced ? realPerSqft : samplePerSqft);
  const spreadDots: DistributionDot[] = isSynced
    ? realComps
        .filter((c) => c.listing_price !== null && c.square_footage !== null && c.square_footage > 0)
        .map((c, i) => ({
          id: `${c.formatted_address}-${i}`,
          label: c.formatted_address,
          detail: `${formatCurrency(c.listing_price as number)} · ${(c.square_footage as number).toLocaleString("en-US")} sq ft`,
          value: (c.listing_price as number) / (c.square_footage as number),
        }))
    : comps
        .filter((c) => c.included && c.sqft > 0)
        .map((c) => ({
          id: c.id,
          label: `Sample comparable · ${c.addressLabel}`,
          detail: `${formatCurrency(c.salePrice)} · ${c.sqft.toLocaleString("en-US")} sq ft`,
          value: c.salePrice / c.sqft,
        }));
  const askingPerSqft = assumptions.livingAreaSqft > 0 ? evidence.askingPrice / assumptions.livingAreaSqft : null;
  const compCount = evidence.compRange?.count ?? 0;

  return (
    <div className="flex flex-col gap-16">
      <header className="grid lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7">
          <Eyebrow>Valuation</Eyebrow>
          <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08, color: COLORS.ink }}>
            Is the asking price supported by the evidence?
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{evidence.sourceLabel}</p>
          {!isSynced && (
            <TextAction onClick={() => onNavigate("properties")} className="mt-3 no-print">
              Connect a real property
            </TextAction>
          )}
        </div>
      </header>

      <section aria-label="Valuation spectrum">
        <ValuationSpectrum evidence={evidence} />
        <Disclosure summary="How to read the spectrum">
          The diamond is the estimated market value; the shaded band is the automated valuation&apos;s own likely range
          (only shown for a real, synced property). The green bar below the axis is the range your included
          comparables imply — their lowest and highest price per square foot multiplied by this home&apos;s size. The
          ring is your asking price, and the coloured segment between it and the estimate is the potential upside
          (green) or downside (red).
        </Disclosure>
      </section>

      <ComparableSpread dots={spreadDots} askingPerSqft={askingPerSqft} medianPerSqft={compMedianPerSqft} isSample={evidence.isSampleData} />

      <section className="grid lg:grid-cols-2 gap-12 lg:gap-16">
        <PricePerSqft evidence={evidence} sqft={assumptions.livingAreaSqft} compMedianPerSqft={compMedianPerSqft} />
        <Reliability evidence={evidence} compCount={compCount} />
      </section>

      <SourcedContent sourced={market} subject="comparable listings" onNavigate={onNavigate}>
        {(data, isDemo) => (
          <div className="flex flex-col gap-16">
            <Characteristics
              property={
                isDemo
                  ? { bedrooms: DEMO_SUBJECT.bedrooms, bathrooms: DEMO_SUBJECT.bathrooms, year_built: DEMO_SUBJECT.yearBuilt, living_area_sqft: assumptions.livingAreaSqft }
                  : property ?? { bedrooms: null, bathrooms: null, year_built: null, living_area_sqft: null }
              }
              isDemo={isDemo}
            />
            <section aria-label="Adjusted comparison">
              <Eyebrow className="mb-4">Adjusted comparison · appraiser-style grid</Eyebrow>
              <AdjustedComparisons />
            </section>
            <section aria-label="Comparable listings">
              <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
                <div className="flex items-baseline gap-3">
                  <Eyebrow className="mb-0">Comparable listings · {data.comparables.length}</Eyebrow>
                  {isDemo && <DataTag kind="Demo data" />}
                </div>
                <TextAction onClick={() => onNavigate("cma")} className="no-print">Choose which comps count</TextAction>
              </div>
              <ComparablesTable comparables={data.comparables} isDemo={isDemo} />
            </section>
          </div>
        )}
      </SourcedContent>

      <section aria-label="Historical price movement">
        <PriceHistory />
      </section>

      <DisclaimerBanner variant="compact" onDark />
    </div>
  );
}
