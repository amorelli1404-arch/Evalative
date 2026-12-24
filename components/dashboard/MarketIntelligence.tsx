"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Market Research -> Local market, from the address outward: the figures of
 * the listings around it, what they suggest and how long they have been for
 * sale, the listings themselves on a map, the ZIP code month by month
 * (LocalMarketHistory), and last the state's price index in a card of its
 * own, so a state-wide movement is never read as this neighborhood's.
 *
 * Combines TWO real endpoints deliberately, rather than duplicating either:
 *   - GET /properties/{id}/market-data (usePropertyMarketData): subject
 *     coordinates, sale comparables, market_velocity (days on market /
 *     inventory) -- already fetched elsewhere in this dashboard.
 *   - GET /properties/{id}/market-intelligence (useMarketIntelligence):
 *     rental comparables, the state-level FHFA price trend, and the
 *     rental-estimate trend -- real data no other tab exposes.
 *
 * The medians are computed client-side from this property's own sale
 * comparables, never fabricated. A metric with no reliable data says so
 * rather than showing a placeholder or a guess.
 */

import { useMemo } from "react";
import type { MarketConditions, MarketIntelligence as MarketIntelligenceData, PropertyMarketData } from "../../lib/api/client";
import { formatPercent, median } from "../../lib/chartScale";
import { formatMonthName, monthStartDate } from "../../lib/marketHistory";
import { MARKET_RULES, interpretMarket, type MarketFinding } from "../../lib/marketInterpretation";
import { farthestMiles, groupFindingsByArea } from "../../lib/marketOverview";
import { useAssumptions } from "./AssumptionsContext";
import { Card, StatGrid, StatTile } from "./cards";
import LocalMarketHistory from "./LocalMarketHistory";
import MarketMapExplorer, { DEMO_MAP_NOTE } from "./MarketMapExplorer";
import { Finding, MissingFigure, ScopeTag } from "./marketParts";
import { PriceTrendPanel } from "./MarketTrends";
import type { PanelProps } from "./PremiumDashboard";
import SellingSpeed from "./SellingSpeed";
import SourcedContent from "./SourcedContent";
import { Skeleton, SkeletonShape, SourceLine, UnavailableState } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { Disclosure, SectionHeader, SourceNote, TextAction, formatCurrency } from "./ui";
import { combineSources, useMarketDataSource, useMarketIntelligenceSource, useValuationReportSource } from "./usePropertyData";

export { PriceTrendPanel, RentalTrendPanel } from "./MarketTrends";

const PERCENT = 100;

/** Area figures a reader would look for here that no connected source provides. Said plainly, never estimated. */
const AREA_GAPS = [
  { what: "Area rent trend", why: "No connected source reports how rents across this area have moved over time. The rent estimate history under Rental analysis is for this property only." },
  { what: "Population", why: "No connected source reports how many people live in this area or how that is changing, so population growth is not part of any reading here." },
  { what: "Employment", why: "No connected source reports local jobs or unemployment, so the strength of the local job market is not shown or assumed." },
];

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

function pricesPerSqft(comparables: PropertyMarketData["comparables"]): number[] {
  return comparables.flatMap((c) => (c.listing_price !== null && c.square_footage !== null && c.square_footage > 0 ? [c.listing_price / c.square_footage] : []));
}

/** The area the listings really cover: how many there are and how far out the last one is. */
function listingsArea(comparables: PropertyMarketData["comparables"]): string {
  const miles = farthestMiles(comparables.map((c) => c.distance_miles));
  return `${countOf(comparables.length, "sale listing")}${miles === null ? "" : `, up to ${miles.toFixed(1)} mi away`}`;
}

