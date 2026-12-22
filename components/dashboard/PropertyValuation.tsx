"use client";

/**
 * components/dashboard/PropertyValuation.tsx
 *
 * The Valuation section: estimated value against asking price on the
 * valuation spectrum, price per square foot, reliability and data
 * coverage, the property's recorded characteristics, the comparable
 * listings with their map (ValuationComparables), and the real (state-level FHFA) price history when it exists.
 *
 * Real figures come straight from GET /properties/{id} and
 * /properties/{id}/market-data (and /market-intelligence for history);
 * before a property is synced the section still works on the labelled
 * sample comparables via useValuationEvidence, and says so. A field the
 * backend has no data for renders as "not available", never a placeholder.
 * A home kept in this browser shows the details the user entered for it,
 * never the sample home's.
 */

import { median } from "../../lib/chartScale";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { livingAreaProvenance, mergeFacts, type FactProvenance, type SyncedFacts } from "../../lib/propertyFacts";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import DistributionChart, { type DistributionDot, type DistributionMarker } from "./charts/DistributionChart";
import { PriceTrendPanel } from "./MarketIntelligence";
import SourcedContent from "./SourcedContent";
import { DataTag, SourceLine } from "./states";
import { useMarketDataSource, useMarketIntelligenceSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { Disclosure, Eyebrow, Figure, Meter, SourceNote, TextAction, formatCurrency } from "./ui";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";
import ValuationComparables from "./ValuationComparables";
import ValuationSpectrum from "./ValuationSpectrum";
import AdjustedComparisons from "./AdjustedComparisons";
import type { PanelProps } from "./PremiumDashboard";
import ProvenanceTag from "./ProvenanceTag";
import { usePropertyFacts } from "./usePropertyFacts";
import { useOpenProperty } from "./workspace/useOpenProperty";

const DAY_MS = 86_400_000;
const STALE_VALUATION_DAYS = 90;

function daysSince(value: string | null): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / DAY_MS));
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
            <span className="text-xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
              {r.value !== null ? `${formatCurrency(Math.round(r.value))}` : "—"}
              <span className="text-[13px] ml-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>/sq ft</span>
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
        <span className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>model confidence</span>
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
            {r.note && <p className="text-[13px] mt-1" style={{ color: COLORS.ochre, fontFamily: FONT_FAMILY.body }}>{r.note}</p>}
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

interface HomeFact {
  label: string;
  /** Null when nobody has reported it. */
  value: string | null;
  isEntered: boolean;
}

type HomeKind = "sample" | "own" | "connected";

/** The open home's characteristics: the sync's first, then what the user entered. The sample home's are shown for the sample only. */
function useHomeFacts(kind: HomeKind): HomeFact[] {
  const { assumptions, connectedProperty } = useAssumptions();
  const { property } = connectedProperty;
  const { isStartingArea } = useValuationEvidence();
  const { facts: entered } = usePropertyFacts(useOpenProperty().id);

  const reported: SyncedFacts = kind === "sample" ? DEMO_SUBJECT : { bedrooms: property?.bedrooms, bathrooms: property?.bathrooms, yearBuilt: property?.year_built };
  const { bedrooms, bathrooms, yearBuilt } = mergeFacts(reported, kind === "sample" ? {} : entered);
  const line = (label: string, fact: { value: number | null; provenance: FactProvenance }): HomeFact => ({ label, value: fact.value === null ? null : String(fact.value), isEntered: fact.provenance === "entered" });

  const syncedSqft = kind === "connected" ? property?.living_area_sqft ?? null : null;
  const sqft = syncedSqft ?? (isStartingArea ? null : assumptions.livingAreaSqft);
  const isAreaEntered = (kind === "own" && sqft !== null) || livingAreaProvenance({ isSampleData: kind === "sample", isStartingArea, syncedSqft, usedSqft: sqft ?? 0 })?.kind === "entered";
  return [
    line("Bedrooms", bedrooms),
    line("Bathrooms", bathrooms),
    line("Year built", yearBuilt),
    { label: "Living area", value: sqft === null ? null : `${sqft.toLocaleString("en-US")} sq ft`, isEntered: isAreaEntered },
  ];
}

