"use client";

/**
 * components/dashboard/MarketIntelligence.tsx
 *
 * Market Research -> Local market, from the address outward: the figures of
 * the listings around it, what they suggest and how long they have been for
 * sale, the listings themselves on a map, the ZIP code month by month
 * (LocalMarketHistory), and last the state's price index in a card of its
 * own, so a state-wide movement is never read as this area's.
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
import { latestRentEstimate } from "../../lib/rentEstimate";
import { useAssumptions } from "./AssumptionsContext";
import { Card, StatGrid, StatTile } from "./cards";
import LocalMarketHistory from "./LocalMarketHistory";
import LookupLine from "./LookupLine";
import MarketMapExplorer, { DEMO_MAP_NOTE } from "./MarketMapExplorer";
import { Finding, MissingFigure, ScopeTag } from "./marketParts";
import { PriceTrendPanel } from "./MarketTrends";
import type { PanelProps } from "./PremiumDashboard";
import SellingSpeed from "./SellingSpeed";
import SourcedContent from "./SourcedContent";
import { Skeleton, SkeletonShape, SourceLine } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { Disclosure, SectionHeader, SourceNote, TextAction, formatCurrency } from "./ui";
import { combineSources, useMarketDataSource, useMarketIntelligenceSource, useValuationReportSource } from "./usePropertyData";

export { PriceTrendPanel, RentalTrendPanel } from "./MarketTrends";

const PERCENT = 100;

/** Area figures a reader would look for here that no connected source provides. Said plainly, never estimated. */
const AREA_GAPS = [
  { what: "Area rent trend", why: "no connected source reports how rents across this area have moved over time. The rent estimate history under Rental income is for this property only." },
  { what: "Closed sales", why: "no connected source reports sold prices or how many properties sold, so every price here is an asking price from a listing." },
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
        <StatTile label="Typical comparable price" detail={`Asking, from ${countOf(prices.length, "listing")}`}>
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
      <LookupLine
        className="mt-3"
        source="RentCast comparable listings"
        asOf={market.current_avm_as_of}
        limitation={`From ${countOf(compCount, "listing")} ${isDemo ? "in the sample data" : "near this address"}. Asking prices, not confirmed sale prices. We do not have figures on how many properties were sold`}
        isDemo={isDemo}
      />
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
          Pricing: the list price against the comparables&apos; typical price per sq ft × this property&apos;s size, called out beyond ±{MARKET_RULES.pricingBandPercent}%.
        </li>
      </ul>
    </Disclosure>
  );
}

function LocalReading({ findings }: { findings: MarketFinding[] }) {
  return (
    <Card titleId="market-reading-title" title="What the listings show" className="h-full">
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
        limitation={market.low_sample_warning ? "Few properties are listed here, so treat this figure with caution" : null}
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
      <LookupLine className="mt-3" source="RentCast comparable listings" asOf={market.current_avm_as_of} isDemo={isDemo} />
      {!isDemo && intelligence.rental_comparables.length > 0 && <LookupLine source="RentCast rental listings" asOf={latestRentEstimate(intelligence.rental_trend)?.asOf} limitation="Advertised rents, not signed leases" />}
      <p className="mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>The source does not report a listing&apos;s property type or its status, so neither is shown.</p>
      {isDemo && <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.ochre }}>{DEMO_MAP_NOTE}</p>}
      <div className="no-print mt-3 flex flex-wrap gap-x-6">
        <TextAction onClick={() => onNavigate("valuation")}>Comparables in detail</TextAction>
        <TextAction onClick={() => onNavigate("rental_comparables")}>Comparable rentals</TextAction>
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
      listingCount: market.market_velocity.comp_count,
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
                  <SellingSpeed comparables={market.comparables} medianDaysOnMarket={market.market_velocity.median_days_on_market} asOf={market.current_avm_as_of} isDemo={isDemo} />
                </div>
              </div>
              <ListingsCard market={market} intelligence={intelligence} isDemo={isDemo} onNavigate={onNavigate} />
              <LocalMarketHistory onAddHome={() => onNavigate("properties")}>
                {zipMarket && <ZipContext market={zipMarket} onOpen={() => onNavigate("neighborhood")} />}
              </LocalMarketHistory>
              <PriceTrendPanel trend={intelligence.price_trend} isDemo={isDemo} finding={findings.state} />
              <Disclosure summary="Not shown here: area rents and closed sales">
                <ul className="list-disc pl-5 flex flex-col gap-1">
                  {AREA_GAPS.map((gap) => <li key={gap.what}>{gap.what}: {gap.why}</li>)}
                </ul>
              </Disclosure>
              <SourceNote>
                {isDemo
                  ? "For a connected property, listings, days on market and inventory come from RentCast and the price index from FHFA."
                  : "Comparable listings, days on market and inventory: RentCast. Price index: FHFA House Price Index (state level)."}{" "}
                Map tiles © OpenStreetMap contributors.
              </SourceNote>
            </div>
          )}
        </SourcedContent>
      )}
    </div>
  );
}
