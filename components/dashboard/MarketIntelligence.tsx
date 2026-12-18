"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Market Research -> Local market: an evidence-conditional market reading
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
import { Disclosure, Eyebrow, Panel, SectionTitle, SourceNote, TextAction, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

// Leaflet reads `window` at module load -- must never run during SSR.
const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => (
    <div
      className="flex items-center justify-center rounded-sm"
      style={{ height: 360, backgroundColor: COLORS.slateSoft }}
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

const MAP_LEGEND = [
  { label: "This property", color: COLORS.gold },
  { label: "Comparable listing", color: COLORS.moss },
  { label: "Rental listing", color: COLORS.ochre },
];

function TrendLineChart({
  points, color, formatValue,
}: { points: { label: string; value: number }[]; color: string; formatValue: (v: number) => string }) {
  const width = 560;
  const height = 160;
  const padding = 30;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const range = Math.max(...values) - minVal || 1;

  const xFor = (i: number) => padding + (i / Math.max(points.length - 1, 1)) * (width - padding * 2);
  const yFor = (v: number) => height - padding - ((v - minVal) / range) * (height - padding * 2);
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i)} ${yFor(p.value)}`).join(" ");

  // Show at most ~6 x-axis labels regardless of point count, to avoid
  // overlapping text when a trend eventually accumulates many points.
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Trend chart">
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" />
      {points.map((p, i) => (
        <g key={`${p.label}-${i}`}>
          <circle cx={xFor(i)} cy={yFor(p.value)} r="3" fill={color}>
            <title>{`${p.label}: ${formatValue(p.value)}`}</title>
          </circle>
          {i % labelEvery === 0 && (
            <text x={xFor(i)} y={height - 8} textAnchor="middle" fontSize="9" fill={COLORS.inkMuted} fontFamily={FONT_FAMILY.mono}>
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function PriceTrendPanel({ trend }: { trend: PriceTrend }) {
  return (
    <Panel>
      <div className="flex items-center justify-between mb-1">
        <SectionTitle className="mb-0">Local price trend</SectionTitle>
        <span
          className="text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm"
          style={{ backgroundColor: COLORS.slateSoft, color: COLORS.slate, fontFamily: FONT_FAMILY.body }}
        >
          {trend.state} state-level
        </span>
      </div>
      <p className="text-[11px] mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        FHFA&apos;s quarterly House Price Index for {trend.state} -- a real government data series, but state-wide,
        not specific to your neighborhood or ZIP code. The line shows relative movement only; the underlying index
        value is unitless.
      </p>
      {trend.has_sufficient_history ? (
        <TrendLineChart
          points={trend.points.map((p) => ({ label: p.quarter_end.slice(0, 7), value: p.index_value }))}
          color={COLORS.gold}
          formatValue={(v) => v.toFixed(2)}
        />
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough FHFA history is loaded yet for {trend.state} to show a trend.
        </p>
      )}
    </Panel>
  );
}

export function RentalTrendPanel({ trend }: { trend: RentalTrend }) {
  return (
    <Panel>
      <SectionTitle className="mb-1">Rental trend</SectionTitle>
      <p className="text-[11px] mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Your property&apos;s own real rent estimate, recorded at every sync. This starts empty for every property
        and only grows over time -- a trend needs at least two real snapshots, so nothing here is extrapolated from
        a single data point.
      </p>
      {trend.has_sufficient_history ? (
        <TrendLineChart
          points={trend.points.map((p) => ({ label: p.recorded_at.slice(5), value: p.monthly_rent }))}
          color={COLORS.moss}
          formatValue={formatCurrency}
        />
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough history yet -- rent estimates are recorded on every sync cycle, so this will build up over
          time. {trend.points.length === 1 && `Current estimate: ${formatCurrency(trend.points[0].monthly_rent)}.`}
        </p>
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
  const items = [
    { label: "Median comparable price", value: medianPrice !== null ? formatCurrency(medianPrice) : "—" },
    { label: "Median price per sq ft", value: medianPerSqft !== null ? `$${medianPerSqft.toFixed(0)}` : "—" },
    { label: "Median days on market", value: medianDaysOnMarket !== null ? `${medianDaysOnMarket} days` : "—" },
    { label: "Inventory (estimated)", value: inventoryLevel !== null ? inventoryLevel[0].toUpperCase() + inventoryLevel.slice(1) : "—" },
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 lg:grid-cols-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {items.map((item) => (
          <div key={item.label} className="py-4 pr-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <dt className="text-[10.5px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.1em" }}>{item.label}</dt>
            <dd className="mt-1 text-2xl" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.ink }}>{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        From the {compCount} comparable listing{compCount === 1 ? "" : "s"} RentCast returned for this address — listing prices, not
        confirmed sale prices. Absorption rate and transaction counts are not available from the connected sources.
      </p>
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
  if (findings.length === 0) {
    return (
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Not enough market evidence for a reading yet.
      </p>
    );
  }
  return (
    <ol className="grid md:grid-cols-3 gap-x-10">
      {findings.map((f) => (
        <li key={f.key} className="py-5" style={{ borderTop: `2px solid ${TONE_COLOR[f.tone]}` }}>
          <h3 className="text-xl leading-snug" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.ink }}>{f.title}</h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{f.meaning}</p>
          <p className="mt-3 text-[11px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkFaint }}>{f.evidence}</p>
        </li>
      ))}
    </ol>
  );
}

function ConnectFirst({ onNavigate }: { onNavigate: PanelProps["onNavigate"] }) {
  return (
    <div className="max-w-xl">
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Market research is built only from a real property&apos;s synced data — comparable listings, days on market, inventory
        and the state price index. Nothing is shown for the sample property rather than made-up statistics.
      </p>
      <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property on the Overview</TextAction>
    </div>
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
    if (marketDataLoading || intelLoading) {
      return <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Loading market data…</p>;
    }
    if (marketDataError || intelError || !marketData || !marketIntelligence) {
      return <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>Could not load market data right now. Try again shortly.</p>;
    }
    return (
      <>
        <section aria-label="Market reading">
          <Eyebrow className="mb-4">What the evidence suggests</Eyebrow>
          <MarketReading findings={findings} />
          <Disclosure summary="How these readings are made">
            Supply: low inventory with a median under {MARKET_RULES.fastSaleDays} days on market reads as tight; high inventory with
            over {MARKET_RULES.slowSaleDays} days reads as favouring buyers; anything else is reported as mixed. Prices: the state
            price index&apos;s change over the last four quarters — over +{MARKET_RULES.risingIndexPercent}% rising, under{" "}
            {MARKET_RULES.fallingIndexPercent}% falling. Pricing: your asking price against the comparables&apos; median price per
            sq ft × this home&apos;s size, called out beyond ±{MARKET_RULES.pricingBandPercent}%.
          </Disclosure>
        </section>

        <section aria-label="Local market statistics">
          <Eyebrow className="mb-4">Supply & selling speed</Eyebrow>
          <LocalMarketStats
            comparables={marketData.comparables}
            medianDaysOnMarket={marketData.market_velocity.median_days_on_market}
            compCount={marketData.market_velocity.comp_count}
            inventoryLevel={marketData.market_velocity.estimated_inventory_level}
          />
        </section>

        <section aria-label="Map">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
            <Eyebrow className="mb-0">Comparables around this address</Eyebrow>
            <div className="flex gap-4">
              {MAP_LEGEND.map((item) => (
                <span key={item.label} className="flex items-center gap-1.5 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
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
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Coordinates aren&apos;t available for this property yet — the next sync adds them.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-6">
            <TextAction onClick={() => onNavigate("valuation")}>Comparable listings in detail</TextAction>
            <TextAction onClick={() => onNavigate("rental")}>Rental comparables & rent trend</TextAction>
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
    <div className="flex flex-col gap-14">
      <header className="max-w-3xl">
        <Eyebrow>Market research</Eyebrow>
        <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08, color: COLORS.ink }}>
          What is the market around this address doing?
        </h2>
      </header>
      {body}
    </div>
  );
}
