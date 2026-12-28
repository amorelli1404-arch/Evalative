"use client";

/**
 * components/dashboard/home/LocalMarket.tsx
 *
 * The ZIP code around the open property in three rows. Each opens to its last
 * two years, one at a time, when the source reported enough months to draw.
 */

import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { isNotSwitchedOn } from "../../../lib/accountAccess";
import type { MarketConditions } from "../../../lib/api/client";
import { formatSignedPercent } from "../../../lib/chartScale";
import { HISTORY_RANGES, formatMonthLabel, hasEnoughPoints, lastMonths, metricSeries, periodChangePercent, type HistoryMetric } from "../../../lib/marketHistory";
import { RetryButton } from "../AccountNotice";
import { Collapse } from "../motion";
import { METRIC_COPY } from "../marketMetrics";
import type { PanelProps } from "../PremiumDashboard";
import { ErrorState, Skeleton, SkeletonShape, SourceLine, UnavailableState } from "../states";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, TextAction } from "../ui";
import { useValuationReportSource } from "../usePropertyData";
import { Icon } from "../workspace/icons";

const LineChart = dynamic(() => import("../charts/LineChart"), { loading: () => <Skeleton label="Loading the chart"><SkeletonShape variant="chart" /></Skeleton> });

interface RowProps {
  metric: HistoryMetric;
  value: number | null;
  yearChange: number | null;
  market: MarketConditions;
  isOpen: boolean;
  onToggle: () => void;
}

function MarketRow({ metric, value, yearChange, market, isOpen, onToggle }: RowProps) {
  const id = useId();
  const copy = METRIC_COPY[metric];
  const history = metricSeries(market.history, metric);
  const points = lastMonths(history.points, HISTORY_RANGES["2y"]);
  const canOpen = hasEnoughPoints(points);
  const change = periodChangePercent(points);
  const row = (
    <>
      <span className="min-w-0 flex-1" style={{ ...TYPE.body, color: COLORS.ink }}>{copy.name}</span>
      <span className="text-right">
        <span className="block" style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{value === null ? "Not reported" : copy.format(value)}</span>
        <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{yearChange === null ? "No yearly change reported" : `${formatSignedPercent(yearChange)} on a year ago`}</span>
      </span>
    </>
  );
  return (
    <li style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {canOpen ? (
        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={onToggle} className="ws-row flex min-h-[44px] items-center gap-4 py-3 px-2 -mx-2 text-left" style={{ width: "calc(100% + 16px)", borderRadius: "var(--ws-radius)" }}>
          {row}
          <span aria-hidden="true" className="ws-turn no-print shrink-0" data-open={isOpen} style={{ color: COLORS.inkMuted }}><Icon name="down" size={17} /></span>
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 py-3">
          {row}
          <p className="w-full mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Too few months reported to show a trend.</p>
        </div>
      )}
      <Collapse id={id} isOpen={canOpen && isOpen}>
        <div className="pt-1 pb-5">
          <p className="mb-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            {change === null ? "" : `${formatSignedPercent(change)} from `}{formatMonthLabel(points[0].date)} to {formatMonthLabel(points[points.length - 1].date)}.
            {history.missingCount > 0 && ` ${history.missingCount} ${history.missingCount === 1 ? "month has" : "months have"} no figure and ${history.missingCount === 1 ? "is" : "are"} left out.`}
          </p>
          <LineChart
            labels={points.map((point) => formatMonthLabel(point.date))}
            series={[{ key: metric, label: copy.name, color: copy.color, values: points.map((point) => point.value) }]}
            metric={`${copy.name}, ZIP code ${market.zip_code}, by month`}
            axisCaption={copy.caption}
            formatValue={copy.format}
            formatTick={copy.tick}
            hasAreaFill
            hasTable
            pointName="Month"
          />
        </div>
      </Collapse>
    </li>
  );
}

function MarketRows({ market }: { market: MarketConditions }) {
  const [open, setOpen] = useState<HistoryMetric | null>(null);
  const rows = [
    { metric: "price", value: market.median_listing_price, yearChange: market.median_listing_price_yoy_pct },
    { metric: "listings", value: market.active_listing_count, yearChange: market.active_listing_count_yoy_pct },
    { metric: "days", value: market.median_days_on_market, yearChange: market.median_days_on_market_yoy_pct },
  ] as const;
  return (
    <>
      <ul>
        {rows.map((row) => <MarketRow key={row.metric} {...row} market={market} isOpen={open === row.metric} onToggle={() => setOpen(open === row.metric ? null : row.metric)} />)}
      </ul>
      <SourceLine className="mt-3" source={market.attribution} asOf={market.as_of_month} limitation={`Asking prices and active listings, not completed sales.${market.low_sample_warning ? " Few listings in this ZIP code, so these move a lot month to month" : ""}`} />
    </>
  );
}

export default function LocalMarket({ onNavigate, isSynced }: { onNavigate: PanelProps["onNavigate"]; isSynced: boolean }) {
  const report = useValuationReportSource();
  const market = report.source === "live" ? report.data?.market_conditions ?? null : null;
  return (
    <section aria-labelledby="market-title">
      <SectionHeader
        id="market-title"
        level="sub"
        className="mb-4"
        title={market ? `Around ZIP code ${market.zip_code}` : "The market around this property"}
        action={market ? <TextAction onClick={() => onNavigate("market_intelligence")}>Local market</TextAction> : undefined}
      />
      {report.isLoading ? (
        <Skeleton label="Loading local market figures" variant="rows" rows={3} />
      ) : market ? (
        <MarketRows key={market.zip_code} market={market} />
      ) : report.error && !isNotSwitchedOn(report.error) ? (
        <ErrorState message="Could not load the local market figures right now." actions={<RetryButton onRetry={report.refresh} />} />
      ) : (
        <UnavailableState what="Local market figures">
          {report.error
            ? "Live property data is not switched on."
            : isSynced
            ? "No listing figures were returned for this property's ZIP code. Nothing is shown in their place."
            : "These come from listing data for the ZIP code of a loaded property. With none open, nothing is shown rather than national figures that say little about one street."}
        </UnavailableState>
      )}
    </section>
  );
}
