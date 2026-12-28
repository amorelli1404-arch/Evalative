"use client";

/**
 * components/dashboard/monitoring/AllHomes.tsx
 *
 * Every property on one line: whose it is, its value and what kind of figure
 * that is, the last change and how old it is.
 */

import { formatSignedPercent } from "../../../lib/chartScale";
import { BASIS_LABEL } from "../../../lib/monitoring";
import { formatAsOf } from "../../../lib/sourceMeta";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, formatCurrency, formatSignedCurrency, type DataTableColumn } from "../ui";
import { FreshnessMark } from "./SourceFreshness";
import type { HomeMonitor } from "./useMonitoringData";

function LastChange({ home }: { home: HomeMonitor }) {
  const { comparison } = home.value;
  if (!comparison) return <span style={{ color: COLORS.inkMuted }}>None recorded</span>;
  const since = formatAsOf(comparison.previousAsOf);
  return (
    <span>
      <span className="block">{formatSignedCurrency(comparison.changeAmount)} ({formatSignedPercent(comparison.changePercent)})</span>
      {since && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>since {since}</span>}
    </span>
  );
}

function Value({ home }: { home: HomeMonitor }) {
  const { basis, value } = home.value;
  if (value === null) return <span style={{ color: COLORS.inkMuted }}>{basis === "entered" ? "Not entered" : "No valuation"}</span>;
  return (
    <span>
      <span className="block" style={{ color: COLORS.ink }}>{formatCurrency(value)}</span>
      <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{BASIS_LABEL[basis]}</span>
    </span>
  );
}

interface AllHomesProps {
  homes: HomeMonitor[];
  shownId: string;
  now: Date;
  onSelect: (id: string) => void;
}

export default function AllHomes({ homes, shownId, now, onSelect }: AllHomesProps) {
  const columns: DataTableColumn<HomeMonitor>[] = [
    {
      key: "home",
      label: "Property",
      isRowHeader: true,
      cell: (home) => (
        <button type="button" className="ws-link text-left break-words" aria-current={home.id === shownId ? "true" : undefined} onClick={() => onSelect(home.id)}>
          {home.title}<span className="sr-only">: show its details</span>
        </button>
      ),
    },
    { key: "client", label: "Client", cell: (home) => <span style={{ color: COLORS.inkMuted }}>{home.client ?? "None"}</span> },
    { key: "value", label: "Value", isNumeric: true, cell: (home) => <Value home={home} /> },
    { key: "change", label: "Last change", isNumeric: true, cell: (home) => <LastChange home={home} /> },
    { key: "age", label: "Value dated", isNumeric: true, cell: (home) => <FreshnessMark source={home.value.basis} asOf={home.value.value === null ? null : home.value.asOf} now={now} /> },
  ];
  return (
    <Card titleId="all-homes-title" title="All properties">
      <DataTable caption="Value, last change and age of the value for every property" columns={columns} rows={homes} rowKey={(home) => home.id} mobile="stack" isRowEmphasised={(home) => homes.length > 1 && home.id === shownId} />
    </Card>
  );
}
