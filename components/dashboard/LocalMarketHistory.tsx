"use client";

/**
 * components/dashboard/LocalMarketHistory.tsx
 *
 * The local market history the valuation report already returns, drawn:
 * the ZIP code's monthly median asking price, homes for sale and days on
 * market, and the neighborhood and metro price indexes side by side. One
 * metric at a time, over a chosen period, or the last twelve months beside
 * the same months a year earlier.
 *
 * Only a connected, synced property has this history. With no property
 * connected, while syncing, or when the source returned too few months, the
 * section says so -- there are no sample or national figures in its place.
 * The series arithmetic is in lib/marketHistory.ts.
 */

import { useState } from "react";
import type { ValuationReport } from "../../lib/api/client";
import {
  HISTORY_RANGES, INDEX_BASE, MIN_HISTORY_POINTS, compareIndexSeries, compareWithYearBefore, hasEnoughPoints, lastMonths, periodChangePercent, formatMonthLabel, formatMonthName, metricSeries, monthStartDate,
  type HistoryMetric, type HistoryRange, type IndexLine, type IndexPoint, type SeriesPoint,
} from "../../lib/marketHistory";
import LineChart, { type LineSeries } from "./charts/LineChart";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { ErrorState, LoadingState, SourceLine, UnavailableState } from "./states";
import { COLORS, FONT_FAMILY, SPACE, TYPE } from "./theme";
import { DataTable, Disclosure, Eyebrow, formatCompactCurrency, formatCurrency, formatPercent, formatSignedPercent, type DataTableColumn } from "./ui";
import { useValuationReportSource } from "./usePropertyData";

type ViewKey = HistoryMetric | "index";
type Period = HistoryRange | "yearBefore";

const PERIOD_LABEL: Record<Period, string> = { "1y": "1 year", "2y": "2 years", all: "All", yearBefore: "Against a year before" };

/** The periods that can really be drawn: a shorter one must cut something off and still leave a trend. */
function availablePeriods(points: readonly SeriesPoint[], canCompare: boolean): Period[] {
  const ranges = (["1y", "2y"] as const).filter((range) => {
    const cut = lastMonths(points, HISTORY_RANGES[range]);
    return cut.length < points.length && hasEnoughPoints(cut);
  });
  return [...ranges, "all", ...(canCompare && hasEnoughPoints(compareWithYearBefore(points)) ? (["yearBefore"] as const) : [])];
}

const indexPoints = (points: readonly IndexPoint[] | null | undefined): SeriesPoint[] =>
  [...(points ?? [])].map((point) => ({ date: point.period_end, value: point.index_value })).sort((a, b) => a.date.localeCompare(b.date));

function cutIndex(points: readonly IndexPoint[] | null | undefined, range: HistoryRange): IndexPoint[] {
  return lastMonths(indexPoints(points), HISTORY_RANGES[range]).map((point) => ({ period_end: point.date, index_value: point.value }));
}

