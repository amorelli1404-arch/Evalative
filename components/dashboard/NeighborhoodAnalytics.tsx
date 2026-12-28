"use client";

/**
 * Market › Area data: flood risk, home values, rents, taxes and how fast the
 * local market is selling. Housing and prices only: nothing here describes the
 * people who live in the area, and no figure rates or ranks one (US fair
 * housing law).
 *
 * Built only from GET /properties/{id}/valuation-report (free public data:
 * FEMA flood maps, Census ACS tract statistics, Realtor.com ZIP market data,
 * FHFA tract/metro price indexes). A section whose source returned nothing
 * says so. With no property connected it shows labelled sample data.
 */

import type { ReactNode } from "react";
import type { MarketConditions, NeighborhoodStats, TrendSeries, ValuationReport } from "../../lib/api/client";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { MARKET_CONDITION_RULES, describeFloodZone, describeMarketConditions, describeMarketSignal, type FloodTone } from "../../lib/publicMarketData";
import { endSentence } from "../../lib/sentence";
import { useAssumptions } from "./AssumptionsContext";
import { Card, Notice, StatGrid, StatTile, TONE, type Tone } from "./cards";
import LookupLine from "./LookupLine";
import { MissingFigure, ScopeTag } from "./marketParts";
import type { PanelProps } from "./PremiumDashboard";
import SourcedContent from "./SourcedContent";
import { Skeleton, SkeletonShape, SourceLine } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { Disclosure, SectionHeader, SourceNote, formatCurrency } from "./ui";
import { useValuationReportSource } from "./usePropertyData";

/** The mark differs with the reading too, so it is not told by color alone. */
const FLOOD_MARK: Record<FloodTone, { tone: Tone; mark: string }> = {
  risk: { tone: "negative", mark: "▲" },
  positive: { tone: "positive", mark: "✓" },
  neutral: { tone: "neutral", mark: "●" },
  unknown: { tone: "neutral", mark: "?" },
};

/** Six figures: two to a row on a phone and three from there up, so no row is left half empty. */
const SIX_FIGURES = "!grid !grid-cols-2 md:!grid-cols-3";
/** Four figures: two to a row, or all in one on a wide screen. */
const FOUR_FIGURES = "!grid !grid-cols-2 lg:!grid-cols-4";

function signedPct(value: number | null): string | null {
  if (value === null) return null;
  return `${formatSignedPercent(value)} vs last year`;
}

/** The Census names its 5-year estimates after their last year. */
const ACS_PERIOD_YEARS = 5;

const money = (value: number): string => formatCurrency(Math.round(value));

function monthLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

interface FigureProps<T> {
  label: string;
  /** Null when the source reported none. */
  value: T | null;
  format: (value: T) => string;
  note?: string | null;
}

function FigureTile<T>({ label, value, format, note }: FigureProps<T>) {
  return <StatTile label={label} detail={note ?? undefined}>{value === null ? <MissingFigure /> : format(value)}</StatTile>;
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</p>;
}

const DEMO_FLOOD_READING = {
  title: "Example reading: outside the high-risk flood area",
  meaning:
    "For a real address this comes from FEMA's flood map. A property inside the Special Flood Hazard Area usually needs flood insurance, which adds a running cost.",
};

/** The flood map gave an answer: only then does its date say how old the zone is. */
const FLOOD_ANSWERS = ["zone_found", "no_mapped_hazard"];

function FloodRisk({ flood, isDemo }: { flood: ValuationReport["flood"]; isDemo: boolean }) {
  const reading = isDemo ? { ...describeFloodZone(flood), ...DEMO_FLOOD_READING } : describeFloodZone(flood);
  const { tone, mark } = FLOOD_MARK[reading.tone];
  return (
    <Card titleId="flood-title" title="Flood risk" action={<ScopeTag>This address</ScopeTag>} className="h-full">
      <p className="flex items-baseline gap-2" style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>
        <span aria-hidden="true" style={{ color: TONE[tone].fg }}>{mark}</span>
        {reading.title}
      </p>
      <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{reading.meaning}</p>
      {flood.base_flood_elevation_ft !== null && (
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.ink }}>Base flood elevation: {flood.base_flood_elevation_ft} ft</p>
      )}
      <LookupLine className="mt-3" source="FEMA National Flood Hazard Layer" asOf={FLOOD_ANSWERS.includes(flood.lookup_status ?? "") ? flood.location_enriched_at : null} isDemo={isDemo} />
    </Card>
  );
}

