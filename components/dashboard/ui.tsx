"use client";

/**
 * components/dashboard/ui.tsx
 *
 * The small building blocks every workspace section shares, so each section
 * only describes what it shows rather than restating the same styling.
 * The surfaces they sit on (cards, figure strips, notices) are in cards.tsx.
 */

import { useId, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from "react";
import { formatNumberDraft, parseNumberDraft, settleNumberDraft, syncNumberDraft } from "../../lib/numberDraft";
import { nextSortState, sortRows, type SortDirection, type SortState, type SortValue } from "../../lib/tableSort";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { DataTag, type DataTagKind } from "./states";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";

// Provenance marks live in states.tsx; re-exported so sections import one module.
export { DATA_TAG_COLOR, DEMO_NOTICE_TEXT, DataTag, DemoNotice, SourceLine, StatusDot, type DataTagKind, type SourceLineProps } from "./states";
export { formatChartValue, formatPercent, formatSignedPercent, type ChartValueFormat } from "../../lib/chartScale";

// Made once: a figure that counts is written on every frame, and making a formatter costs more than using it.
const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function formatCurrency(value: number): string {
  return USD.format(value).replace("-", "−");
}

/** An estimated value for display: rounded, so it does not claim precision an estimate does not have. */
export function formatEstimate(value: number): string {
  return formatCurrency(roundEstimate(value));
}

export function formatSignedCurrency(value: number): string {
  return `${value >= 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

/** "$432k" / "$1.25m" for axis labels where full figures would collide. */
export function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  // The minus goes before the dollar sign, as formatCurrency writes it: "−$100k", not "$-100k".
  const sign = value < 0 ? "−" : "";
  // From 999,500 the thousands form would round up to "$1000k".
  if (abs >= 999_500) return `${sign}$${(abs / 1_000_000).toFixed(2)}m`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return formatCurrency(value);
}

export function SectionTitle({ children, className = "mb-4" }: { children: ReactNode; className?: string }) {
  return (
    <h3 className={className} style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>
      {children}
    </h3>
  );
}

export function Eyebrow({ children, className = "mb-2" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`block ${className}`}
      style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}
    >
      {children}
    </span>
  );
}

/** Title block for the decision engines: heading and one-line description. */
export function EngineHeader({ className = "mb-6", ...header }: Pick<SectionHeaderProps, "title" | "description" | "eyebrow" | "level" | "action" | "className">) {
  return (
    <SectionHeader {...header} className={className} />
  );
}

export const INPUT_STYLE = {
  backgroundColor: COLORS.canvas,
  // At least 3:1 against the page, so the edge of a field can be found.
  borderColor: COLORS.inkFaint,
  color: COLORS.ink,
} as const;

interface NumberDraftOptions {
  value: number;
  min: number;
  max?: number;
  /** Committed when the field is cleared, for optional fields. Without it, clearing keeps the last good value. */
  emptyValue?: number;
  onChange: (v: number) => void;
}

/**
 * The text-while-typing behind a number input (rules in lib/numberDraft.ts).
 * Spread the result onto an <input type="number">: the field can be cleared
 * and retyped, the model only receives real numbers inside the limits, and
 * leaving the field settles it on a valid value.
 */
export function useNumberDraft({ value, min, max, emptyValue, onChange }: NumberDraftOptions): {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
} {
  const [draft, setDraft] = useState(() => formatNumberDraft(value));
  const [draftedValue, setDraftedValue] = useState(value);

  // An outside change (slider, reset, loaded scenario) replaces the draft; the text being typed is kept.
  // Done while rendering, so that the box never shows the old figure for a moment.
  if (!Object.is(value, draftedValue)) {
    setDraftedValue(value);
    setDraft(syncNumberDraft(draft, value));
  }

  return {
    value: draft,
    onChange: (event) => {
      const text = event.target.value;
      setDraft(text);
      const isCleared = text.trim() === "" && emptyValue !== undefined;
      const parsed = isCleared ? emptyValue : parseNumberDraft(text, { min, max });
      if (parsed !== null && parsed !== value) onChange(parsed);
    },
    onBlur: () => {
      const settled = settleNumberDraft(draft, { min, max }, value);
      setDraft(formatNumberDraft(settled));
      if (settled !== value) onChange(settled);
    },
  };
}

interface NumberFieldProps {
  label: string;
  value: number;
  step: number;
  min: number;
  max?: number;
  emptyValue?: number;
  onChange: (v: number) => void;
  /** What the figure is and where it comes from, under the box. Outside the label, so its name stays short. */
  note?: ReactNode;
  /** The mark that explains a word in the label (TermHelp). Beside the label and not in it: a button there would take the press and the name. */
  help?: ReactNode;
}

export function NumberField({ label, value, step, min, max, emptyValue, onChange, note, help }: NumberFieldProps) {
  const draft = useNumberDraft({ value, min, max, emptyValue, onChange });
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center gap-1" style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.ink }}>
        <label htmlFor={id} className={help ? "min-w-0" : "min-w-0 flex-1"}>{label}</label>
        {help}
      </div>
      <input
        id={id}
        type="number"
        step={step}
        min={min}
        max={max}
        {...draft}
        aria-describedby={note ? noteId : undefined}
        className="ws-input block w-full px-3 h-11 text-[16px] border tabular-nums"
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
      />
      {note && <div id={noteId} className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{note}</div>}
    </div>
  );
}

export function RangeField({
  label, display, value, min, max, step, onChange,
}: { label: string; display: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-5">
      <div className="flex justify-between items-baseline mb-2">
        <Eyebrow className="">{label}</Eyebrow>
        <span className="text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
        className="ws-range w-full"
        style={rangeFill(value, min, max)}
      />
    </div>
  );
}

/** Fills a .ws-range track up to its thumb. */
export function rangeFill(value: number, min: number, max: number): CSSProperties {
  const share = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  return { "--ws-fill": share } as CSSProperties;
}

/** "+2.5%" for signed slider readouts. */
export function signedPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value}%`;
}

export function StatRow({
  label, value, strong = false, color = COLORS.ink,
}: { label: string; value: ReactNode; strong?: boolean; color?: string }) {
  return (
    <div
      className="flex justify-between gap-4 py-2 text-sm"
      style={{ fontFamily: FONT_FAMILY.body, color: strong ? COLORS.ink : COLORS.inkMuted, fontWeight: strong ? 600 : 400, borderBottom: `1px solid ${COLORS.hairline}` }}
    >
      <span>{label}</span>
      <span className="tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color, fontWeight: 400 }}>{value}</span>
    </div>
  );
}

export function Meter({ percent, thin = false, color = COLORS.accent }: { percent: number; thin?: boolean; color?: string }) {
  const height = thin ? 6 : 8;
  const share = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) / 100 : 0;
  // Scaled rather than resized (see .ws-grow-x), so a changing figure never triggers layout.
  const fill = { height, backgroundColor: color, "--ws-p": share } as CSSProperties;
  return (
    <div className="w-full overflow-hidden ws-print-band" style={{ height, borderRadius: height / 2, backgroundColor: COLORS.hairline }}>
      <div className="ws-grow-x ws-print-mark" style={fill} />
    </div>
  );
}

