"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Market Research, Local market: an evidence-conditional market reading
 * (lib/marketInterpretation), supply and selling speed, the comparables
 * map and the state price index. Rental comparables and the rent trend
 * live in the Rental Analysis section (RentalTrendPanel is exported for it). Combines TWO real
 * endpoints deliberately, rather than duplicating either:
 *   - GET /properties/{id}/market-data (usePropertyMarketData): subject
 *     coordinates, sale comparables, market_velocity (days on market /
 *     inventory) -- already fetched elsewhere in this dashboard.
 *   - GET /properties/{id}/market-intelligence (useMarketIntelligence):
 *     rental comparables, the state-level FHFA price trend, and the
 *     rental-estimate trend -- real data no other tab exposes.
 *
 * "Local market statistics" below are computed client-side from this
 * property's own real sale comparables (median/average price, average
 * $/sqft) -- derived from already-fetched real data, never fabricated.
 *
 * Every section follows Task 5's "clearly distinguish real, estimated and
 * unavailable information" requirement: a metric with no reliable data
 * renders an explicit "not available" / "not enough history yet" state
 * rather than a placeholder or a guess.
 */

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import type { ComparableSale, PriceTrend, RentalTrend } from "../../lib/api/client";
import { useMarketIntelligence, usePropertyMarketData } from "../../lib/api/hooks";
import { useAssumptions } from "./AssumptionsContext";
import { MARKET_RULES, interpretMarket, type FindingTone, type MarketFinding } from "../../lib/marketInterpretation";
import LineChart from "./LineChart";
import {
  Disclosure, NothingYet, Panel, SectionTitle, SourceNote, Stat, Stats, Text, TextAction, ViewHeader,
  CONNECT_LABEL, HAS_DATA_SERVICE, cannotLoad, formatCurrency, goToConnectForm, plainSentence,
} from "./ui";
import type { PanelProps } from "./PremiumDashboard";

// Leaflet reads `window` at module load -- must never run during SSR.
const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => (
    <div
      className="flex items-center justify-center rounded"
      style={{ height: 360, backgroundColor: COLORS.paper }}
    >
      <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Loading map…
      </span>
    </div>
  ),
});

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The same three marks as on the map: they differ in shape, not only in colour. */
const MAP_LEGEND = [
  { label: "This property", style: { backgroundColor: COLORS.gold, boxShadow: `inset 0 0 0 2px ${COLORS.ink}` } },
  { label: "Comparable listing", style: { backgroundColor: COLORS.forest } },
  { label: "Rental listing", style: { boxShadow: `inset 0 0 0 2px ${COLORS.ink}` } },
];

/** "2025-06-30" as "Jun 2025". */
function monthLabel(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" });
}

export function PriceTrendPanel({ trend }: { trend: PriceTrend }) {
  return (
    <Panel>
      <SectionTitle className="mb-1">Price trend across {trend.state}</SectionTitle>
      <Text className="mb-5">
        FHFA&apos;s quarterly House Price Index for {trend.state}: a real government data series, but state-wide,
        not specific to your neighborhood or ZIP code. The line shows relative movement only; the underlying index
        value is unitless.
      </Text>
      {trend.has_sufficient_history ? (
        <LineChart
          name={`FHFA House Price Index, ${trend.state}, by quarter`}
          points={trend.points.map((p) => ({ label: monthLabel(p.quarter_end), value: p.index_value }))}
          formatValue={(v) => v.toFixed(2)}
        />
      ) : (
        <Text tone="ink">Not enough FHFA history is loaded yet for {trend.state} to show a trend.</Text>
      )}
    </Panel>
  );
}

export function RentalTrendPanel({ trend }: { trend: RentalTrend }) {
  return (
    <Panel>
      <SectionTitle className="mb-1">Rent trend</SectionTitle>
      <Text className="mb-5">
        Your property&apos;s own real rent estimate, recorded at every sync. This starts empty for every property
        and only grows over time. A trend needs at least two real snapshots, so nothing here is extrapolated from
        a single data point.
      </Text>
      {trend.has_sufficient_history ? (
        <LineChart
          name="Monthly rent estimate at each sync"
          points={trend.points.map((p) => ({ label: monthLabel(p.recorded_at), value: p.monthly_rent }))}
          formatValue={formatCurrency}
        />
      ) : (
        <Text tone="ink">
          Not enough history yet. Rent estimates are recorded on every sync cycle, so this will build up over
          time.{trend.points.length === 1 && ` Current estimate: ${formatCurrency(trend.points[0].monthly_rent)}.`}
        </Text>
      )}
    </Panel>
  );
}