function HousingFigures({ stats, homeValue, isDemo }: { stats: NeighborhoodStats | null; homeValue: number; isDemo: boolean }) {
  if (!stats) return <Muted>Census tract statistics are not available for this address yet.</Muted>;
  return (
    <>
      <StatGrid label="Housing in this census tract" className={FOUR_FIGURES}>
        <FigureTile label="Typical home value" value={stats.median_home_value} format={money} />
        <FigureTile label="Typical gross rent" value={stats.median_gross_rent} format={(rent) => `${money(rent)}/mo`} />
        <FigureTile label="Typical property tax bill" value={stats.median_real_estate_taxes} format={(taxes) => `${money(taxes)}/yr`} />
        <FigureTile
          label="Effective tax rate"
          value={stats.effective_tax_rate_pct}
          format={(rate) => formatPercent(rate, 2)}
          note={stats.estimated_annual_property_tax !== null ? `≈ ${money(stats.estimated_annual_property_tax)}/yr on this property's computer estimate` : null}
        />
      </StatGrid>
      {stats.median_home_value !== null && homeValue > 0 && (
        <p className="mt-3" style={{ ...TYPE.body, color: COLORS.ink }}>
          The price in use, {formatCurrency(homeValue)}, is <strong style={{ ...TYPE.figure, fontWeight: 600 }}>{Math.round((homeValue / stats.median_home_value) * 100)}%</strong> of the
          tract&apos;s typical home value.
        </p>
      )}
      <Disclosure summary="About these figures">
        {isDemo ? "The figures above are sample data. For a connected property they are " : ""}
        Census American Community Survey 5-year estimates{isDemo ? "" : ` (${stats.acs_year})`} for this property&apos;s census tract: values are
        owners&apos; estimates averaged over five years, so they lag the market. The effective tax rate is the tract&apos;s typical tax bill ÷ its
        typical home value; the actual bill depends on the assessed value and local exemptions.
      </Disclosure>
      <SourceNote>{!isDemo && `Figures for ${stats.acs_year - ACS_PERIOD_YEARS + 1} to ${stats.acs_year}. `}{endSentence(stats.attribution)}</SourceNote>
    </>
  );
}

function ConditionsReading({ market, label }: { market: MarketConditions; label: NonNullable<MarketConditions["conditions_label"]> }) {
  return (
    <div className="mb-4">
      <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{describeMarketConditions(label)}</p>
      {market.conditions_signals.length > 0 && (
        <ul className="mt-1 list-disc pl-5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {market.conditions_signals.map((s) => <li key={s}>{describeMarketSignal(s)}</li>)}
        </ul>
      )}
      <Disclosure summary="How this reading is made">
        Three signals from this ZIP&apos;s latest month: typical days on market (under {MARKET_CONDITION_RULES.fastDomDays} favors
        sellers, over {MARKET_CONDITION_RULES.slowDomDays} favors buyers), the share of listings with a price cut (under{" "}
        {MARKET_CONDITION_RULES.lowPriceCutSharePercent}% / over {MARKET_CONDITION_RULES.highPriceCutSharePercent}%), and pending
        sales ÷ active listings (above {MARKET_CONDITION_RULES.highPendingRatio} / below {MARKET_CONDITION_RULES.lowPendingRatio}).
        Two or more pointing the same way decide the reading; otherwise it is called balanced.
      </Disclosure>
    </div>
  );
}

function Momentum({ market }: { market: MarketConditions | null }) {
  if (!market) return <Muted>Listing figures are not available for this ZIP code yet.</Muted>;
  const count = (value: number) => value.toLocaleString("en-US");
  return (
    <>
      {market.conditions_label && <ConditionsReading market={market} label={market.conditions_label} />}
      <StatGrid label="How fast homes are selling" className={SIX_FIGURES}>
        <FigureTile label="Typical days on market" value={market.median_days_on_market} format={(days) => `${Math.round(days)} days`} note={signedPct(market.median_days_on_market_yoy_pct)} />
        <FigureTile label="Active listings" value={market.active_listing_count} format={count} note={signedPct(market.active_listing_count_yoy_pct)} />
        <FigureTile label="Typical listing price" value={market.median_listing_price} format={money} note={signedPct(market.median_listing_price_yoy_pct)} />
        <FigureTile label="Typical listing price per sq ft" value={market.median_listing_price_per_sqft} format={money} />
        <FigureTile label="Listings with a price cut" value={market.price_reduced_share} format={(share) => formatPercent(share * 100, 0)} />
        <FigureTile label="Pending ÷ active listings" value={market.pending_ratio} format={(ratio) => ratio.toFixed(2)} />
      </StatGrid>
      {market.low_sample_warning && (
        <Notice tone="warning" className="mt-3">These figures are based on few listings. Treat them with caution.</Notice>
      )}
      <div className="mt-3">
        <SourceNote>
          ZIP {market.zip_code}, {monthLabel(market.as_of_month)}. These are listing (asking) figures, not completed sales. {endSentence(market.attribution)}
        </SourceNote>
      </div>
    </>
  );
}

