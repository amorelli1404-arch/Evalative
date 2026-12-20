"use client";

/**
 * components/dashboard/LocalMarketHistory.tsx
 *
 * The local market history the valuation report already returns, drawn:
 * the ZIP code's monthly median asking price, homes for sale and days on
 * market, and the neighbourhood and metro price indexes side by side. One
 * metric at a time, chosen with a radio group.
 *
 * Only a connected, synced property has this history. With no property
 * connected, while syncing, or when the source returned too few months, the
 * section says so -- there are no sample or national figures in its place.
 * The series arithmetic is in lib/marketHistory.ts.
 */

import { useState } from "react";
import type { ValuationReport } from "../../lib/api/client";
import {
  INDEX_BASE, MIN_HISTORY_POINTS, compareIndexSeries, formatMonthLabel, formatMonthName, metricSeries, monthStartDate,
  type HistoryMetric, type IndexLine,
} from "../../lib/marketHistory";
import LineChart, { type LineSeries } from "./charts/LineChart";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { ErrorState, LoadingState, SourceLine, UnavailableState } from "./states";
import { COLORS, FONT_FAMILY, SPACE, TYPE } from "./theme";
import { DataTable, Disclosure, Eyebrow, formatCompactCurrency, formatCurrency, formatSignedPercent, type DataTableColumn } from "./ui";
import { useValuationReportSource } from "./usePropertyData";

type ViewKey = HistoryMetric | "index";

const VIEW_OPTIONS: { key: ViewKey; label: string }[] = [
  { key: "price", label: "Asking price" },
  { key: "listings", label: "Homes for sale" },
  { key: "days", label: "Days on market" },
  { key: "index", label: "Neighbourhood vs wider area" },
];

const METRIC_COPY: Record<HistoryMetric, { name: string; caption: string; format: (v: number) => string; tick: (v: number) => string }> = {
  price: { name: "Median asking price", caption: "Median asking price, $", format: formatCurrency, tick: formatCompactCurrency },
  listings: { name: "Homes for sale", caption: "Homes listed for sale", format: (v) => Math.round(v).toLocaleString("en-US"), tick: (v) => Math.round(v).toLocaleString("en-US") },
  days: { name: "Median days on market", caption: "Median days on the market", format: (v) => `${Math.round(v)} days`, tick: (v) => `${Math.round(v)}` },
};

const TABLE_MIN_WIDTH_PX = 320;
const formatIndex = (value: number) => value.toFixed(1);

/** What one choice of the switch draws: a chart, or the reason there is none. */
interface HistoryView {
  labels: string[];
  series: LineSeries[];
  metric: string;
  caption: string;
  format: (value: number) => string;
  tick: (value: number) => string;
  /** "+2.5%" style change for the first series, with its span. */
  headline: string | null;
  /** Set when there is nothing to draw: why not. */
  unavailable: string | null;
  /** Null when the source returned nothing to attribute. */
  source: { name: string; asOf: string | null; limitation: string } | null;
}

function changeHeadline(changePercent: number | null, dates: string[]): string | null {
  if (changePercent === null || dates.length < 2) return null;
  const direction = changePercent > 0 ? "Up" : changePercent < 0 ? "Down" : "No change,";
  return `${direction} ${formatSignedPercent(changePercent)} from ${formatMonthLabel(dates[0])} to ${formatMonthLabel(dates[dates.length - 1])}`;
}

