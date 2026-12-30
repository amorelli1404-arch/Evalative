"use client";

/**
 * components/dashboard/performance/leadResultsTable.tsx
 *
 * The lead figures of a period beside those of the one before: for the whole
 * agency, each team and each person. A figure opens the leads behind it.
 * Rows stand in the order of the names and cannot be sorted by a result.
 */

import type { ReactNode } from "react";
import type { ResultFigures } from "../../../lib/api/leads";
import { typicalSeconds, type LeadFigure, type ResultRow, type Who } from "../../../lib/leadResults";
import { durationText } from "../../../lib/leads";
import { shareOf } from "../../../lib/agencyResults";
import { MIN_SAMPLE } from "../../../lib/marketRecords";
import { StatGrid, StatTile } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, type DataTableColumn } from "../ui";

/** The period on the screen, or the one before it. */
export type Which = "now" | "before";
export type OpenFigure = (who: Who, figure: LeadFigure, which: Which) => void;

export const FIGURE_LABELS: Record<LeadFigure, string> = { time: "Typical response time", received: "Leads received", answered: "Answered", missed: "Not answered in time" };
const FIGURES: readonly LeadFigure[] = ["time", "received", "answered", "missed"];

export const countText = (count: number): string => count.toLocaleString("en-US");
export const leadsText = (count: number): string => `${countText(count)} ${count === 1 ? "lead" : "leads"}`;

/** " (62%)", or nothing below the number of leads a percentage needs. */
export function percentText(count: number, total: number): string {
  const share = shareOf(count, total);
  return share === null ? "" : ` (${Math.round(share)}%)`;
}

function timeText(figures: ResultFigures): string {
  const seconds = typicalSeconds(figures);
  if (seconds !== null) return durationText(seconds);
  const { timed_answers: count } = figures;
  return count === 0 ? "No answer timed" : `Too few answers (${countText(count)} of ${MIN_SAMPLE})`;
}

const countOf = (figures: ResultFigures, figure: LeadFigure): number => (figure === "time" ? figures.timed_answers : figures[figure]);
const textOf = (figures: ResultFigures, figure: LeadFigure): string => (figure === "time" ? timeText(figures) : countText(figures[figure]));

export function FigureButton({ label, onOpen, children }: { label: string; onOpen: () => void; children: ReactNode }) {
  return <button type="button" className="ws-link min-h-[44px] text-left tabular-nums" style={{ color: "inherit", font: "inherit" }} aria-label={`${label}. Show the leads behind it`} onClick={onOpen}>{children}</button>;
}

interface FigureProps {
  who: Who;
  figure: LeadFigure;
  which: Which;
  figures: ResultFigures;
  periodTitle: string;
  onOpen: OpenFigure;
}

/** Plain text while there is nothing behind it. */
function Figure({ who, figure, which, figures, periodTitle, onOpen }: FigureProps) {
  const text = textOf(figures, figure);
  if (countOf(figures, figure) === 0) return <>{text}</>;
  return <FigureButton label={`${FIGURE_LABELS[figure]}, ${who.name}, ${periodTitle}: ${text}`} onOpen={() => onOpen(who, figure, which)}>{text}</FigureButton>;
}

export interface PeriodTitles {
  now: string;
  before: string;
}

interface TotalProps {
  who: Who;
  now: ResultFigures;
  before: ResultFigures;
  titles: PeriodTitles;
  onOpen: OpenFigure;
}

export function TotalFigures({ who, now, before, titles, onOpen }: TotalProps) {
  const share = (figures: ResultFigures, figure: LeadFigure): string => (figure === "answered" ? percentText(figures.answered, figures.received) : "");
  return (
    <StatGrid isPaired label={`${who.name}, ${titles.now}`}>
      {FIGURES.map((figure) => (
        <StatTile
          key={figure} label={FIGURE_LABELS[figure]}
          detail={<>{titles.before}: <Figure who={who} figure={figure} which="before" figures={before} periodTitle={titles.before} onOpen={onOpen} />{share(before, figure)}</>}
        >
          <Figure who={who} figure={figure} which="now" figures={now} periodTitle={titles.now} onOpen={onOpen} />{share(now, figure)}
        </StatTile>
      ))}
    </StatGrid>
  );
}

interface RowsProps {
  rows: readonly ResultRow[];
  titles: PeriodTitles;
  /** "Team" or "Person". */
  heading: string;
  caption: string;
  onOpen: OpenFigure;
}

export function RowFigures({ rows, titles, heading, caption, onOpen }: RowsProps) {
  const columns: DataTableColumn<ResultRow>[] = [
    {
      key: "who", label: heading, isRowHeader: true, minWidth: 150,
      cell: ({ who, hasLeft }) => <span className="block min-w-0 break-words" style={TYPE.body}>{who.name}{hasLeft && <span className="block" style={{ color: COLORS.inkMuted }}>Left the agency</span>}</span>,
    },
    ...FIGURES.map((figure): DataTableColumn<ResultRow> => ({
      key: figure, label: FIGURE_LABELS[figure], minWidth: 150, color: COLORS.ink,
      cell: ({ who, now, before }) => (
        <span className="flex min-w-0 flex-col tabular-nums" style={TYPE.body}>
          <span><Figure who={who} figure={figure} which="now" figures={now} periodTitle={titles.now} onOpen={onOpen} /></span>
          <span style={{ color: COLORS.inkMuted }}>{titles.before}: <Figure who={who} figure={figure} which="before" figures={before} periodTitle={titles.before} onOpen={onOpen} /></span>
        </span>
      ),
    })),
  ];
  return <DataTable caption={caption} columns={columns} rows={rows} rowKey={({ id }) => id} mobile="stack" isLong />;
}
