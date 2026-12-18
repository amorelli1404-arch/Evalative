"use client";

/**
 * Market Research › Neighbourhood.
 *
 * Built only from GET /properties/{id}/valuation-report (free public data:
 * FEMA flood maps, Census ACS tract statistics, Realtor.com ZIP market data,
 * FHFA tract/metro price indexes). A section whose source returned nothing
 * says so -- there are no sample figures in this view. Walkability, transit,
 * school ratings and zoning are not shown: no free source for them is
 * connected.
 */

import { ErrorState, LoadingState } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import type { MarketConditions, NeighborhoodStats, TrendSeries, ValuationReport } from "../../lib/api/client";
import { useValuationReport } from "../../lib/api/hooks";
import { MARKET_CONDITION_RULES, describeFloodZone, describeMarketConditions, describeMarketSignal, type FloodTone } from "../../lib/publicMarketData";
import { useAssumptions } from "./AssumptionsContext";
import { Disclosure, Eyebrow, SourceNote, TextAction, formatCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const FLOOD_TONE: Record<FloodTone, string> = {
  risk: COLORS.clay,
  positive: COLORS.moss,
  neutral: COLORS.inkMuted,
  unknown: COLORS.inkMuted,
};

const NOT_AVAILABLE = "Not available";

function pct(value: number | null, digits = 1): string {
  return value === null ? NOT_AVAILABLE : `${value.toFixed(digits)}%`;
}

function signedPct(value: number | null): string | null {
  if (value === null) return null;
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}% vs last year`;
}

function money(value: number | null): string {
  return value === null ? NOT_AVAILABLE : formatCurrency(Math.round(value));
}

function monthLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function Stat({ label, value, note }: { label: string; value: string; note?: string | null }) {
  const missing = value === NOT_AVAILABLE;
  return (
    <div className="py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <div className="text-xl tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: missing ? COLORS.inkFaint : COLORS.ink }}>
        {value}
      </div>
      {note && <p className="text-xs mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</p>}
    </div>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{children}</p>;
}

function FloodRisk({ flood }: { flood: ValuationReport["flood"] }) {
  const reading = describeFloodZone(flood);
  return (
    <div className="pl-4" style={{ borderLeft: `2px solid ${FLOOD_TONE[reading.tone]}` }}>
      <p className="text-base mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>{reading.title}</p>
      <Muted>{reading.meaning}</Muted>
      {flood.base_flood_elevation_ft !== null && (
        <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
          Base flood elevation: {flood.base_flood_elevation_ft} ft
        </p>
      )}
      <div className="mt-2"><SourceNote>Source: FEMA National Flood Hazard Layer.</SourceNote></div>
    </div>
  );
}

function Demographics({ stats, homeValue }: { stats: NeighborhoodStats | null; homeValue: number }) {
  if (!stats) {
    return <Muted>Census tract statistics are not available for this address yet.</Muted>;
  }
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8">
        <Stat label="Median home value" value={money(stats.median_home_value)} />
        <Stat label="Median household income" value={money(stats.median_household_income)} />
        <Stat label="Median gross rent" value={stats.median_gross_rent === null ? NOT_AVAILABLE : `${money(stats.median_gross_rent)}/mo`} />
        <Stat label="Owner-occupied homes" value={stats.owner_occupied_share === null ? NOT_AVAILABLE : pct(stats.owner_occupied_share * 100, 0)} />
        <Stat label="Typical property tax bill" value={stats.median_real_estate_taxes === null ? NOT_AVAILABLE : `${money(stats.median_real_estate_taxes)}/yr`} />
        <Stat
          label="Effective tax rate"
          value={pct(stats.effective_tax_rate_pct, 2)}
          note={stats.estimated_annual_property_tax !== null ? `≈ ${money(stats.estimated_annual_property_tax)}/yr on this home's automated valuation` : null}
        />
      </div>
      {stats.median_home_value !== null && homeValue > 0 && (
        <p className="text-sm mt-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Your price of {formatCurrency(homeValue)} is{" "}
          <span style={{ fontFamily: FONT_FAMILY.mono }}>{Math.round((homeValue / stats.median_home_value) * 100)}%</span> of the
          tract&apos;s median home value.
        </p>
      )}
      <Disclosure summary="About these figures">
        Census American Community Survey 5-year estimates ({stats.acs_year}) for this home&apos;s census tract — owners&apos; own
        estimates averaged over five years, so they lag the market. The effective tax rate is the tract&apos;s median tax bill ÷ its
        median home value; your actual bill depends on the assessed value and local exemptions.
      </Disclosure>
      <div className="mt-2"><SourceNote>{stats.attribution}.</SourceNote></div>
    </>
  );
}

