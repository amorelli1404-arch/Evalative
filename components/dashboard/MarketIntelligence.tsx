"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Task 5: a dedicated market intelligence section -- comparable sales map,
 * rental comparables, local price trends, rental trends, days on market,
 * housing inventory, and local market statistics. Combines TWO real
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
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import type { ComparableSale, PriceTrend, RentalTrend } from "../../lib/api/client";
import { useMarketIntelligence, usePropertyMarketData } from "../../lib/api/hooks";
import { useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Panel, SectionTitle, StatRow, formatCurrency } from "./ui";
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

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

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

function PriceTrendPanel({ trend }: { trend: PriceTrend }) {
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

function RentalTrendPanel({ trend }: { trend: RentalTrend }) {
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

function LocalMarketStatsPanel({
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
  const averagePricePerSqft = average(pricesPerSqft);

  return (
    <Panel>
      <SectionTitle className="mb-1">Local market statistics</SectionTitle>
      <p className="text-[11px] mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Derived from your {compCount} real comparable sale{compCount === 1 ? "" : "s"} -- not a separate data feed.
      </p>
      <StatRow label="Median comp sale price" value={medianPrice !== null ? formatCurrency(medianPrice) : "Not available"} />
      <StatRow
        label="Average price per sq ft"
        value={averagePricePerSqft !== null ? `$${averagePricePerSqft.toFixed(0)}` : "Not available"}
      />
      <StatRow label="Median days on market" value={medianDaysOnMarket !== null ? `${medianDaysOnMarket} days` : "Not available"} />
      <StatRow
        label="Estimated inventory"
        value={inventoryLevel !== null ? inventoryLevel[0].toUpperCase() + inventoryLevel.slice(1) : "Not available"}
      />
    </Panel>
  );
}

function ConnectFirstPanel({ onNavigate }: { onNavigate: PanelProps["onNavigate"] }) {
  return (
    <Panel>
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Connect and sync a real property first -- market intelligence is built entirely from your actual property&apos;s
        real comparables and market data, not sample numbers.
      </p>
      <button
        onClick={() => onNavigate("overview")}
        className="mt-3 text-xs underline"
        style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
      >
        Go to the Overview tab to connect a property
      </button>
    </Panel>
  );
}

export default function MarketIntelligence({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId ?? undefined;

  const { marketData, error: marketDataError, isLoading: marketDataLoading } = usePropertyMarketData(propertyId, isSynced);
  const { marketIntelligence, error: intelError, isLoading: intelLoading } = useMarketIntelligence(propertyId, isSynced);

  const hasSubjectCoords = marketData?.subject_latitude !== null && marketData?.subject_longitude !== null;

  const legend = useMemo(
    () => [
      { label: "Your property", color: COLORS.gold },
      { label: "Sale comp", color: COLORS.moss },
      { label: "Rental comp", color: COLORS.ochre },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionTitle className="mb-1">Market intelligence</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Comparable sales and rentals, local price and rent trends, and market velocity -- built from your
          connected property&apos;s real synced data. Any metric without reliable data is shown as unavailable,
          never estimated silently.
        </p>
      </div>

      {!connectedProperty.propertyId || !isSynced ? (
        <ConnectFirstPanel onNavigate={onNavigate} />
      ) : marketDataLoading || intelLoading ? (
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Loading real market intelligence…
          </p>
        </Panel>
      ) : marketDataError || intelError || !marketData || !marketIntelligence ? (
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            Could not load market intelligence right now. Try again shortly.
          </p>
        </Panel>
      ) : (
        <>
          <div>
            <div className="flex items-center justify-between mb-3">
              <SectionTitle className="mb-0">Comparable sales & rentals map</SectionTitle>
              <div className="flex gap-3">
                {legend.map((item) => (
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
              <Panel>
                <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                  Location coordinates are not available for this property yet -- the next sync cycle will add them.
                </p>
              </Panel>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <LocalMarketStatsPanel
              comparables={marketData.comparables}
              medianDaysOnMarket={marketData.market_velocity.median_days_on_market}
              compCount={marketData.market_velocity.comp_count}
              inventoryLevel={marketData.market_velocity.estimated_inventory_level}
            />

            <Panel>
              <SectionTitle className="mb-1">Rental comparables</SectionTitle>
              <p className="text-[11px] mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Comparable rental listings used to derive your rent estimate.
              </p>
              {marketIntelligence.rental_comparables.length === 0 ? (
                <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                  No rental comparables available yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {marketIntelligence.rental_comparables.map((comp, i) => (
                    <div
                      key={`${comp.formatted_address}-${i}`}
                      className="flex justify-between gap-3 text-sm pb-2"
                      style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body }}
                    >
                      <span style={{ color: COLORS.ink }}>{comp.formatted_address}</span>
                      <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted, whiteSpace: "nowrap" }}>
                        {comp.listing_rent !== null ? `${formatCurrency(comp.listing_rent)}/mo` : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <PriceTrendPanel trend={marketIntelligence.price_trend} />
            <RentalTrendPanel trend={marketIntelligence.rental_trend} />
          </div>

          <p className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            <Eyebrow className="mb-1 inline">Data sources</Eyebrow> Comparable sales and rentals, days on market and
            inventory level come from RentCast. The price trend comes from FHFA&apos;s House Price Index. Map tiles
            are &copy; OpenStreetMap contributors.
          </p>
        </>
      )}
    </div>
  );
}