function LocalFigures({ market, isDemo }: { market: PropertyMarketData; isDemo: boolean }) {
  const { median_days_on_market: days, estimated_inventory_level: inventory, comp_count: compCount } = market.market_velocity;
  const prices = market.comparables.map((c) => c.listing_price).filter((p): p is number => p !== null);
  const perSqft = pricesPerSqft(market.comparables);
  const medianPrice = median(prices);
  const medianPerSqft = median(perSqft);
  return (
    <Card titleId="local-figures-title" title="Listings around this address" tag={isDemo ? "Sample data" : undefined} action={<ScopeTag>{listingsArea(market.comparables)}</ScopeTag>}>
      <StatGrid isPaired label="Listings around this address">
        <StatTile label="Typical similar home price" detail={`Asking, from ${countOf(prices.length, "listing")}`}>
          {medianPrice !== null ? formatCurrency(medianPrice) : <MissingFigure />}
        </StatTile>
        <StatTile label="Typical price per sq ft" detail={`Asking, from ${perSqft.length} with a size`}>
          {medianPerSqft !== null ? `$${medianPerSqft.toFixed(0)}` : <MissingFigure />}
        </StatTile>
        <StatTile label="Typical days on market" detail="Time listed so far">
          {days !== null ? `${days} day${days === 1 ? "" : "s"}` : <MissingFigure />}
        </StatTile>
        <StatTile label="Inventory (estimated)" detail="Low, medium or high">
          {inventory !== null ? inventory[0].toUpperCase() + inventory.slice(1) : <MissingFigure />}
        </StatTile>
      </StatGrid>
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        From the {countOf(compCount, "similar listing")} {isDemo ? "in the sample data" : "RentCast returned for this address"}. These are listing prices, not
        confirmed sale prices. We do not have figures on how many homes were sold.
      </p>
    </Card>
  );
}

function ReadingRules() {
  return (
    <Disclosure summary="How these readings are made">
      <ul className="list-disc pl-5 flex flex-col gap-1">
        <li>
          Supply: low inventory with typically under {MARKET_RULES.fastSaleDays} days on market reads as tight; high inventory with over{" "}
          {MARKET_RULES.slowSaleDays} days reads as favoring buyers; anything else is reported as mixed.
        </li>
        <li>
          Prices: the state price index&apos;s change over the last four quarters. Over +{MARKET_RULES.risingIndexPercent}% reads as rising, under{" "}
          −{Math.abs(MARKET_RULES.fallingIndexPercent)}% as falling. It is shown in the state card below.
        </li>
        <li>
          Pricing: your asking price against the similar homes&apos; typical price per sq ft × this home&apos;s size, called out beyond ±{MARKET_RULES.pricingBandPercent}%.
        </li>
      </ul>
    </Disclosure>
  );
}

function LocalReading({ findings }: { findings: MarketFinding[] }) {
  return (
    <Card titleId="market-reading-title" title="What this tells you" className="h-full">
      {findings.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>There is not enough information to say yet.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {findings.map((finding, index) => (
            <li key={finding.key} className={index > 0 ? "pt-4" : undefined} style={{ borderTop: index > 0 ? `1px solid ${COLORS.hairline}` : undefined }}>
              <Finding finding={finding} />
            </li>
          ))}
        </ol>
      )}
      <ReadingRules />
    </Card>
  );
}

/** One line on the ZIP code around the listings, from its own monthly source. Only for a connected property. */
function ZipContext({ market, onOpen }: { market: MarketConditions; onOpen: () => void }) {
  const priceCuts = market.price_reduced_share === null
    ? "the share of listings with a price cut was not reported"
    : `${formatPercent(market.price_reduced_share * PERCENT, 0)} of listings had a price cut`;
  return (
    <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <p style={{ ...TYPE.body, color: COLORS.ink }}>
        Across ZIP code {market.zip_code}, {formatMonthName(market.as_of_month)}: {priceCuts}.
      </p>
      <SourceLine
        className="mt-1"
        source={market.attribution}
        asOf={monthStartDate(market.as_of_month)}
        limitation={market.low_sample_warning ? "Few homes are listed here, so treat this figure with caution" : null}
      />
      <TextAction className="no-print mt-2" onClick={onOpen}>More about this ZIP code</TextAction>
    </div>
  );
}