export function Panel({
  children, tone = "plain", padding = "p-4 md:p-5",
}: { children: ReactNode; tone?: "plain" | "accent"; padding?: string }) {
  return (
    <div
      className={`ws-panel ${padding}`}
      style={
        tone === "plain"
          ? { border: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.paper }
          : { backgroundColor: COLORS.accentSoft, borderColor: "var(--ws-accent-line)" }
      }
    >
      {children}
    </div>
  );
}

const FIGURE_SIZE = {
  sm: TYPE.stat.fontSize,
  md: TYPE.figureLarge.fontSize,
  lg: TYPE.heroFigure.fontSize,
  xl: TYPE.heroFigure.fontSize,
} as const;

/** A large editorial figure. `sm` is the stat size for grids of figures. */
export function Figure({
  children, size = "lg", color = COLORS.ink,
}: { children: ReactNode; size?: "sm" | "md" | "lg" | "xl"; color?: string }) {
  const fontSize = FIGURE_SIZE[size];
  return (
    <span
      className="block tabular-nums"
      style={{ ...TYPE.heroFigure, fontSize, color }}
    >
      {children}
    </span>
  );
}

/** Native <details> disclosure for "how is this calculated" explanations. */
/** `isOpenAtFirst`: starts open where there is room for it; the reader can still fold it away. */
interface DisclosureProps {
  summary: ReactNode;
  isOpenAtFirst?: boolean;
  /** For content rather than an explanation: folded on screen, always open on paper. */
  isOpenInPrint?: boolean;
  children: ReactNode;
}