function metricView(report: ValuationReport, metric: HistoryMetric): HistoryView {
  const copy = METRIC_COPY[metric];
  const market = report.market_conditions;
  const built = metricSeries(market?.history ?? [], metric);
  const dates = built.points.map((p) => p.date);
  const zip = market ? `ZIP code ${market.zip_code}` : "this ZIP code";
  const missing = built.missingCount > 0 ? ` ${built.missingCount} month${built.missingCount === 1 ? " has" : "s have"} no figure and ${built.missingCount === 1 ? "is" : "are"} left out, not counted as zero.` : "";
  const lowSample = market?.low_sample_warning ? " Few homes are listed here, so month-to-month moves can be noise." : "";
  const unavailable = market === null
    ? "No listing data came back for this property's ZIP code, so there is no monthly history to draw."
    : built.hasEnoughPoints
      ? null
      : `The source returned ${built.points.length} month${built.points.length === 1 ? "" : "s"} with a figure for ${zip}; at least ${MIN_HISTORY_POINTS} are needed to show a trend.`;
  return {
    labels: dates.map(formatMonthLabel),
    series: [{ key: metric, label: copy.name, color: COLORS.accent, values: built.points.map((p) => p.value) }],
    metric: `${copy.name}, ${zip}, by month`,
    caption: `${copy.caption} · ${zip} · monthly`,
    format: copy.format,
    tick: copy.tick,
    headline: changeHeadline(built.changePercent, dates),
    unavailable,
    source: market && {
      name: market.attribution,
      asOf: monthStartDate(market.as_of_month),
      limitation: `Monthly listing figures for ${zip}, latest month ${formatMonthName(market.as_of_month)}: asking prices and active listings, not completed sales.${missing}${lowSample}`,
    },
  };
}

function indexView(report: ValuationReport): HistoryView {
  const comparison = compareIndexSeries(report.price_trend.neighborhood?.points, report.price_trend.metro?.points);
  const wideLabel = report.price_trend.metro?.geography === "state" ? "The state" : report.location.metro_name ?? "The metro area";
  const lineLabel: Record<IndexLine["key"], string> = { neighborhood: "This neighbourhood (census tract)", metro: wideLabel };
  // Solid for the neighbourhood, dashed for the wider area: the two are told apart by line style, not hue.
  const series = comparison.lines.map((line) => ({
    key: line.key,
    label: lineLabel[line.key],
    color: line.key === "neighborhood" ? COLORS.accent : COLORS.slate,
    dashed: line.key === "metro",
    values: line.values,
  }));
  const first = comparison.dates.length > 0 ? formatMonthLabel(comparison.dates[0]) : "";
  const onlyOne = comparison.lines.length === 1 ? ` Only ${lineLabel[comparison.lines[0].key].toLowerCase()} is drawn: ${comparison.isMissingSharedPeriods ? "the two indexes report too few of the same periods to compare" : "the other index was not returned"}.` : "";
  return {
    labels: comparison.dates.map(formatMonthLabel),
    series,
    metric: "House price index, rebased",
    caption: first ? `House price index, ${first} = ${INDEX_BASE}` : "House price index",
    format: formatIndex,
    tick: (v) => v.toFixed(0),
    headline: comparison.lines.length > 0 ? changeHeadline(comparison.lines[0].changePercent, comparison.dates) : null,
    unavailable: comparison.hasEnoughPoints ? null : `Fewer than ${MIN_HISTORY_POINTS} index periods came back for this neighbourhood and its wider area, so no trend is drawn.`,
    source: {
      name: report.price_trend.attribution,
      asOf: comparison.dates.length > 0 ? comparison.dates[comparison.dates.length - 1] : null,
      limitation: first && comparison.hasEnoughPoints
        ? `An index, not a price: each line starts at ${INDEX_BASE} in ${first}, so read the movement.${onlyOne}`
        : "An index, not a price. It came back without enough usable periods to draw.",
    },
  };
}

interface FigureRow {
  label: string;
  values: string[];
}

function FiguresTable({ view }: { view: HistoryView }) {
  const rows: FigureRow[] = view.labels.map((label, i) => ({ label, values: view.series.map((s) => view.format(s.values[i])) }));
  const columns: DataTableColumn<FigureRow>[] = [
    { key: "period", label: "Period", isRowHeader: true, cell: (row) => row.label },
    ...view.series.map((s, i) => ({ key: s.key, label: s.label, isNumeric: true, cell: (row: FigureRow) => row.values[i] })),
  ];
  return <DataTable caption={view.metric} columns={columns} rows={rows} rowKey={(row) => row.label} minWidth={TABLE_MIN_WIDTH_PX} />;
}