interface PriceTrendCardProps {
  id: string;
  title: string;
  area: string;
  series: TrendSeries | null;
  attribution: string;
  isDemo: boolean;
}

/** One area's price movement in a card of its own, so a state's or a metro area's is never read as this census tract's. */
function PriceTrendCard({ id, title, area, series, attribution, isDemo }: PriceTrendCardProps) {
  const yoy = series?.yoy_change_pct ?? null;
  const average = series?.annualized_5yr_pct ?? null;
  return (
    <Card titleId={id} title={title} tag={isDemo ? "Sample data" : undefined} action={<ScopeTag>{area}</ScopeTag>} className="h-full">
      <p style={{ ...TYPE.figureLarge, color: COLORS.ink }}>{yoy === null ? <MissingFigure /> : `${yoy >= 0 ? "+" : ""}${yoy.toFixed(1)}%`}</p>
      {yoy !== null && <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.ink }}>Change over the last year</p>}
      {average !== null && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{average.toFixed(1)}% a year on average over 5 years</p>}
      <div className="mt-3">
        {isDemo ? <SourceNote>{endSentence(attribution)}</SourceNote> : <SourceLine source="FHFA House Price Index" asOf={series?.points[series.points.length - 1]?.period_end} limitation={attribution} />}
      </div>
    </Card>
  );
}

function NeighborhoodSkeleton() {
  return (
    <Skeleton label="Loading area data">
      <SkeletonShape variant="cards" columns={3} />
      <SkeletonShape variant="strip" columns={3} />
      <SkeletonShape variant="strip" columns={3} />
    </Skeleton>
  );
}

export default function NeighborhoodAnalytics({ onNavigate }: PanelProps) {
  const { assumptions } = useAssumptions();
  const sourced = useValuationReportSource();

  return (
    <div>
      <SectionHeader
        level="view"
        eyebrow="Area data"
        title="Housing and prices in this area"
        description="Flood risk, home values, rents, property taxes and how fast the local market is selling, from free public records."
      />
      {sourced.isLoading ? <NeighborhoodSkeleton /> : (
        <SourcedContent sourced={sourced} subject="area data" onNavigate={onNavigate}>
          {(report, isDemo) => <NeighborhoodReport report={report} homeValue={assumptions.homeValue} isDemo={isDemo} />}
        </SourcedContent>
      )}
    </div>
  );
}

/** Presentational: renders one valuation report. Exported so it can be shown with a captured response. */
export function NeighborhoodReport({ report, homeValue, isDemo = false }: { report: ValuationReport; homeValue: number; isDemo?: boolean }) {
  const { neighborhood, metro, attribution } = report.price_trend;
  const widerArea = metro?.geography === "state" ? "The state" : report.location.metro_name ?? "The metro area";
  const tag = isDemo ? "Sample data" : undefined;
  return (
    <div className={SPACE.stack}>
      <div className={`${SPACE.cards} md:grid-cols-2 xl:grid-cols-3`}>
        <div className="min-w-0 md:col-span-2 xl:col-span-1"><FloodRisk flood={report.flood} isDemo={isDemo} /></div>
        <PriceTrendCard id="tract-prices-title" title="Home prices in this census tract" area="Census tract" series={neighborhood} attribution={attribution} isDemo={isDemo} />
        <PriceTrendCard id="wider-prices-title" title="Home prices in the wider area" area={widerArea} series={metro} attribution={attribution} isDemo={isDemo} />
      </div>
      <Card titleId="tract-title" title="Housing in this census tract" tag={tag} action={<ScopeTag>Census tract</ScopeTag>}>
        <HousingFigures stats={report.neighborhood} homeValue={homeValue} isDemo={isDemo} />
      </Card>
      <Card titleId="momentum-title" title="How fast homes are selling" tag={tag} action={<ScopeTag>{report.market_conditions ? `ZIP code ${report.market_conditions.zip_code}` : "ZIP code"}</ScopeTag>}>
        <Momentum market={report.market_conditions} />
      </Card>
      <SourceNote>
        Area data describes housing and prices, not the people who live there. Walkability, transit and zoning are not shown: no
        free, reliable source for them is connected.
      </SourceNote>
    </div>
  );
}