export function Disclosure({ summary, isOpenAtFirst = false, isOpenInPrint = false, children }: DisclosureProps) {
  return (
    <details className="ws-disclosure mt-2" open={isOpenAtFirst || undefined} data-print-open={isOpenInPrint || undefined}>
      <summary
        className="cursor-pointer list-none inline-flex items-center gap-1.5 min-h-[44px] select-none"
        style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}
      >
        <span className="ws-disclosure-mark" aria-hidden="true">+</span>
        {summary}
      </summary>
      <div className="mt-1 pb-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {children}
      </div>
    </details>
  );
}

/** Small provenance line: where a number came from. */
export function SourceNote({ children }: { children: ReactNode }) {
  return (
    <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

/** Underlined text action used across the workspace instead of boxy buttons. */
export function TextAction({
  children, onClick, className = "", disabled = false, describedBy,
}: { children: ReactNode; onClick: () => void; className?: string; disabled?: boolean; describedBy?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-describedby={describedBy}
      className={`ws-link text-sm disabled:cursor-not-allowed ${className}`}
      style={{ fontFamily: FONT_FAMILY.body, color: disabled ? COLORS.inkFaint : COLORS.ink }}
    >
      {children}
    </button>
  );
}

/** The one dominant action of a group. While it is working it says so and takes no second press. */
export function PrimaryButton({
  children, onClick, disabled = false, isBusy = false, type = "button", size = "md",
}: { children: ReactNode; onClick?: () => void; disabled?: boolean; isBusy?: boolean; type?: "button" | "submit"; size?: "sm" | "md" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      className={`ws-primary inline-flex items-center justify-center gap-2.5 font-semibold disabled:cursor-not-allowed ${isBusy ? "" : "disabled:opacity-50"} ${size === "sm" ? "px-4 min-h-[40px] text-sm" : "px-5 min-h-[44px] text-[16px]"}`}
      style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.accent, color: COLORS.canvas }}
    >
      {isBusy && <span aria-hidden="true" className="ws-spinner" />}
      {children}
    </button>
  );
}

interface SectionHeaderProps {
  title: ReactNode;
  /** Spaced small caps above the title. */
  eyebrow?: ReactNode;
  /** One or two plain sentences under the title. */
  description?: ReactNode;
  /** "view" for the title of a whole view, "section" inside one, "sub" for a part of a section. */
  level?: "view" | "section" | "sub";
  /** What kind of figures the section shows, tagged beside the eyebrow. */
  tag?: DataTagKind;
  /** A control aligned to the right of the title, e.g. a TextAction. */
  action?: ReactNode;
  id?: string;
  className?: string;
}

/** The one heading block for views and sections, so titles share a scale and rhythm. */
export function SectionHeader({ title, eyebrow, description, level = "section", tag, action, id, className = "mb-6" }: SectionHeaderProps) {
  const Heading = level === "sub" ? "h3" : "h2";
  const type = level === "view" ? TYPE.viewTitle : level === "section" ? TYPE.sectionTitle : TYPE.subTitle;
  return (
    <header className={className}>
      {(eyebrow || tag) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
          {eyebrow && <Eyebrow className="flex items-center gap-2.5">{eyebrow}</Eyebrow>}
          {tag && <DataTag kind={tag} />}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <Heading id={id} style={{ ...type, color: COLORS.ink }}>{title}</Heading>
        {action}
      </div>
      {description && (
        <p className="mt-2 max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{description}</p>
      )}
    </header>
  );
}

/* ---------------------------------------------------------------------
 * Tables: hairline rules, no box, figures right-aligned in tabular mono.
 * DataTable covers the common case; Th / Td / TableScroll are the same
 * pieces for tables with markup of their own.
 * ------------------------------------------------------------------ */

const CELL_ALIGN = { left: "text-left", right: "text-right" } as const;

/** Wraps a table so it scrolls sideways inside a labelled, keyboard-reachable region. */
export function TableScroll({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`ws-table-scroll ${className}`} role="region" aria-label={label} tabIndex={0} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {children}
    </div>
  );
}