function LocalMarketStats({
  comparables, medianDaysOnMarket, compCount, inventoryLevel,
}: {
  comparables: ComparableSale[];
  medianDaysOnMarket: number | null;
  compCount: number;
  inventoryLevel: "low" | "medium" | "high" | null;
}) {
  const prices = comparables.map((c) => c.listing_price).filter((p): p is number => p !== null);
  const pricesPerSqft = comparables
    .filter((c) => c.listing_price !== null && c.square_footage !== null && c.square_footage > 0)
    .map((c) => (c.listing_price as number) / (c.square_footage as number));
  const medianPrice = median(prices);
  const medianPerSqft = median(pricesPerSqft);
  const missing = "Not available";
  return (
    <div>
      <Stats across={4}>
        <Stat label="Median comparable price" value={medianPrice !== null ? formatCurrency(medianPrice) : missing} />
        <Stat label="Median price per sq ft" value={medianPerSqft !== null ? `$${medianPerSqft.toFixed(0)}` : missing} />
        <Stat label="Median days on market" value={medianDaysOnMarket !== null ? `${medianDaysOnMarket} days` : missing} />
        <Stat label="Inventory (estimated)" value={inventoryLevel !== null ? inventoryLevel[0].toUpperCase() + inventoryLevel.slice(1) : missing} />
      </Stats>
      <div className="mt-3">
        <SourceNote>
          From the {compCount} comparable listing{compCount === 1 ? "" : "s"} RentCast returned for this address. These are listing
          prices, not confirmed sale prices. Absorption rate and transaction counts are not available from the connected sources.
        </SourceNote>
      </div>
    </div>
  );
}

const TONE_COLOR: Record<FindingTone, string> = {
  positive: COLORS.moss,
  neutral: COLORS.slate,
  caution: COLORS.ochre,
  risk: COLORS.clay,
};

function MarketReading({ findings }: { findings: MarketFinding[] }) {
  if (findings.length === 0) return <Text>Not enough market evidence for a reading yet.</Text>;
  return (
    <ol className="grid gap-x-10 md:grid-cols-3">
      {findings.map((f) => (
        <li key={f.key} className="relative py-5 pl-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <span aria-hidden="true" className="ws-mark absolute left-0 top-[30px] h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TONE_COLOR[f.tone] }} />
          <h4 className="text-xl leading-snug" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 700, color: COLORS.ink }}>{f.title}</h4>
          <Text className="mt-2">{plainSentence(f.meaning)}</Text>
          <p className="mt-3 text-[13px] leading-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkFaint }}>{f.evidence.charAt(0).toUpperCase() + f.evidence.slice(1)}</p>
        </li>
      ))}
    </ol>
  );
}

function ConnectFirst({ onNavigate }: { onNavigate: PanelProps["onNavigate"] }) {
  return (
    <NothingYet action={CONNECT_LABEL} onAction={() => goToConnectForm(onNavigate)}>
      {HAS_DATA_SERVICE
        ? "Market research is built only from a connected property's synced data: comparable listings, days on market, inventory and the state price index. For the sample property nothing is shown rather than made-up statistics."
        : "Planned. Market research will be built only from a connected property's synced data: comparable listings, days on market, inventory and the state price index. For the sample property nothing is shown rather than made-up statistics."}
    </NothingYet>
  );
}

