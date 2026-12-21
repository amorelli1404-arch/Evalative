"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Market Research -> Local market: an evidence-conditional market reading
 * (lib/marketInterpretation), supply and selling speed, the comparables
 * map, the ZIP code's monthly history (LocalMarketHistory) and the state
 * price index. Rental comparables and the rent trend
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

import { useMemo } from "react";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import type { ComparableSale, PriceTrend, RentalTrend, ValuationReport } from "../../lib/api/client";
import { useAssumptions } from "./AssumptionsContext";
import { MARKET_RULES, interpretMarket, type FindingTone, type MarketFinding } from "../../lib/marketInterpretation";
import { formatPercent, median, seriesChange } from "../../lib/chartScale";
import { formatMonthName, monthStartDate } from "../../lib/marketHistory";
import TrendChart from "./charts/TrendChart";
import LocalMarketHistory from "./LocalMarketHistory";
import MarketMapExplorer, { DEMO_SUBJECT_LABEL } from "./MarketMapExplorer";
import SellingSpeed from "./SellingSpeed";
import SourcedContent from "./SourcedContent";
import { SourceLine, UnavailableState } from "./states";
import { combineSources, useMarketDataSource, useMarketIntelligenceSource, useValuationReportSource } from "./usePropertyData";
import { Disclosure, Eyebrow, SourceNote, TextAction, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const mapLegend = (isDemo: boolean) => [
  { label: isDemo ? DEMO_SUBJECT_LABEL : "This property", color: COLORS.accent },
  { label: "Sale listing", color: COLORS.moss },
  { label: "Rental listing", color: COLORS.ochre },
];

const PERCENT = 100;

/** Area figures a reader would look for here that no connected source provides. Said plainly, never estimated. */
const AREA_GAPS = [
  { what: "Area rent trend", why: "No connected source reports how rents across this area have moved over time. The rent estimate history under Rental analysis is for this property only." },
  { what: "Population", why: "No connected source reports how many people live in this area or how that is changing, so population growth is not part of any reading here." },
  { what: "Employment", why: "No connected source reports local jobs or unemployment, so the strength of the local job market is not shown or assumed." },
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
      <span className="tabular-nums" style={{ ...TYPE.figureLarge, color }}>
        {rising ? "+" : change.percent < 0 ? "−" : ""}
        {Math.abs(change.percent).toFixed(1)}%
      </span>
      <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {from} to {to}
      </span>
    </p>
  );
}

export function PriceTrendPanel({ trend, isDemo = false }: { trend: PriceTrend; isDemo?: boolean }) {
  const points = trend.points.map((p) => ({ label: formatQuarter(p.quarter_end), value: p.index_value }));
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <Eyebrow className="mb-0">House prices across {isDemo ? "the state" : trend.state}</Eyebrow>
        <span className="text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
          State level · quarterly
        </span>
      </div>
      {trend.has_sufficient_history ? (
        <>
          <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} />
          <TrendChart points={points} color={COLORS.accent} metric={isDemo ? "House price index" : `House price index, ${trend.state}`} formatValue={(v) => v.toFixed(1)} axisCaption="Index level, not a price" isDemo={isDemo} />
        </>
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough FHFA history is loaded yet for {trend.state} to show a trend.
        </p>
      )}
      <div className="mt-3">
        <SourceLine
          source="FHFA House Price Index"
          asOf={trend.points.length > 0 ? trend.points[trend.points.length - 1].quarter_end : null}
          limitation="It covers a whole state, not this neighborhood or ZIP code, and it is an index: read the movement, not the number as a price"
          isDemo={isDemo}
        />
      </div>
    </div>
  );
}

export function RentalTrendPanel({ trend, isDemo = false }: { trend: RentalTrend; isDemo?: boolean }) {
  const points = trend.points.map((p) => ({ label: formatShortDate(p.recorded_at), value: p.monthly_rent }));
  return (
    <div>
      <Eyebrow className="mb-4">This property&apos;s rent estimate over time</Eyebrow>
      {trend.has_sufficient_history ? (
        <>
          <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} positiveIsGood />
          <TrendChart points={points} color={COLORS.moss} metric="Estimated monthly rent" formatValue={formatCurrency} axisCaption="Estimated rent, $ per month" isDemo={isDemo} />
        </>
      ) : (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Not enough history yet. A rent estimate is recorded on every sync, so this builds up over time.{" "}
          {trend.points.length === 1 && `Current estimate: ${formatCurrency(trend.points[0].monthly_rent)}.`}
        </p>
      )}
      <div className="mt-3">
        <SourceLine
          source="RentCast"
          asOf={trend.points.length > 0 ? trend.points[trend.points.length - 1].recorded_at : null}
          limitation="The rent estimate is recorded at each sync; a trend needs at least two recordings and nothing is extrapolated from one"
          isDemo={isDemo}
        />
      </div>
    </div>
  );
}

function LocalMarketStats({
  comparables, medianDaysOnMarket, compCount, inventoryLevel, isDemo,
}: {
  comparables: ComparableSale[];
  medianDaysOnMarket: number | null;
  compCount: number;
  inventoryLevel: "low" | "medium" | "high" | null;
  isDemo: boolean;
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
            <dt className="text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.06em" }}>{item.label}</dt>
            <dd className="mt-1 text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        From the {compCount} comparable listing{compCount === 1 ? "" : "s"} {isDemo ? "in the demo data" : "RentCast returned for this address"} — listing prices, not
        confirmed sale prices. Absorption rate and transaction counts are not available from the connected sources.
      </p>
    </div>
  );
}

type MarketConditions = NonNullable<ValuationReport["market_conditions"]>;