interface CellProps {
  children?: ReactNode;
  /** Right-aligned; body cells also switch to tabular mono figures. */
  isNumeric?: boolean;
  minWidth?: number;
  className?: string;
}

export function Th({ children, isNumeric = false, minWidth, className = "" }: CellProps) {
  return (
    <th scope="col" className={`py-2.5 pr-4 last:pr-0 ${CELL_ALIGN[isNumeric ? "right" : "left"]} ${className}`} style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted, minWidth }}>
      {children}
    </th>
  );
}

export function Td({
  children, isNumeric = false, minWidth, className = "", color, label, isRowHeader = false,
}: CellProps & { color?: string; /** Column name, shown beside the value when rows stack. */ label?: string; isRowHeader?: boolean }) {
  const Cell = isRowHeader ? "th" : "td";
  const figure: CSSProperties = isNumeric ? TYPE.figure : {};
  return (
    <Cell
      scope={isRowHeader ? "row" : undefined}
      data-label={label}
      className={`py-3 pr-4 last:pr-0 font-normal ${CELL_ALIGN[isNumeric ? "right" : "left"]} ${isNumeric ? "whitespace-nowrap" : ""} ${className}`}
      style={{ ...figure, color: color ?? (isNumeric && !isRowHeader ? COLORS.inkMuted : COLORS.ink), minWidth }}
    >
      {children}
    </Cell>
  );
}

export interface DataTableColumn<Row> {
  key: string;
  /** Plain column name: the header, and the label beside each value when rows stack. */
  label: string;
  /** Header content when it needs more than the plain label. */
  header?: ReactNode;
  isNumeric?: boolean;
  /** The cell that names the row (usually the first); rendered as a row header. */
  isRowHeader?: boolean;
  minWidth?: number;
  /** Text colour for the column's cells; defaults to ink for names and muted ink for figures. */
  color?: string;
  cell: (row: Row, index: number) => ReactNode;
  /** Makes the column sortable: what a row sorts by. A row with no value (null) stays last in both directions. */
  sortValue?: (row: Row) => SortValue;
  /** The direction the first activation of the header sorts in; ascending unless set. */
  sortFirstDirection?: SortDirection;
}

interface DataTableProps<Row> {
  /** Names the table for screen readers and labels its scroll region. */
  caption: string;
  columns: DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  /** Below 640px: keep the columns and scroll sideways, or stack each row as label / value pairs. */
  mobile?: "scroll" | "stack";
  /** Width the table keeps before it scrolls, so columns are never crushed. */
  minWidth?: number;
  /** Rows to pick out, e.g. the reader's own plan. */
  isRowEmphasised?: (row: Row, index: number) => boolean;
  /** The sort the table opens with; its key must be a column that declares sortValue. Rows keep their given order without it. */
  defaultSort?: SortState;
  /** It can have thousands of rows: the first ones are drawn, once sorted, with a control for more. */
  isLong?: boolean;
}

const SORT_MARK: Record<SortDirection | "none", string> = { ascending: "▲", descending: "▼", none: "↕" };

interface SortableThProps {
  label: string;
  children: ReactNode;
  isNumeric?: boolean;
  minWidth?: number;
  /** The direction this column is sorted in, or null when another column (or none) is. */
  direction: SortDirection | null;
  onSort: () => void;
}

/** A column header that sorts: a real button, the state on the th, and a mark whose shape gives the direction. */
function SortableTh({ label, children, isNumeric = false, minWidth, direction, onSort }: SortableThProps) {
  return (
    <th scope="col" aria-sort={direction ?? "none"} className={`pr-4 last:pr-0 ${CELL_ALIGN[isNumeric ? "right" : "left"]}`} style={{ minWidth }}>
      <button
        type="button"
        onClick={onSort}
        title={`Sort by ${label}`}
        className={`inline-flex min-h-[44px] items-center gap-1.5 ${isNumeric ? "flex-row-reverse" : ""}`}
        style={{ ...TYPE.fieldLabel, color: direction === null ? COLORS.inkMuted : COLORS.ink }}
      >
        <span>{children}</span>
        <span aria-hidden="true" style={{ fontSize: "14px", lineHeight: 1, color: direction === null ? COLORS.inkFaint : COLORS.accent }}>{SORT_MARK[direction ?? "none"]}</span>
      </button>
    </th>
  );
}