function HistoryCharts({ report }: { report: ValuationReport }) {
  const hasIndex = report.price_trend.neighborhood !== null || report.price_trend.metro !== null;
  const options = VIEW_OPTIONS.filter((option) => option.key !== "index" || hasIndex);
  const [choice, setChoice] = useState<ViewKey>("price");
  const active = options.some((option) => option.key === choice) ? choice : "price";
  const view = active === "index" ? indexView(report) : metricView(report, active);
  const activeLabel = options.find((option) => option.key === active)?.label ?? "";
  const isComparison = view.series.length > 1;

  return (
    <div className={SPACE.stack}>
      <div role="radiogroup" aria-label="Local market history: figure shown" onKeyDown={handleRadioKeys} className="flex flex-wrap gap-1">
        {options.map((option, index) => {
          const isActive = option.key === active;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={isActive}
              tabIndex={radioTabIndex(isActive, index, true)}
              onClick={() => setChoice(option.key)}
              className="ws-chip px-2.5 py-1.5 text-xs"
              style={{ fontFamily: FONT_FAMILY.body, fontWeight: isActive ? 600 : 400, color: isActive ? COLORS.canvas : COLORS.inkMuted, backgroundColor: isActive ? COLORS.ink : "transparent", border: `1px solid ${isActive ? COLORS.ink : COLORS.inkFaint}` }}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {view.unavailable !== null ? (
        <UnavailableState what={`${activeLabel} history`}>{view.unavailable} Nothing is estimated or borrowed from a national average in its place.</UnavailableState>
      ) : (
        <div>
          {view.headline && (
            <p className="mb-4" style={{ ...TYPE.body, color: COLORS.ink }}>
              {isComparison ? `${view.series[0].label}: ` : ""}{view.headline}
            </p>
          )}
          {/* Keyed by the choice so a hidden series or an open point does not carry over to another figure. */}
          <LineChart
            key={active}
            labels={view.labels}
            series={view.series}
            metric={view.metric}
            formatValue={view.format}
            formatTick={view.tick}
            axisCaption={view.caption}
            hasAreaFill={!isComparison}
            hasSeriesToggle={isComparison}
          />
          <Disclosure summary="Show these figures as a table">
            <FiguresTable view={view} />
          </Disclosure>
        </div>
      )}
      {view.source && <SourceLine source={view.source.name} asOf={view.source.asOf} limitation={view.source.limitation} />}
    </div>
  );
}

export default function LocalMarketHistory() {
  const report = useValuationReportSource();

  const body = (() => {
    if (report.isLoading) return <LoadingState label="Loading local market history" lines={4} />;
    if (report.error) return <ErrorState message="Could not load the local market history right now." onRetry={() => { void report.refresh(); }} />;
    if (report.source === "demo") {
      return (
        <UnavailableState what="Local market history">
          This chart is drawn from the monthly listing history of a connected property&apos;s ZIP code. No property is connected, and no sample or national
          figures are shown in its place. Connect a property to see its history.
        </UnavailableState>
      );
    }
    if (report.source !== "live") {
      return (
        <UnavailableState what="Local market history">
          This property&apos;s data has not finished loading, so its ZIP code&apos;s monthly history cannot be drawn yet. Nothing is shown in its place.
        </UnavailableState>
      );
    }
    if (report.data === undefined) return <ErrorState message="Could not load the local market history right now." onRetry={() => { void report.refresh(); }} />;
    return <HistoryCharts report={report.data} />;
  })();

  return (
    <div>
      <Eyebrow className="mb-4">Local market history · month by month</Eyebrow>
      {body}
    </div>
  );
}
