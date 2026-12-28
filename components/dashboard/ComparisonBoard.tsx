"use client";

/**
 * components/dashboard/ComparisonBoard.tsx
 *
 * The comparison itself, given rows: which property leads on which measure,
 * a ranking on one chosen measure, and the full side-by-side table.
 * PropertyComparison owns the loading and the saved data; only the lookup
 * dates are read here.
 * Leading and ranking come from lib/propertyComparison.ts, where a missing
 * figure is never read as zero.
 */

import { useState } from "react";
import { HIGHER_IS_BETTER, RANK_METRICS, leadCounts, metricLeaders, rankProperties, type ComparisonRow, type RankMetric } from "../../lib/propertyComparison";
import { AccountSourceLine, LookupDate, useLookupDates, type LookupDates } from "./AccountLookups";
import { Card } from "./cards";
import SlidingTabs from "./SlidingTabs";
import { COLORS, TYPE } from "./theme";
import { DataTable, Meter, SourceNote, TextAction, formatCurrency, formatSignedCurrency, type DataTableColumn } from "./ui";
import printTable from "./printTable.module.css";

interface MetricCopy {
  key: RankMetric;
  label: string;
  /** Short enough for one tab in a row of six. */
  tab: string;
  format: (value: number) => string;
}

const METRICS: MetricCopy[] = [
  { key: "grossYieldPercent", label: "Gross yield", tab: "Yield", format: (v) => `${v.toFixed(1)}%` },
  { key: "monthlyCashFlow", label: "Monthly cash flow", tab: "Cash flow", format: formatSignedCurrency },
  { key: "valuePerSqft", label: "Value per sq ft", tab: "Per sq ft", format: (v) => `$${Math.round(v)}` },
  { key: "value", label: "Estimated value", tab: "Value", format: formatCurrency },
  { key: "monthlyRent", label: "Monthly rent", tab: "Rent", format: formatCurrency },
  { key: "equity", label: "Equity", tab: "Equity", format: formatCurrency },
];

const METRIC_LABEL = Object.fromEntries(METRICS.map((m) => [m.key, m.label])) as Record<RankMetric, string>;
const METRIC_TABS = METRICS.map(({ key, tab }) => ({ key, label: tab }));
const RULE = `1px solid ${COLORS.hairline}`;

function leadSentence(counts: ReturnType<typeof leadCounts>): string {
  const [first, second] = counts;
  if (!first || first.metrics.length === 0) return "No property has a clear lead on any measure yet.";
  if (second && second.metrics.length === first.metrics.length) return "No single property leads on the most measures.";
  return `${first.address} leads on ${first.metrics.length} of the ${RANK_METRICS.length} measures.`;
}

function Leaders({ rows }: { rows: ComparisonRow[] }) {
  return (
    <Card
      titleId="comparison-leaders-title"
      title={leadSentence(leadCounts(rows))}
      description="Where each one leads. A property leads a measure when its figure is the best of those that have one. The measures are not weighted, so leading on more of them is a description, not a recommendation."
    >
      <ul>
        {leadCounts(rows).map((entry) => (
          <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,3fr)_minmax(0,4fr)_120px_64px] items-center gap-x-6 gap-y-1 py-3" style={{ borderTop: RULE }}>
            <span className="min-w-0 break-words" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{entry.address}</span>
            <span className="col-span-2 md:col-span-1 row-start-2 md:row-start-auto" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              {entry.metrics.length > 0 ? entry.metrics.map((metric) => METRIC_LABEL[metric]).join(", ") : "Leads on none"}
            </span>
            <span aria-hidden="true" className="hidden md:flex gap-1">
              {RANK_METRICS.map((metric) => (
                <span key={metric} className="ws-print-mark h-1.5 flex-1" style={{ borderRadius: 3, backgroundColor: entry.metrics.includes(metric) ? COLORS.accent : COLORS.hairline }} />
              ))}
            </span>
            <span className="text-right whitespace-nowrap" style={{ ...TYPE.figure, fontSize: TYPE.body.fontSize, fontWeight: 600, color: entry.metrics.length > 0 ? COLORS.ink : COLORS.inkMuted }}>
              {entry.metrics.length}<span style={{ fontWeight: 400, color: COLORS.inkMuted }}> of {RANK_METRICS.length}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function RankRow({ row, place, metric, scale }: { row: ComparisonRow; place: number; metric: MetricCopy; scale: number }) {
  const value = row[metric.key];
  const isNegative = value !== null && value < 0;
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] sm:grid-cols-[1.5rem_minmax(0,2fr)_minmax(0,3fr)_7rem] items-center gap-x-4 gap-y-2 py-3" style={{ borderTop: RULE }}>
      <span style={{ ...TYPE.figure, fontSize: TYPE.caption.fontSize, color: COLORS.inkMuted }}>{value === null ? "—" : place}</span>
      <span className="min-w-0 break-words" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{row.address}</span>
      <span aria-hidden="true" className="col-span-3 sm:col-span-1 row-start-2 sm:row-start-auto">
        {value !== null && <Meter thin percent={(Math.abs(value) / scale) * 100} color={isNegative ? COLORS.clay : place === 1 ? COLORS.accent : COLORS.slate} />}
      </span>
      <span className="text-right whitespace-nowrap" style={{ ...TYPE.figure, fontSize: TYPE.body.fontSize, fontWeight: 600, color: value === null ? COLORS.inkMuted : isNegative ? COLORS.clay : COLORS.ink }}>
        {value === null ? "No data" : metric.format(value)}
      </span>
    </li>
  );
}

function Ranking({ rows }: { rows: ComparisonRow[] }) {
  const [metricKey, setMetricKey] = useState<RankMetric>("grossYieldPercent");
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];
  const ranked = rankProperties(rows, metric.key);
  const sizes = ranked.map((row) => row[metric.key]).filter((v): v is number => v !== null).map(Math.abs);
  const scale = Math.max(...sizes, 1);
  return (
    <Card titleId="comparison-ranking-title" title={`Ranked by ${metric.label.toLowerCase()}, ${HIGHER_IS_BETTER[metric.key] ? "highest" : "lowest"} first`}>
      {/* Six choices: two rows of three on a phone, one row from there up. */}
      <SlidingTabs label="Rank by" options={METRIC_TABS} active={metricKey} onChange={setMetricKey} className="mb-4 max-sm:!grid-flow-row max-sm:grid-cols-3" />
      <ol>{ranked.map((row, index) => <RankRow key={row.id} row={row} place={index + 1} metric={metric} scale={scale} />)}</ol>
    </Card>
  );
}