function ListingsCard({ market, intelligence, isDemo, onNavigate }: { market: PropertyMarketData; intelligence: MarketIntelligenceData; isDemo: boolean; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <Card titleId="market-map-title" title="Map and listings" tag={isDemo ? "Sample data" : undefined} description="Asking prices only; no sold prices are available. Select a listing or its marker.">
      <MarketMapExplorer
        subjectLatitude={market.subject_latitude}
        subjectLongitude={market.subject_longitude}
        saleComparables={market.comparables}
        rentalComparables={intelligence.rental_comparables}
        isDemo={isDemo}
      />
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>The source does not report a listing&apos;s property type or its status, so neither is shown.</p>
      {isDemo && <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.ochre }}>{DEMO_MAP_NOTE}</p>}
      <div className="no-print mt-3 flex flex-wrap gap-x-6">
        <TextAction onClick={() => onNavigate("valuation")}>Similar listings in detail</TextAction>
        <TextAction onClick={() => onNavigate("rental_comparables")}>Similar rentals</TextAction>
        <TextAction onClick={() => onNavigate("rent_trend")}>Rent over time</TextAction>
      </div>
    </Card>
  );
}

function useMarketFindings(market: PropertyMarketData | undefined, intelligence: MarketIntelligenceData | undefined) {
  const { homeValue, livingAreaSqft } = useAssumptions().assumptions;
  return useMemo(() => {
    if (!market || !intelligence) return groupFindingsByArea([]);
    return groupFindingsByArea(interpretMarket({
      medianDaysOnMarket: market.market_velocity.median_days_on_market,
      inventoryLevel: market.market_velocity.estimated_inventory_level,
      priceIndex: intelligence.price_trend.has_sufficient_history
        ? intelligence.price_trend.points.map((p) => ({ date: p.quarter_end, value: p.index_value }))
        : [],
      askingPrice: homeValue,
      compMedianPricePerSqft: median(pricesPerSqft(market.comparables)),
      subjectSqft: livingAreaSqft,
    }));
  }, [market, intelligence, homeValue, livingAreaSqft]);
}

function MarketSkeleton() {
  return (
    <Skeleton label="Loading market data">
      <SkeletonShape variant="strip" columns={4} />
      <SkeletonShape variant="chart" />
      <SkeletonShape variant="rows" rows={5} />
    </Skeleton>
  );
}

export default function MarketIntelligence({ onNavigate }: PanelProps) {
  const sourced = combineSources(useMarketDataSource(), useMarketIntelligenceSource());
  const report = useValuationReportSource();
  const zipMarket = report.source === "live" ? report.data?.market_conditions ?? null : null;
  const findings = useMarketFindings(sourced.data?.first, sourced.data?.second);

  return (
    <div>
      <SectionHeader level="view" eyebrow="Local market" title="What is happening around this address?" />
      {sourced.isLoading ? <MarketSkeleton /> : (
        <SourcedContent sourced={sourced} subject="market data" onNavigate={onNavigate}>
          {({ first: market, second: intelligence }, isDemo) => (
            <div className={SPACE.stack}>
              <LocalFigures market={market} isDemo={isDemo} />
              <div className={`${SPACE.cards} xl:grid-cols-12`}>
                <div className="min-w-0 xl:col-span-5"><LocalReading findings={findings.nearby} /></div>
                <div className="min-w-0 xl:col-span-7">
                  <SellingSpeed comparables={market.comparables} medianDaysOnMarket={market.market_velocity.median_days_on_market} isDemo={isDemo} />
                </div>
              </div>
              <ListingsCard market={market} intelligence={intelligence} isDemo={isDemo} onNavigate={onNavigate} />
              <LocalMarketHistory>
                {zipMarket && <ZipContext market={zipMarket} onOpen={() => onNavigate("neighborhood")} />}
              </LocalMarketHistory>
              <PriceTrendPanel trend={intelligence.price_trend} isDemo={isDemo} finding={findings.state} />
              <section aria-labelledby="market-gaps-title" className="mt-4">
                <h3 id="market-gaps-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Area rents, population and jobs</h3>
                <div className={`${SPACE.cards} lg:grid-cols-3`}>
                  {AREA_GAPS.map((gap) => <UnavailableState key={gap.what} what={gap.what}>{gap.why}</UnavailableState>)}
                </div>
              </section>
              <SourceNote>
                {isDemo
                  ? "For a connected property, listings, days on market and inventory come from RentCast and the price index from FHFA."
                  : "Similar listings, days on market and inventory: RentCast. Price index: FHFA House Price Index (state level)."}{" "}
                Map tiles © OpenStreetMap contributors.
              </SourceNote>
            </div>
          )}
        </SourcedContent>
      )}
    </div>
  );
}