/** How many rows of a long list are drawn at first, and how many more with each press. */
const ROWS_AT_ONCE = 100;

/** The first rows of a list that is already filtered and sorted, and the control for more to put under it. */
export function useShowMore<Row>(rows: readonly Row[]): { shown: readonly Row[]; more: ReactNode } {
  const [limit, setLimit] = useState(ROWS_AT_ONCE);
  const shown = rows.length > limit ? rows.slice(0, limit) : rows;
  return { shown, more: <ShowMore shown={shown.length} total={rows.length} onMore={() => setLimit(limit + ROWS_AT_ONCE)} /> };
}

function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  const countRef = useRef<HTMLParagraphElement>(null);
  if (total <= ROWS_AT_ONCE) return null;
  const left = total - shown;
  const showMore = () => {
    // The button goes with the last rows, so the focus stays at the place it was pressed.
    if (left <= ROWS_AT_ONCE) countRef.current?.focus();
    onMore();
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-2">
      <p ref={countRef} role="status" tabIndex={-1} style={{ ...TYPE.body, color: COLORS.inkMuted }}>Showing {shown.toLocaleString("en-US")} of {total.toLocaleString("en-US")}</p>
      {left > 0 && <TextAction className="no-print min-h-[44px] text-[16px]" onClick={showMore}>Show {Math.min(left, ROWS_AT_ONCE)} more</TextAction>}
    </div>
  );
}

const DEFAULT_TABLE_MIN_WIDTH_PX = 640;
/** Narrower tables fit a phone without scrolling, so they carry no hint. */
const MIN_COLUMNS_FOR_SCROLL_HINT = 4;

export function DataTable<Row>({ caption, columns, rows, rowKey, mobile = "scroll", minWidth = DEFAULT_TABLE_MIN_WIDTH_PX, isRowEmphasised, defaultSort, isLong = false }: DataTableProps<Row>) {
  const isStacked = mobile === "stack";
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);
  // A table with no sortable column, or a sort on a column that is gone, shows its rows exactly as given.
  const sortedBy = sort === null ? undefined : columns.find((column) => column.key === sort.key && column.sortValue);
  const sortedRows = sort !== null && sortedBy?.sortValue ? sortRows(rows, sortedBy.sortValue, sort.direction) : rows;
  const { shown, more } = useShowMore(sortedRows);
  const shownRows = isLong ? shown : sortedRows;
  const table = (
    <table className={`ws-table text-sm ${isStacked ? "ws-table--stack" : ""}`} style={{ fontFamily: FONT_FAMILY.body, minWidth: isStacked ? undefined : minWidth }}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) =>
            column.sortValue ? (
              <SortableTh
                key={column.key}
                label={column.label}
                isNumeric={column.isNumeric}
                minWidth={column.minWidth}
                direction={sort !== null && sortedBy?.key === column.key ? sort.direction : null}
                onSort={() => setSort((current) => nextSortState(current, column.key, column.sortFirstDirection))}
              >
                {column.header ?? column.label}
              </SortableTh>
            ) : (
              <Th key={column.key} isNumeric={column.isNumeric} minWidth={column.minWidth}>{column.header ?? column.label}</Th>
            ),
          )}
        </tr>
      </thead>
      <tbody>
        {shownRows.map((row, index) => {
          const isEmphasised = isRowEmphasised ? isRowEmphasised(row, index) : false;
          return (
            <tr key={rowKey(row, index)} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}`, backgroundColor: isEmphasised ? COLORS.accentSoft : undefined }}>
              {columns.map((column) => (
                <Td key={column.key} label={column.label} isNumeric={column.isNumeric} isRowHeader={column.isRowHeader} minWidth={column.minWidth} color={column.color}>
                  {column.cell(row, index)}
                </Td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  if (isStacked) return <><div style={{ borderTop: `1px solid ${COLORS.hairline}` }}>{table}</div>{isLong && more}</>;
  return (
    <div>
      {columns.length >= MIN_COLUMNS_FOR_SCROLL_HINT && (
        <p className="ws-table-hint no-print mb-2" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>
          Scroll sideways for all {columns.length} columns
        </p>
      )}
      <TableScroll label={caption}>{table}</TableScroll>
      {isLong && more}
    </div>
  );
}
