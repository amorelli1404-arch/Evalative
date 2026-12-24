"use client";

/**
 * components/dashboard/MarketTrends.tsx
 *
 * The two trends drawn from the market-intelligence response: the state's
 * house price index, in a card that names the state as the area it covers,
 * and this home's own rent estimate over time.
 */

import { seriesChange } from "../../lib/chartScale";
import type { PriceTrend, RentalTrend } from "../../lib/api/client";
import type { MarketFinding } from "../../lib/marketInterpretation";
import { Card } from "./cards";
import TrendChart from "./charts/TrendChart";
import { Finding, ScopeTag } from "./marketParts";
import { SourceLine } from "./states";
import { COLORS, TYPE } from "./theme";
import { formatCurrency } from "./ui";

function formatQuarter(isoDate: string): string {
  const [year, month] = isoDate.split("-").map(Number);
  return Number.isFinite(year) && Number.isFinite(month) ? `Q${Math.ceil(month / 3)} ${year}` : isoDate;
}

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? isoDate : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** The headline above a trend: how far the series moved, and over what span. */
function TrendHeadline({ values, from, to, positiveIsGood }: { values: number[]; from: string; to: string; positiveIsGood?: boolean }) {
  const change = seriesChange(values);
  if (!change || change.percent === null) return null;
  const rising = change.percent > 0;
  const color = positiveIsGood === undefined || change.percent === 0 ? COLORS.ink : rising === positiveIsGood ? COLORS.moss : COLORS.clay;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 mb-3">
      <span style={{ ...TYPE.figureLarge, color }}>
        {rising ? "+" : change.percent < 0 ? "−" : ""}
        {Math.abs(change.percent).toFixed(1)}%
      </span>
      <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{from} to {to}</span>
    </p>
  );
}

interface PriceTrendPanelProps {
  trend: PriceTrend;
  isDemo?: boolean;
  /** What the index says about the last year, shown beside the chart. */
  finding?: MarketFinding | null;
}

export function PriceTrendPanel({ trend, isDemo = false, finding = null }: PriceTrendPanelProps) {
  const points = trend.points.map((p) => ({ label: formatQuarter(p.quarter_end), value: p.index_value }));
  return (
    <Card
      titleId="state-prices-title"
      title={`House prices across ${isDemo ? "the state" : trend.state}`}
      description="A state-wide index, quarter by quarter. It is not a figure for this neighborhood."
      action={<ScopeTag>Whole state</ScopeTag>}
    >
      <div className={finding ? "grid gap-6 xl:grid-cols-12" : undefined}>
        {finding && <div className="xl:col-span-4"><Finding finding={finding} /></div>}
        <div className={finding ? "min-w-0 xl:col-span-8" : undefined}>
          {trend.has_sufficient_history ? (
            <>
              <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} />
              <TrendChart points={points} color={COLORS.accent} metric={isDemo ? "House price index" : `House price index, ${trend.state}`} formatValue={(v) => v.toFixed(1)} axisCaption="Index level, not a price" isDemo={isDemo} />
            </>
          ) : (
            <p style={{ ...TYPE.body, color: COLORS.ink }}>Not enough FHFA history is loaded yet for {trend.state} to show a trend.</p>
          )}
        </div>
      </div>
      <SourceLine
        className="mt-3"
        source="FHFA House Price Index"
        asOf={trend.points.length > 0 ? trend.points[trend.points.length - 1].quarter_end : null}
        limitation="It covers a whole state, not this neighborhood or ZIP code, and it is an index: read the movement, not the number as a price"
        isDemo={isDemo}
      />
    </Card>
  );
}

/** Unframed: the rental view places it inside a card or column of its own. */
export function RentalTrendPanel({ trend, isDemo = false }: { trend: RentalTrend; isDemo?: boolean }) {
  const points = trend.points.map((p) => ({ label: formatShortDate(p.recorded_at), value: p.monthly_rent }));
  return (
    <div className="min-w-0">
      <h3 className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>This property&apos;s rent estimate over time</h3>
      {trend.has_sufficient_history ? (
        <>
          <TrendHeadline values={points.map((p) => p.value)} from={points[0].label} to={points[points.length - 1].label} positiveIsGood />
          <TrendChart points={points} color={COLORS.moss} metric="Estimated monthly rent" formatValue={formatCurrency} axisCaption="Estimated rent, $ per month" isDemo={isDemo} />
        </>
      ) : (
        <p style={{ ...TYPE.body, color: COLORS.ink }}>
          Not enough history yet. A rent estimate is recorded on every update, so this builds up over time.{" "}
          {trend.points.length === 1 && `Current estimate: ${formatCurrency(trend.points[0].monthly_rent)}.`}
        </p>
      )}
      <SourceLine
        className="mt-3"
        source="RentCast"
        asOf={trend.points.length > 0 ? trend.points[trend.points.length - 1].recorded_at : null}
        limitation="The rent estimate is recorded at each update; a trend needs at least two recordings and nothing is extrapolated from one"
        isDemo={isDemo}
      />
    </div>
  );
}