/** One line on the ZIP code around the listings, from its own monthly source. Only for a connected property. */
function ZipContext({ market, onOpen }: { market: MarketConditions; onOpen: () => void }) {
  const priceCuts = market.price_reduced_share === null
    ? "the share of listings with a price cut was not reported"
    : `${formatPercent(market.price_reduced_share * PERCENT, 0)} of listings had a price cut`;
  return (
    <div className="mt-5">
      <p style={{ ...TYPE.body, color: COLORS.ink }}>
        Across ZIP code {market.zip_code}, {formatMonthName(market.as_of_month)}: {priceCuts}.
      </p>
      <SourceLine
        className="mt-1"
        source={market.attribution}
        asOf={monthStartDate(market.as_of_month)}
        limitation={market.low_sample_warning ? "Few homes are listed here, so treat this figure with caution" : null}
      />
      <TextAction className="mt-2" onClick={onOpen}>More about this ZIP code</TextAction>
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
          <h3 className="text-xl leading-snug" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{f.title}</h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{f.meaning}</p>
          <p className="mt-3 text-[11px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkFaint }}>{f.evidence}</p>
        </li>
      ))}
    </ol>
  );
}

export default function MarketIntelligence({ onNavigate }: PanelProps) {
  const { assumptions } = useAssumptions();
  const sourced = combineSources(useMarketDataSource(), useMarketIntelligenceSource());
  const report = useValuationReportSource();
  const zipMarket = report.source === "live" ? report.data?.market_conditions ?? null : null;
  const marketData = sourced.data?.first;
  const marketIntelligence = sourced.data?.second;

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

  const body = (
    <SourcedContent sourced={sourced} subject="market data" lines={5} onNavigate={onNavigate}>
      {({ first: market, second: intelligence }, isDemo) => (
      <div className="flex flex-col gap-14">
        <section aria-label="Market reading">
          <Eyebrow className="mb-4">What the evidence suggests</Eyebrow>
          <MarketReading findings={findings} />
          <Disclosure summary="How these readings are made">
            Supply: low inventory with a median under {MARKET_RULES.fastSaleDays} days on market reads as tight; high inventory with
            over {MARKET_RULES.slowSaleDays} days reads as favoring buyers; anything else is reported as mixed. Prices: the state
            price index&apos;s change over the last four quarters — over +{MARKET_RULES.risingIndexPercent}% rising, under{" "}
            −{Math.abs(MARKET_RULES.fallingIndexPercent)}% falling. Pricing: your asking price against the comparables&apos; median price per
            sq ft × this home&apos;s size, called out beyond ±{MARKET_RULES.pricingBandPercent}%.
          </Disclosure>
        </section>

        <section aria-label="Local market statistics">
          <Eyebrow className="mb-4">Supply & selling speed</Eyebrow>
          <LocalMarketStats
            comparables={market.comparables}
            medianDaysOnMarket={market.market_velocity.median_days_on_market}
            compCount={market.market_velocity.comp_count}
            inventoryLevel={market.market_velocity.estimated_inventory_level}
            isDemo={isDemo}
          />
        </section>

        <section aria-label="Time on the market">
          <SellingSpeed comparables={market.comparables} medianDaysOnMarket={market.market_velocity.median_days_on_market} isDemo={isDemo} />
        </section>

        <section aria-label="Map">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
            <Eyebrow className="mb-0">Listings around this address · select one for details</Eyebrow>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {mapLegend(isDemo).map((item) => (
                <span key={item.label} className="flex items-center gap-1.5 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          {market.subject_latitude !== null && market.subject_longitude !== null ? (
            <MarketMapExplorer
              subjectLatitude={market.subject_latitude}
              subjectLongitude={market.subject_longitude}
              saleComparables={market.comparables}
              rentalComparables={intelligence.rental_comparables}
              isDemo={isDemo}
            />
          ) : (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Coordinates aren&apos;t available for this property yet — the next sync adds them.
            </p>
          )}
          <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Every price is an asking price; no sold prices are available.</p>
          {isDemo && (
            <p className="mt-3 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre }}>
              Demo location. The pins are placed around a city center to show how the map works; none is a real listing or address.
            </p>
          )}
          {zipMarket && <ZipContext market={zipMarket} onOpen={() => onNavigate("neighborhood")} />}
          <div className="mt-3 flex flex-wrap gap-x-6">
            <TextAction onClick={() => onNavigate("valuation")}>Comparable listings in detail</TextAction>
            <TextAction onClick={() => onNavigate("rental")}>Rental comparables & rent trend</TextAction>
          </div>
        </section>

        <section aria-label="Local market history">
          <LocalMarketHistory />
        </section>

        <section aria-label="Price history">
          <PriceTrendPanel trend={intelligence.price_trend} isDemo={isDemo} />
        </section>

        <section aria-label="Area rents, population and jobs">
          <Eyebrow className="mb-4">Area rents, population & jobs</Eyebrow>
          <div className="flex flex-col gap-5">
            {AREA_GAPS.map((gap) => (
              <UnavailableState key={gap.what} what={gap.what}>{gap.why}</UnavailableState>
            ))}
          </div>
        </section>

        <SourceNote>
          {isDemo
            ? "For a connected property, listings, days on market and inventory come from RentCast and the price index from FHFA."
            : "Comparable listings, days on market and inventory: RentCast. Price index: FHFA House Price Index (state level)."}{" "}
          Map tiles © OpenStreetMap contributors.
        </SourceNote>
      </div>
      )}
    </SourcedContent>
  );

  return (
    <div className="flex flex-col gap-14">
      <header className="max-w-3xl">
        <Eyebrow>Market research</Eyebrow>
        <h2 style={{ ...TYPE.viewTitle, color: COLORS.ink }}>
          What is the market around this address doing?
        </h2>
      </header>
      {body}
    </div>
  );
}