function Momentum({ market }: { market: MarketConditions | null }) {
  if (!market) {
    return <Muted>Realtor.com has no ZIP-level market data for this address&apos;s ZIP code yet.</Muted>;
  }
  return (
    <>
      {market.conditions_label && (
        <div className="mb-4">
          <p className="text-base" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>
            {describeMarketConditions(market.conditions_label)}
          </p>
          {market.conditions_signals.length > 0 && (
            <ul className="mt-1 text-sm list-disc pl-5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {market.conditions_signals.map((s) => <li key={s}>{describeMarketSignal(s)}</li>)}
            </ul>
          )}
          <Disclosure summary="How this reading is made">
            Three signals from this ZIP&apos;s latest month: median days on market (under {MARKET_CONDITION_RULES.fastDomDays} favours
            sellers, over {MARKET_CONDITION_RULES.slowDomDays} favours buyers), the share of listings with a price cut (under{" "}
            {MARKET_CONDITION_RULES.lowPriceCutSharePercent}% / over {MARKET_CONDITION_RULES.highPriceCutSharePercent}%), and pending
            sales ÷ active listings (above {MARKET_CONDITION_RULES.highPendingRatio} / below {MARKET_CONDITION_RULES.lowPendingRatio}).
            Two or more pointing the same way decide the reading; otherwise it is called balanced.
          </Disclosure>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8">
        <Stat
          label="Median days on market"
          value={market.median_days_on_market === null ? NOT_AVAILABLE : `${Math.round(market.median_days_on_market)} days`}
          note={signedPct(market.median_days_on_market_yoy_pct)}
        />
        <Stat
          label="Active listings"
          value={market.active_listing_count === null ? NOT_AVAILABLE : market.active_listing_count.toLocaleString("en-US")}
          note={signedPct(market.active_listing_count_yoy_pct)}
        />
        <Stat label="Median listing price" value={money(market.median_listing_price)} note={signedPct(market.median_listing_price_yoy_pct)} />
        <Stat label="Median listing price per sq ft" value={money(market.median_listing_price_per_sqft)} />
        <Stat label="Listings with a price cut" value={market.price_reduced_share === null ? NOT_AVAILABLE : pct(market.price_reduced_share * 100, 0)} />
        <Stat label="Pending ÷ active listings" value={market.pending_ratio === null ? NOT_AVAILABLE : market.pending_ratio.toFixed(2)} />
      </div>
      {market.low_sample_warning && (
        <p className="text-xs mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre }}>
          Realtor.com flags this ZIP&apos;s figures as based on few listings — treat them with caution.
        </p>
      )}
      <div className="mt-3">
        <SourceNote>
          ZIP {market.zip_code}, {monthLabel(market.as_of_month)}. These are listing (asking) figures, not completed sales. {market.attribution}.
        </SourceNote>
      </div>
    </>
  );
}

function TrendLine({ label, series }: { label: string; series: TrendSeries | null }) {
  if (!series) {
    return <Stat label={label} value={NOT_AVAILABLE} />;
  }
  const yoy = series.yoy_change_pct;
  return (
    <Stat
      label={label}
      value={yoy === null ? NOT_AVAILABLE : `${yoy >= 0 ? "+" : ""}${yoy.toFixed(1)}%`}
      note={[
        yoy !== null ? "Change over the last year" : null,
        series.annualized_5yr_pct !== null ? `${series.annualized_5yr_pct.toFixed(1)}% a year on average over 5 years` : null,
      ].filter(Boolean).join(" · ") || null}
    />
  );
}

export default function NeighborhoodAnalytics({ onNavigate }: PanelProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId ?? undefined;
  const { valuationReport: report, error, isLoading, refresh } = useValuationReport(propertyId, isSynced);

  const header = (
    <header className="mb-10 max-w-3xl">
      <Eyebrow>Market research</Eyebrow>
      <h2 className="text-3xl mb-3" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.ink, fontWeight: 500 }}>
        What is this neighbourhood like, and which way is it moving?
      </h2>
      <Muted>Flood risk, who lives here and what homes cost, and how fast the local market is selling — from free public records.</Muted>
    </header>
  );

  if (!propertyId || !isSynced) {
    return (
      <div>
        {header}
        <Muted>
          Neighbourhood research uses public records for a real address, so nothing is shown for the sample property rather than
          made-up figures.
        </Muted>
        <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property on the Overview</TextAction>
      </div>
    );
  }
  if (isLoading) return <div>{header}<LoadingState label="Loading neighbourhood data" lines={5} /></div>;
  if (error || !report) return <div>{header}<ErrorState message="Could not load neighbourhood data right now." onRetry={() => { void refresh(); }} /></div>;

  return <NeighborhoodReport report={report} homeValue={assumptions.homeValue} header={header} />;
}

/** Presentational: renders one valuation report. Exported so it can be shown with a captured response. */
export function NeighborhoodReport({ report, homeValue, header }: { report: ValuationReport; homeValue: number; header?: React.ReactNode }) {

  return (
    <div className="flex flex-col gap-12">
      {header}
      <section aria-label="Flood risk">
        <Eyebrow className="mb-4">Flood risk</Eyebrow>
        <FloodRisk flood={report.flood} />
      </section>

      <section aria-label="Neighbourhood">
        <Eyebrow className="mb-4">The neighbourhood · census tract</Eyebrow>
        <Demographics stats={report.neighborhood} homeValue={homeValue} />
      </section>

      <section aria-label="Market momentum">
        <Eyebrow className="mb-4">Market momentum · ZIP code</Eyebrow>
        <Momentum market={report.market_conditions} />
      </section>

      <section aria-label="Price trend">
        <Eyebrow className="mb-4">Home prices over time</Eyebrow>
        <div className="grid grid-cols-2 gap-x-8">
          <TrendLine label="This neighbourhood (census tract)" series={report.price_trend.neighborhood} />
          <TrendLine
            label={report.price_trend.metro?.geography === "state" ? "The state" : report.location.metro_name ?? "The metro area"}
            series={report.price_trend.metro}
          />
        </div>
        <div className="mt-3"><SourceNote>{report.price_trend.attribution}</SourceNote></div>
      </section>

      <SourceNote>
        Walkability, transit, school ratings and zoning are not shown: no free, reliable source for them is connected.
      </SourceNote>
    </div>
  );
}