const TABLE_MIN_WIDTH_PX = 980;
const TABLE_METRICS: { key: RankMetric; label: string }[] = [
  { key: "value", label: "Estimated value" },
  { key: "valuePerSqft", label: "Per sq ft" },
  { key: "monthlyRent", label: "Rent" },
  { key: "grossYieldPercent", label: "Gross yield" },
  { key: "monthlyCashFlow", label: "Cash flow" },
  { key: "equity", label: "Equity" },
];
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One figure of the table; the best of its column has a mark and a word for it, not only a color. */
function MetricFigure({ row, metric, isBest }: { row: ComparisonRow; metric: RankMetric; isBest: boolean }) {
  const value = row[metric];
  if (value === null) return <span style={{ color: COLORS.inkMuted }}>—</span>;
  const isNegative = metric === "monthlyCashFlow" && value < 0;
  const format = METRICS.find((m) => m.key === metric)?.format ?? String;
  return (
    <span style={{ color: isNegative ? COLORS.clay : isBest ? COLORS.accent : COLORS.ink, fontWeight: isBest ? 600 : 400 }}>
      {isBest && <span aria-hidden="true" className="ws-print-mark mr-1.5 inline-block align-middle" style={{ width: 6, height: 6, borderRadius: 2, backgroundColor: COLORS.accent }} />}
      {format(value)}
      {isBest && <span className="sr-only"> (best)</span>}
    </span>
  );
}

interface ComparisonTableProps {
  rows: ComparisonRow[];
  activeId: string | null;
  onOpen?: (id: string) => void;
}

function tableColumns({ rows, activeId, onOpen }: ComparisonTableProps, dateOf: LookupDates["dateOf"]): DataTableColumn<ComparisonRow>[] {
  const leaders = metricLeaders(rows);
  return [
    {
      key: "address", label: "Property", isRowHeader: true, minWidth: 190,
      cell: (row) => <>{row.address}{row.status !== "synced" && <span className="ml-2" style={{ ...TYPE.source, color: COLORS.ochre }}>{capitalise(row.status)}</span>}{onOpen && row.status === "synced" && <LookupDate date={dateOf(row.id)} />}</>,
    },
    { key: "rooms", label: "Beds · baths", isNumeric: true, cell: (row) => <>{row.bedrooms ?? "—"} · {row.bathrooms ?? "—"}</> },
    { key: "size", label: "Size", isNumeric: true, cell: (row) => (row.sqft === null ? "—" : row.sqft.toLocaleString("en-US")) },
    ...TABLE_METRICS.map(({ key, label }): DataTableColumn<ComparisonRow> => ({ key, label, isNumeric: true, cell: (row) => <MetricFigure row={row} metric={key} isBest={leaders[key] === row.id} /> })),
    ...(onOpen || activeId !== null ? [{
      key: "open", label: "Open", header: <span className="sr-only">Open</span>, isNumeric: true,
      cell: (row: ComparisonRow) => (row.id === activeId ? <span style={{ ...TYPE.caption, color: COLORS.accent }}>Open now</span> : onOpen ? <TextAction onClick={() => onOpen(row.id)}>Analyze<span className="sr-only"> {row.address}</span></TextAction> : null),
    }] : []),
  ];
}

export default function ComparisonBoard({ rows, activeId, onOpen }: ComparisonTableProps) {
  const { dateOf, oldest } = useLookupDates();
  return (
    <div className="flex flex-col gap-4">
      <Leaders rows={rows} />
      <Ranking rows={rows} />
      <Card titleId="comparison-table-title" title={`Side by side, ${rows.length} properties`}>
        <div className={printTable.fitsPaper}>
          <DataTable
            caption="Properties side by side"
            columns={tableColumns({ rows, activeId, onOpen }, dateOf)}
            rows={rows}
            rowKey={(row) => row.id}
            minWidth={TABLE_MIN_WIDTH_PX}
            isRowEmphasised={(row) => row.id === activeId}
          />
        </div>
        <div className="mt-4 max-w-4xl flex flex-col gap-2">
          {onOpen && <AccountSourceLine oldest={oldest} />}
          <SourceNote>
            A small square marks the best figure in its column (for price per square foot, the lowest).{" "}
            {onOpen ? "Values are each property's RentCast computer estimate; rent is its RentCast rent estimate." : "These properties are invented examples."} Cash flow applies
            Evalative&apos;s standard allowances for management, empty months, maintenance, tax and insurance plus the mortgage balance and
            rate you entered for that property. That is the same basis for every row, so it can differ from the Investment
            returns page. &quot;—&quot; means that figure isn&apos;t available yet, and it ranks last.
            {onOpen && " Analyze a property to see its full assessment, valuation spectrum and scenarios."}
          </SourceNote>
        </div>
      </Card>
    </div>
  );
}