function Characteristics({ kind, onNavigate }: { kind: HomeKind; onNavigate: PanelProps["onNavigate"] }) {
  const items = useHomeFacts(kind);
  const hasGap = items.some((item) => item.value === null);
  return (
    <section aria-label="Characteristics">
      <Eyebrow className="mb-3">{kind === "own" ? "What you entered about this home" : "Recorded characteristics"}</Eyebrow>
      <dl className="grid grid-cols-2 sm:grid-cols-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {items.map((item) => (
          <div key={item.label} className="py-3 pr-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <dt className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{item.label}</dt>
            <dd className="text-base mt-0.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
              {item.value ?? <><span aria-hidden="true">—</span><span className="sr-only">Not recorded</span></>}
              {/* An own home's facts are all the user's, which the heading says once. */}
              {kind === "connected" && item.isEntered && <span className="block mt-1"><ProvenanceTag kind="entered" /></span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-2">
        {kind === "own"
          ? <SourceNote>Your own entries, kept in this browser. A dash means you have not entered it.</SourceNote>
          : <SourceLine source="Public records via RentCast" limitation="A dash means no value was reported" isDemo={kind === "sample"} />}
      </div>
      {hasGap && kind !== "sample" && <TextAction onClick={() => onNavigate("properties")} className="no-print mt-3">Add the missing details</TextAction>}
    </section>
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
    ...(medianPerSqft !== null ? [{ key: "median", label: "Median comparable", value: medianPerSqft, color: COLORS.accent, dashed: true }] : []),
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
          <h3 id="comp-spread-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>
            Where this price sits among the comparables.
          </h3>
        </div>
        {reading && (
          <p className="lg:col-span-7 text-sm leading-relaxed self-end" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {reading} Price per square foot puts homes of different sizes on one scale.
          </p>
        )}
      </div>
      <DistributionChart dots={dots} markers={markers} metric="Price per square foot" axisCaption="Listing price, $ per sq ft" isDemo={isSample} formatValue={perSqft} formatTick={(v) => formatCurrency(Math.round(v))} tickStep={1} />
      <div className="mt-3">
        <SourceNote>
          {isSample
            ? "One dot per included sample comparable. These are demonstration figures, not real listings."
            : "One dot per included RentCast comparable listing with a price and a size. Listing prices, not confirmed sale prices."}{" "}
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
  const { property } = connectedProperty;
  const market = useMarketDataSource();
  const isOwnHome = useOpenProperty().ownRecord !== null;
  const isSynced = property?.data_sync_status === "synced";

  // The comparables the user kept, so the median and the dots describe the same homes as the estimate.
  const includedComps = comps.filter((c) => c.included && c.sqft > 0);
  const compMedianPerSqft = median(includedComps.map((c) => c.salePrice / c.sqft));
  const spreadDots: DistributionDot[] = includedComps.map((c) => ({
    id: c.id,
    label: evidence.isSampleData ? `Sample comparable · ${c.addressLabel}` : c.addressLabel,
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
          <h2 style={{ ...TYPE.viewTitle, color: COLORS.ink }}>
            Is the asking price supported by the evidence?
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{evidence.sourceLabel}</p>
          {!isSynced && (
            <TextAction onClick={() => onNavigate("properties")} className="mt-3 no-print">
              {property ? "See sync status" : "Connect a real property"}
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
          ring is your asking price, and the colored segment between it and the estimate is the potential upside
          (green) or downside (red).
        </Disclosure>
      </section>

      <ComparableSpread dots={spreadDots} askingPerSqft={askingPerSqft} medianPerSqft={compMedianPerSqft} isSample={evidence.isSampleData} />

      <section className="grid lg:grid-cols-2 gap-12 lg:gap-16">
        <PricePerSqft evidence={evidence} sqft={assumptions.livingAreaSqft} compMedianPerSqft={compMedianPerSqft} />
        <Reliability evidence={evidence} compCount={compCount} />
      </section>

      {/* Outside the sample block below: these are the user's, not sample figures. */}
      {isOwnHome && <Characteristics kind="own" onNavigate={onNavigate} />}

      <SourcedContent sourced={market} subject="comparable listings" onNavigate={onNavigate}>
        {(data, isDemo) => (
          <div className="flex flex-col gap-16">
            {!isOwnHome && <Characteristics kind={isDemo ? "sample" : "connected"} onNavigate={onNavigate} />}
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
              <ValuationComparables comparables={data.comparables} subjectLatitude={data.subject_latitude} subjectLongitude={data.subject_longitude} isDemo={isDemo} />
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