const VIEW_OPTIONS: { key: ViewKey; label: string }[] = [
  { key: "price", label: "Asking price" },
  { key: "listings", label: "Homes for sale" },
  { key: "days", label: "Days on market" },
  { key: "index", label: "Neighborhood vs wider area" },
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

/** The last twelve months of a figure as a solid line over the same months a year earlier, dashed. */
function withYearBefore(view: HistoryView, points: readonly SeriesPoint[]): HistoryView {
  const pairs = compareWithYearBefore(points);
  if (view.unavailable !== null || pairs.length === 0) return view;
  const latest = pairs[pairs.length - 1];
  const change = periodChangePercent([{ date: latest.date, value: latest.yearBefore }, { date: latest.date, value: latest.value }]);
  const direction = change === null ? null : change > 0 ? "higher" : "lower";
  return {
    ...view,
    labels: pairs.map((pair) => formatMonthLabel(pair.date)),
    series: [
      { ...view.series[0], label: "Last 12 months", values: pairs.map((pair) => pair.value) },
      { key: "year-before", label: "A year before", color: COLORS.slate, dashed: true, values: pairs.map((pair) => pair.yearBefore) },
    ],
    headline: change === null ? null : change === 0 ? `Level with a year before in ${formatMonthLabel(latest.date)}` : `${formatPercent(Math.abs(change))} ${direction} in ${formatMonthLabel(latest.date)} than a year before`,
  };
}

function metricView(report: ValuationReport, metric: HistoryMetric, period: Period): HistoryView {
  const copy = METRIC_COPY[metric];
  const market = report.market_conditions;
  const built = metricSeries(market?.history ?? [], metric);
  const points = period === "yearBefore" ? built.points : lastMonths(built.points, HISTORY_RANGES[period]);
  const dates = points.map((p) => p.date);
  const zip = market ? `ZIP code ${market.zip_code}` : "this ZIP code";
  const missing = built.missingCount > 0 ? ` ${built.missingCount} month${built.missingCount === 1 ? " has" : "s have"} no figure and ${built.missingCount === 1 ? "is" : "are"} left out, not counted as zero.` : "";
  const lowSample = market?.low_sample_warning ? " Few homes are listed here, so month-to-month moves can be noise." : "";
  const unavailable = market === null
    ? "No listing data came back for this property's ZIP code, so there is no monthly history to draw."
    : built.hasEnoughPoints
      ? null
      : `The source returned ${built.points.length} month${built.points.length === 1 ? "" : "s"} with a figure for ${zip}; at least ${MIN_HISTORY_POINTS} are needed to show a trend.`;
  const view: HistoryView = {
    labels: dates.map(formatMonthLabel),
    series: [{ key: metric, label: copy.name, color: COLORS.accent, values: points.map((p) => p.value) }],
    metric: `${copy.name}, ${zip}, by month`,
    caption: `${copy.caption} · ${zip} · monthly`,
    format: copy.format,
    tick: copy.tick,
    headline: changeHeadline(periodChangePercent(points), dates),
    unavailable,
    source: market && {
      name: market.attribution,
      asOf: monthStartDate(market.as_of_month),
      limitation: `Monthly listing figures for ${zip}, latest month ${formatMonthName(market.as_of_month)}: asking prices and active listings, not completed sales.${missing}${lowSample}`,
    },
  };
  return period === "yearBefore" ? withYearBefore(view, built.points) : view;
}

function indexView(report: ValuationReport, range: HistoryRange): HistoryView {
  const comparison = compareIndexSeries(cutIndex(report.price_trend.neighborhood?.points, range), cutIndex(report.price_trend.metro?.points, range));
  const wideLabel = report.price_trend.metro?.geography === "state" ? "The state" : report.location.metro_name ?? "The metro area";
  const lineLabel: Record<IndexLine["key"], string> = { neighborhood: "This neighborhood (census tract)", metro: wideLabel };
  // Solid for the neighborhood, dashed for the wider area: the two are told apart by line style, not hue.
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
    unavailable: comparison.hasEnoughPoints ? null : `Fewer than ${MIN_HISTORY_POINTS} index periods came back for this neighborhood and its wider area, so no trend is drawn.`,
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

function ChipGroup<Key extends string>({ label, options, active, onChange }: { label: string; options: { key: Key; label: string }[]; active: Key; onChange: (key: Key) => void }) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={handleRadioKeys} className="flex flex-wrap gap-1">
      {options.map((option, index) => {
        const isActive = option.key === active;
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={isActive}
            tabIndex={radioTabIndex(isActive, index, true)}
            onClick={() => onChange(option.key)}
            className="ws-chip px-2.5 py-1.5 text-xs"
            style={{ fontFamily: FONT_FAMILY.body, fontWeight: isActive ? 600 : 400, color: isActive ? COLORS.canvas : COLORS.inkMuted, backgroundColor: isActive ? COLORS.ink : "transparent", border: `1px solid ${isActive ? COLORS.ink : COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function HistoryCharts({ report }: { report: ValuationReport }) {
  const hasIndex = report.price_trend.neighborhood !== null || report.price_trend.metro !== null;
  const options = VIEW_OPTIONS.filter((option) => option.key !== "index" || hasIndex);
  const [choice, setChoice] = useState<ViewKey>("price");
  const [period, setPeriod] = useState<Period>("all");
  const active = options.some((option) => option.key === choice) ? choice : "price";
  const history = active === "index"
    ? indexPoints(report.price_trend.neighborhood?.points ?? report.price_trend.metro?.points)
    : metricSeries(report.market_conditions?.history ?? [], active).points;
  const periods = availablePeriods(history, active !== "index");
  const shownPeriod = periods.includes(period) ? period : "all";
  const view = active === "index" ? indexView(report, shownPeriod === "yearBefore" ? "all" : shownPeriod) : metricView(report, active, shownPeriod);
  const activeLabel = options.find((option) => option.key === active)?.label ?? "";
  const isComparison = view.series.length > 1;

  return (
    <div className={SPACE.stack}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChipGroup label="Local market history: figure shown" options={options} active={active} onChange={setChoice} />
        {periods.length > 1 && <ChipGroup label="Period" options={periods.map((key) => ({ key, label: PERIOD_LABEL[key] }))} active={shownPeriod} onChange={setPeriod} />}
      </div>

      {view.unavailable !== null ? (
        <UnavailableState what={`${activeLabel} history`}>{view.unavailable} Nothing is estimated or borrowed from a national average in its place.</UnavailableState>
      ) : (
        <div>
          {view.headline && (
            <p className="mb-4" style={{ ...TYPE.body, color: COLORS.ink }}>
              {active === "index" && isComparison ? `${view.series[0].label}: ` : ""}{view.headline}
            </p>
          )}
          {/* Keyed by the choice so a hidden series or an open point does not carry over to another figure. */}
          <LineChart
            key={`${active}-${shownPeriod}`}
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
