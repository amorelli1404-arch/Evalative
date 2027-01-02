"use client";

/**
 * components/dashboard/PropertyValuation.tsx
 *
 * The Valuation section: estimated value against list price on the
 * valuation spectrum, price per square foot, reliability and data
 * coverage, the property's recorded characteristics, the comparable
 * listings with their map (ValuationComparables), and the real (state-level FHFA) price history when it exists.
 *
 * Real figures come straight from GET /properties/{id} and
 * /properties/{id}/market-data (and /market-intelligence for history);
 * before a property is synced the section still works on the labelled
 * sample comparables via useValuationEvidence, and says so. A field the
 * backend has no data for renders as "not available", never a placeholder.
 * A property kept in this browser shows the details the user entered for it,
 * never the sample property's.
 */

import type { ReactNode } from "react";
import type { PropertyMarketData } from "../../lib/api/client";
import { median } from "../../lib/chartScale";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { livingAreaProvenance, mergeFacts, type FactProvenance, type SyncedFacts } from "../../lib/propertyFacts";
import { formatAsOf } from "../../lib/sourceMeta";
import { countsTowardEstimate } from "../../lib/premiumTypes";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import AdjustedComparisons from "./AdjustedComparisons";
import { useAssumptions } from "./AssumptionsContext";
import { Card, StatGrid, StatTile } from "./cards";
import Fold from "./Fold";
import DistributionChart, { type DistributionDot, type DistributionMarker } from "./charts/DistributionChart";
import LookupLine from "./LookupLine";
import { MissingFigure } from "./marketParts";
import { PriceTrendPanel } from "./MarketTrends";
import type { PanelProps } from "./PremiumDashboard";
import ProvenanceTag from "./ProvenanceTag";
import SourcedContent from "./SourcedContent";
import StartingSizeNote from "./StartingSizeNote";
import { Skeleton, SkeletonShape } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { Disclosure, Meter, SectionHeader, SourceNote, TextAction, formatCurrency } from "./ui";
import { useMarketDataSource, useMarketIntelligenceSource } from "./usePropertyData";
import { usePropertyFacts } from "./usePropertyFacts";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";
import ValuationComparables from "./ValuationComparables";
import ValuationSpectrum from "./ValuationSpectrum";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const DAY_MS = 86_400_000;
const STALE_VALUATION_DAYS = 90;

function daysSince(value: string | null): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / DAY_MS));
}

interface FactRow {
  label: string;
  /** Null when there is no such figure. */
  value: string | null;
  note?: string;
  isWarning?: boolean;
}

