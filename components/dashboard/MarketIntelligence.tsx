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
import { median, seriesChange } from "../../lib/chartScale";
import TrendChart from "./charts/TrendChart";
import { Disclosure, Eyebrow, SourceNote, TextAction, formatCurrency } from "./ui";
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

const MAP_LEGEND = [
  { label: "This property", color: COLORS.gold },
  { label: "Comparable listing", color: COLORS.moss },
  { label: "Rental listing", color: COLORS.ochre },
];

function formatQuarter(isoDate: string): string {
  const [year, month] = isoDate.split("-").map(Number);
  return Number.isFinite(year) && Number.isFinite(month) ? `Q${Math.ceil(month / 3)} ${year}` : isoDate;
}

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? isoDate : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
}

/** The headline above a trend: how far the series moved, and over what span. */
function TrendHeadline({ values, from, to, positiveIsGood }: { values: number[]; from: string; to: string; positiveIsGood?: boolean }) {
  const change = seriesChange(values);
  if (!change || change.percent === null) return null;
  const rising = change.percent > 0;
  const color = positiveIsGood === undefined || change.percent === 0 ? COLORS.ink : rising === positiveIsGood ? COLORS.moss : COLORS.clay;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 mb-5">
      <span className="tabular-nums" style={{ fontFamily: FONT_FAMILY.display, fontSize: "2rem", lineHeight: 1, color }}>
        {rising ? "+" : change.percent < 0 ? "−" : ""}
        {Math.abs(change.percent).toFixed(1)}%
      </span>
      <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {from} to {to}
      </span>
    </p>
  );
}

export function PriceTrendPanel({ trend }: { trend: PriceTrend }) {
  const points = trend.points.map((p) => ({ label: formatQuarter(p.quarter_end), value: p.index_value }));
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <Eyebrow className="mb-0">House prices across {trend.state}</Eyebrow>
        <span className="text-[10.5px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.12em" }}>
          State level · quarterly
        </span>
      </div>
      {trend.has_sufficient_history ? (
        <>
          <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} />
          <TrendChart points={points} color={COLORS.gold} metric={`House price index, ${trend.state}`} formatValue={(v) => v.toFixed(1)} />
        </>
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough FHFA history is loaded yet for {trend.state} to show a trend.
        </p>
      )}
      <div className="mt-3">
        <SourceNote>
          FHFA House Price Index for {trend.state}, a government series. It covers the whole state, not this
          neighbourhood or ZIP code, and it is an index: read the movement, not the number as a price.
        </SourceNote>
      </div>
    </div>
  );
}

export function RentalTrendPanel({ trend }: { trend: RentalTrend }) {
  const points = trend.points.map((p) => ({ label: formatShortDate(p.recorded_at), value: p.monthly_rent }));
  return (
    <div>
      <Eyebrow className="mb-4">This property&apos;s rent estimate over time</Eyebrow>
      {trend.has_sufficient_history ? (
        <>
          <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} positiveIsGood />
          <TrendChart points={points} color={COLORS.moss} metric="Estimated monthly rent" formatValue={formatCurrency} />
        </>
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough history yet. A rent estimate is recorded on every sync, so this builds up over time.{" "}
          {trend.points.length === 1 && `Current estimate: ${formatCurrency(trend.points[0].monthly_rent)}.`}
        </p>
      )}
      <div className="mt-3">
        <SourceNote>
          RentCast&apos;s rent estimate for this address, recorded at each sync. A trend needs at least two recordings;
          nothing is extrapolated from one.
        </SourceNote>
      </div>
    </div>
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