export default function MarketIntelligence({ onNavigate }: PanelProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId ?? undefined;

  const { marketData, error: marketDataError, isLoading: marketDataLoading } = usePropertyMarketData(propertyId, isSynced);
  const { marketIntelligence, error: intelError, isLoading: intelLoading } = useMarketIntelligence(propertyId, isSynced);

  const findings = useMemo(() => {
    if (!marketData || !marketIntelligence) return [];
    const perSqft = marketData.comparables
      .filter((c) => c.listing_price !== null && c.square_footage !== null && c.square_footage > 0)
      .map((c) => (c.listing_price as number) / (c.square_footage as number));
    return interpretMarket({
      medianDaysOnMarket: marketData.market_velocity.median_days_on_market,
      inventoryLevel: marketData.market_velocity.estimated_inventory_level,
      priceIndex: marketIntelligence.price_trend.has_sufficient_history
        ? marketIntelligence.price_trend.points.map((p) => ({ date: p.quarter_end, value: p.index_value }))
        : [],
      askingPrice: assumptions.homeValue,
      compMedianPricePerSqft: median(perSqft),
      subjectSqft: assumptions.livingAreaSqft,
    });
  }, [marketData, marketIntelligence, assumptions.homeValue, assumptions.livingAreaSqft]);

  const hasSubjectCoords = marketData?.subject_latitude != null && marketData?.subject_longitude != null;

  const body = (() => {
    if (!connectedProperty.propertyId || !isSynced) return <ConnectFirst onNavigate={onNavigate} />;
    const error = marketDataError ?? intelError;
    if (!error && (marketDataLoading || intelLoading)) {
      return <Text>Loading market data…</Text>;
    }
    if (error || !marketData || !marketIntelligence) {
      return <Text tone="ink">{cannotLoad("market data", error)}</Text>;
    }
    return (
      <>
        <section aria-label="Market reading">
          <SectionTitle className="mb-4">What the evidence suggests</SectionTitle>
          <MarketReading findings={findings} />
          <Disclosure summary="How these readings are made">
            Supply: low inventory with a median under {MARKET_RULES.fastSaleDays} days on market reads as tight; high inventory with
            over {MARKET_RULES.slowSaleDays} days reads as favoring buyers; anything else is reported as mixed. Prices: the state
            price index&apos;s change over the last four quarters, over +{MARKET_RULES.risingIndexPercent}% rising, under{" "}
            {MARKET_RULES.fallingIndexPercent}% falling. Pricing: your asking price against the comparables&apos; median price per
            sq ft × this home&apos;s size, called out beyond ±{MARKET_RULES.pricingBandPercent}%.
          </Disclosure>
        </section>

        <section aria-label="Local market statistics">
          <SectionTitle className="mb-1">Supply and selling speed</SectionTitle>
          <LocalMarketStats
            comparables={marketData.comparables}
            medianDaysOnMarket={marketData.market_velocity.median_days_on_market}
            compCount={marketData.market_velocity.comp_count}
            inventoryLevel={marketData.market_velocity.estimated_inventory_level}
          />
        </section>

        <section aria-label="Map">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <SectionTitle className="">Comparables around this address</SectionTitle>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {MAP_LEGEND.map((item) => (
                <span key={item.label} className="flex items-center gap-1.5 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full" style={item.style} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          {hasSubjectCoords ? (
            <ComparableSalesMap
              subjectLatitude={marketData.subject_latitude as number}
              subjectLongitude={marketData.subject_longitude as number}
              saleComparables={marketData.comparables}
              rentalComparables={marketIntelligence.rental_comparables}
            />
          ) : (
            <Text>Coordinates aren&apos;t available for this property yet. The next sync adds them.</Text>
          )}
          <div className="mt-3 flex flex-wrap gap-x-6">
            <TextAction onClick={() => onNavigate("valuation")}>Comparable listings in detail</TextAction>
            <TextAction onClick={() => onNavigate("rental")}>Rental comparables and rent trend</TextAction>
          </div>
        </section>

        <section aria-label="Price history">
          <PriceTrendPanel trend={marketIntelligence.price_trend} />
        </section>

        <SourceNote>
          Comparable listings, days on market and inventory: RentCast. Price index: FHFA House Price Index (state level). Map tiles
          © OpenStreetMap contributors.
        </SourceNote>
      </>
    );
  })();

  return (
    <div className="flex flex-col gap-12 lg:gap-14">
      <ViewHeader title="What is the market around this address doing?" />
      {body}
    </div>
  );
}