/** Label on the left, figure on the right, one hairline between rows. */
function FactRows({ rows }: { rows: FactRow[] }) {
  return (
    <dl>
      {rows.map((row) => (
        <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{row.label}</dt>
          <dd className="text-right" style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{row.value ?? <MissingFigure />}</dd>
          {row.note && <dd className="w-full" style={{ ...TYPE.source, color: row.isWarning ? COLORS.ochre : COLORS.inkMuted }}>{row.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** What the price really is, while nobody has entered a list price. */
function askingNote(evidence: ValuationEvidence): string | undefined {
  if (evidence.isPriceFromValuation) return "The price is filled in from the valuation, not a list price.";
  if (evidence.isStartingPrice) return "The price is a starting figure, not entered yet.";
  return undefined;
}

function PricePerSqft({ evidence, sqft, compMedianPerSqft, lookedUpOn }: { evidence: ValuationEvidence; sqft: number; compMedianPerSqft: number | null; lookedUpOn: string | null }) {
  const perSqftOf = (value: number | null) => (value !== null && sqft > 0 ? perSqft(value / sqft) : null);
  return (
    <Card titleId="per-sqft-title" title="Price per square foot" className="h-full">
      <FactRows
        rows={[
          { label: "List price", value: perSqftOf(evidence.askingPrice), note: askingNote(evidence) },
          { label: evidence.usingRealAvm ? "Estimated value" : "Comparables estimate", value: perSqftOf(evidence.estimatedValue) },
          { label: "Typical comparable", value: compMedianPerSqft !== null ? perSqft(compMedianPerSqft) : null },
        ]}
      />
      <div className="mt-2">
        <SourceNote>
          {sqft > 0 ? `On ${sqft.toLocaleString("en-US")} sq ft of living area. ` : "Living area is not known. "}The comparables figure is what sellers are asking, not sale prices.
        </SourceNote>
        {lookedUpOn !== null && <LookupLine source="RentCast value estimate and comparable listings" asOf={lookedUpOn} />}
      </div>
    </Card>
  );
}

/** Null while there is neither a valuation nor a comparable to rest on. */
function valuationSource(evidence: ValuationEvidence, compCount: number): string | null {
  if (evidence.usingRealAvm) return "RentCast AVM";
  if (evidence.isSampleData) return "Sample comparables";
  return compCount > 0 ? "Asking prices of comparables" : null;
}

function Reliability({ evidence, compCount }: { evidence: ValuationEvidence; compCount: number }) {
  const { canConnect } = useWorkspace();
  const age = daysSince(evidence.asOf);
  const isStale = age !== null && age > STALE_VALUATION_DAYS;
  const asOf = formatAsOf(evidence.asOf);
  const confidence = evidence.confidencePercent;
  return (
    <Card titleId="reliability-title" title="How reliable this estimate is" className="h-full">
      <FactRows
        rows={[
          { label: "Valuation source", value: valuationSource(evidence, compCount) },
          { label: "Comparables used", value: compCount > 0 ? String(compCount) : "None" },
          {
            label: "Age of the figures",
            value: age === null ? null : `${age} day${age === 1 ? "" : "s"}`,
            note: isStale ? `As of ${asOf ?? "an earlier date"}, older than ${STALE_VALUATION_DAYS} days. Treat with care.` : asOf !== null ? `As of ${asOf}` : undefined,
            isWarning: isStale,
          },
          { label: "Confidence of the estimate", value: confidence !== null ? `${confidence}%` : null, note: confidence === null ? `Confidence is only reported for a real computer estimate.${canConnect ? " Connect and update a property to get one." : ""}` : undefined },
        ]}
      />
      {confidence !== null && <Meter percent={confidence} thin />}
    </Card>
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
  const lookedUpOn = useAssumptions().connectedProperty.property?.last_synced_at ?? null;
  const hasGap = items.some((item) => item.value === null);
  return (
    <Card titleId="characteristics-title" title={kind === "own" ? "Details you entered" : "Details on record"}>
      <StatGrid isPaired label="Characteristics">
        {items.map((item) => (
          // An own home's facts are all the user's, which the heading says once.
          <StatTile key={item.label} label={item.label} tag={kind === "connected" && item.isEntered ? <ProvenanceTag kind="entered" /> : undefined}>
            {item.value ?? <MissingFigure>{kind === "own" ? "Not entered" : "Not reported"}</MissingFigure>}
          </StatTile>
        ))}
      </StatGrid>
      <div className="mt-3">
        {kind === "own"
          ? <SourceNote>The figures you entered.</SourceNote>
          : <LookupLine source="Public records via RentCast" asOf={lookedUpOn} isDemo={kind === "sample"} />}
      </div>
      {hasGap && kind !== "sample" && <TextAction onClick={() => onNavigate("properties")} className="no-print mt-2">Add the missing details</TextAction>}
    </Card>
  );
}

const perSqft = (value: number) => `${formatCurrency(Math.round(value))}/sq ft`;

interface ComparableSpreadProps {
  dots: DistributionDot[];
  /** "The list price", or what the price is until one has been entered. */
  priceName: string;
  askingPerSqft: number | null;
  medianPerSqft: number | null;
  lookedUpOn: string | null;
  isSample: boolean;
}

/** Each comparable's price per square foot along one axis, with this property's list price drawn through them. */
function ComparableSpread({ dots, priceName, askingPerSqft, medianPerSqft, lookedUpOn, isSample }: ComparableSpreadProps) {
  if (dots.length === 0) return null;
  const markers: DistributionMarker[] = [
    ...(askingPerSqft !== null ? [{ key: "asking", label: priceName, value: askingPerSqft, color: COLORS.ink }] : []),
    ...(medianPerSqft !== null ? [{ key: "median", label: "Typical comparable", value: medianPerSqft, color: COLORS.accent, dashed: true }] : []),
  ];
  const below = askingPerSqft !== null ? dots.filter((d) => d.value < askingPerSqft).length : null;
  const reading =
    below === null
      ? null
      : below === 0
        ? `${priceName} per square foot is below every comparable.`
        : below === dots.length
          ? `${priceName} per square foot is above every comparable.`
          : `${below} of ${dots.length} comparables are priced below ${priceName.charAt(0).toLowerCase()}${priceName.slice(1)} per square foot, ${dots.length - below} at or above it.`;

  return (
    <Card
      titleId="comp-spread-title"
      title="Where this price sits among the comparables"
      tag={isSample ? "Sample data" : undefined}
      description={reading ? `${reading} Price per square foot puts properties of different sizes on one scale.` : undefined}
    >
      <DistributionChart dots={dots} markers={markers} metric="Price per square foot" axisCaption="Listing price, $ per sq ft" formatValue={perSqft} formatTick={(v) => formatCurrency(Math.round(v))} tickStep={1} />
      <div className="mt-2">
        <SourceNote>
          {isSample
            ? "One dot per included sample comparable. These are example figures, not real listings."
            : "One dot per included RentCast comparable listing with a price and a size. Listing prices, not confirmed sale prices."}{" "}
          Hover or tab to a dot for its details.
        </SourceNote>
        {!isSample && <LookupLine source="RentCast comparable listings" asOf={lookedUpOn} />}
      </div>
    </Card>
  );
}

function PriceHistory() {
  const sourced = useMarketIntelligenceSource();
  if (sourced.isLoading) return <Card title="House prices across the state"><Skeleton label="Loading price history" variant="chart" /></Card>;
  return (
    <SourcedContent sourced={sourced} subject="price history">
      {(intelligence, isDemo) => <PriceTrendPanel trend={intelligence.price_trend} isDemo={isDemo} />}
    </SourcedContent>
  );
}

/** The spectrum in one card, with what its marks mean folded under it. */
function SpectrumCard({ children }: { children: ReactNode }) {
  return (
    <Card titleId="valuation-spectrum-title" title="List price against the estimate">
      {children}
      <Disclosure summary="How to read this chart">
        The diamond is the estimated market value; the blue band around it is the computer estimate&apos;s own likely range
        (only shown for a real, loaded property). The green band is the range the included comparables suggest: their lowest and
        highest price per square foot multiplied by this property&apos;s size. The ring is the list price, and the dashed line carries
        it through the other rows, so you can see whether it falls inside each range. The difference between it and the estimate is
        the potential upside (green) or downside (red).
      </Disclosure>
    </Card>
  );
}

function ComparablesCard({ data, isDemo, onNavigate }: { data: PropertyMarketData; isDemo: boolean; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <Card
      titleId="valuation-comparables-title"
      title={`Comparable listings (${data.comparables.length})`}
      tag={isDemo ? "Sample data" : undefined}
      action={<TextAction onClick={() => onNavigate("cma")} className="no-print">Choose which comparables count</TextAction>}
    >
      <ValuationComparables comparables={data.comparables} subjectLatitude={data.subject_latitude} subjectLongitude={data.subject_longitude} asOf={data.current_avm_as_of} isDemo={isDemo} />
    </Card>
  );
}

/** The comparables the user kept, so the median and the dots describe the same listings as the estimate. */
function useIncludedComparables(isSampleData: boolean) {
  const included = useAssumptions().comps.filter(countsTowardEstimate);
  const dots: DistributionDot[] = included.map((c) => ({
    id: c.id,
    label: isSampleData ? `Sample listing · ${c.addressLabel}` : c.addressLabel,
    detail: `${formatCurrency(c.salePrice)} · ${c.sqft.toLocaleString("en-US")} sq ft`,
    value: c.salePrice / c.sqft,
  }));
  return { dots, medianPerSqft: median(dots.map((dot) => dot.value)) };
}

export default function PropertyValuation({ onNavigate }: PanelProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const market = useMarketDataSource();
  const { property } = connectedProperty;
  const isOwnHome = useOpenProperty().ownRecord !== null;
  const { canConnect } = useWorkspace();
  const isSynced = property?.data_sync_status === "synced";
  const lookedUpOn = market.source === "live" ? market.data?.current_avm_as_of ?? null : null;
  const { dots, medianPerSqft } = useIncludedComparables(evidence.isSampleData);
  // The starting size says nothing about this property, so no figure rests on it.
  const knownSqft = evidence.isStartingArea ? 0 : assumptions.livingAreaSqft;
  const askingPerSqft = knownSqft > 0 ? evidence.askingPrice / knownSqft : null;

  return (
    <div>
      <SectionHeader
        level="view"
        eyebrow="Estimated value"
        title="How does the list price compare with the estimate?"
        description={evidence.sourceLabel}
        action={!isSynced && (canConnect || property) ? <TextAction onClick={() => onNavigate("properties")} className="no-print">{property ? "See update status" : "Connect a real property"}</TextAction> : undefined}
      />
      <div className={SPACE.stack}>
        <SpectrumCard>
          <ValuationSpectrum evidence={evidence} />
          <StartingSizeNote evidence={evidence} sqft={assumptions.livingAreaSqft} onNavigate={onNavigate} />
        </SpectrumCard>
        <div className={`${SPACE.cards} md:grid-cols-2`}>
          <PricePerSqft evidence={evidence} sqft={knownSqft} compMedianPerSqft={medianPerSqft} lookedUpOn={lookedUpOn} />
          <Reliability evidence={evidence} compCount={evidence.compRange?.count ?? 0} />
        </div>
        <ComparableSpread dots={dots} priceName={askingNote(evidence) === undefined ? "The list price" : "The price in use"} askingPerSqft={askingPerSqft} medianPerSqft={medianPerSqft} lookedUpOn={lookedUpOn} isSample={evidence.isSampleData} />

        {/* Outside the sample block below: these are the user's, not sample figures. */}
        {isOwnHome && <Characteristics kind="own" onNavigate={onNavigate} />}

        {market.isLoading ? (
          <Skeleton label="Loading comparable listings">
            <SkeletonShape variant="strip" columns={4} />
            <SkeletonShape variant="table" rows={5} columns={6} />
          </Skeleton>
        ) : (
          <SourcedContent sourced={market} subject="comparable listings" onNavigate={onNavigate}>
            {(data, isDemo) => (
              <div className={SPACE.stack}>
                {!isOwnHome && <Characteristics kind={isDemo ? "sample" : "connected"} onNavigate={onNavigate} />}
                <ComparablesCard data={data} isDemo={isDemo} onNavigate={onNavigate} />
                <Fold title="Adjusted comparables" detail="Each asking price adjusted to match this property, then combined with the computer estimate">
                  <AdjustedComparisons />
                </Fold>
              </div>
            )}
          </SourcedContent>
        )}

        <Fold title="House prices across the state" detail="A state-wide index, quarter by quarter">
          <PriceHistory />
        </Fold>
        <DisclaimerBanner variant="compact" onDark />
      </div>
    </div>
  );
}
