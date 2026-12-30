"use client";

/**
 * components/dashboard/performance/GroupTables.tsx
 *
 * The same figures for each agent, team and area, in alphabetical order. They
 * can only be read by name: there is no order by result and no score.
 */

import type { ReactNode } from "react";
import { booksBy, resultsIn, type PeriodResults, type ResultRecord, type ResultsBook } from "../../../lib/agencyResults";
import type { Period } from "../../../lib/profit/periods";
import { Card } from "../cards";
import { FigureButton } from "../profit/parts";
import { COLORS, TYPE } from "../theme";
import { DataTable, type DataTableColumn } from "../ui";
import { WithRecords, type OpenFigure, type RecordLinks } from "./BehindRecords";
import { countText, medianText, type Unit } from "./performanceText";

export interface Group {
  key: string | null;
  name: string;
  now: PeriodResults;
  before: PeriodResults;
}

const NAME_ORDER = new Intl.Collator("en-US", { numeric: true });
const COUNTED = ["approved", "won", "sold", "ended"] as const;
const hasAny = ({ now, before }: Group): boolean => COUNTED.some((key) => now[key].counted.length + before[key].counted.length > 0);

/** Those with something in one of the two periods, by name; what belongs to none of them stands last. */
export function groupsOf(book: ResultsBook, period: Period, previous: Period, keyOf: (record: ResultRecord) => string | null, nameOf: (key: string | null) => string): Group[] {
  return Array.from(booksBy(book, keyOf).entries())
    .map(([key, own]) => ({ key, name: nameOf(key), now: resultsIn(own, period), before: resultsIn(own, previous) }))
    .filter(hasAny)
    .sort((a, b) => Number(a.key === null) - Number(b.key === null) || NAME_ORDER.compare(a.name, b.name));
}

const COUNT_COLUMNS = [
  { key: "approved", label: "Valuations approved", dayLabel: "First approved" },
  { key: "won", label: "Listings won", dayLabel: "Agreement signed" },
  { key: "sold", label: "Listings sold", dayLabel: "Closed" },
  { key: "ended", label: "Ended without a sale", dayLabel: "Ended" },
] as const;
const MEDIAN_COLUMNS = [
  { key: "toContract", label: "Listed to under contract", unit: "days", valueLabel: "Days" },
  { key: "priceKept", label: "Sold against original price", unit: "percent", valueLabel: "Sold price of original" },
] as const satisfies readonly { key: keyof PeriodResults; label: string; unit: Unit; valueLabel: string }[];

const Before = ({ children }: { children: ReactNode }) => <span className="block" style={{ ...TYPE.body, whiteSpace: "normal", color: COLORS.inkMuted }}>{children}</span>;

function columnsOf(what: string, period: Period, previous: Period, open: OpenFigure, hasMedians: boolean): DataTableColumn<Group>[] {
  const counts = COUNT_COLUMNS.map(({ key, label, dayLabel }): DataTableColumn<Group> => ({
    key, label, isNumeric: true,
    cell: ({ name, now, before }) => {
      const text = countText(now[key].counted.length);
      return <span className="block min-w-0"><FigureButton label={`${label}, ${name}, ${period.title}: ${text}. Show what is behind it`} onOpen={() => open({ title: `${label}, ${name}, ${period.title}`, dayLabel, figure: now[key] })}>{text}</FigureButton><Before>{previous.title}: {countText(before[key].counted.length)}</Before></span>;
    },
  }));
  const medians = MEDIAN_COLUMNS.map(({ key, label, unit, valueLabel }): DataTableColumn<Group> => ({
    key, label, isNumeric: true,
    cell: ({ name, now, before }) => {
      const text = medianText(now[key], unit);
      return <span className="block min-w-0"><FigureButton label={`${label}, ${name}, ${period.title}: ${text}. Show what is behind it`} onOpen={() => open({ title: `${label}, ${name}, ${period.title}`, dayLabel: "Closed", figure: now[key], unit, valueLabel })}>{text}</FigureButton><Before>{previous.title}: {medianText(before[key], unit)}</Before></span>;
    },
  }));
  return [{ key: "name", label: what, isRowHeader: true, minWidth: 150, cell: ({ name }) => name }, ...counts, ...(hasMedians ? medians : [])];
}

interface GroupTableProps {
  id: string;
  title: string;
  description: string;
  /** The first column: "Agent", "Team" or "Area". */
  what: string;
  groups: readonly Group[];
  period: Period;
  previous: Period;
  links: RecordLinks;
  hasMedians?: boolean;
  action?: ReactNode;
}

export default function GroupTable({ id, title, description, what, groups, period, previous, links, hasMedians = false, action }: GroupTableProps) {
  return (
    <WithRecords links={links}>
      {(open) => (
        <Card headingLevel={3} titleId={id} title={title} description={description} action={action}>
          {groups.length === 0
            ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No valuation was approved and no listing was won, sold or ended in {period.title} or {previous.title}.</p>
            : <DataTable caption={`${title}, ${period.title}`} columns={columnsOf(what, period, previous, open, hasMedians)} rows={groups} rowKey={({ key }) => key ?? "none"} mobile="stack" isLong />}
        </Card>
      )}
    </WithRecords>
  );
}
