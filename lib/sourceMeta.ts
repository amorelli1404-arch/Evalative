/**
 * lib/sourceMeta.ts
 *
 * One shape for "where did this figure come from": the source, the date it
 * is as of, what it cannot tell you, and whether it is demonstration data.
 * Every source note built from it reads the same way, and a demo figure is
 * never attributed to a real provider -- the demo line names the provider
 * only to say the figure did NOT come from it.
 *
 * Also holds the two small date helpers the other pure libs share, so a
 * date-only string ("2026-06-12") is never shifted a day by the reader's
 * time zone.
 */

export interface SourceMeta {
  /** Who the figure comes from, e.g. "RentCast". */
  source: string;
  /** ISO date or timestamp the figure is as of; null when the source reports none. */
  asOf: string | null;
  /** What the figure cannot tell the reader; null when there is nothing to add. */
  limitation: string | null;
  /** True for demonstration data shown while no property is connected. */
  isDemo: boolean;
}

export interface SourceMetaOptions {
  asOf?: string | null;
  limitation?: string | null;
  isDemo?: boolean;
}

export const DATE_NOT_REPORTED = "date not reported";
export const DEMO_LIMITATION = "Illustrative figures, not a real address. Connect a property to replace them.";

const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_MONTH = 12;
const MAX_DAY = 31;

export interface CalendarDate {
  year: number;
  /** 1-12. */
  month: number;
  day: number;
}

/**
 * The calendar date an ISO string names. A date-only string is read as
 * written; a full timestamp is read in UTC. Null for anything unparseable.
 */
export function parseCalendarDate(iso: string | null | undefined): CalendarDate | null {
  if (!iso) return null;
  const dateOnly = DATE_ONLY_PATTERN.exec(iso.trim());
  if (dateOnly) {
    const [year, month, day] = [Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3])];
    const isValid = month >= 1 && month <= MAX_MONTH && day >= 1 && day <= MAX_DAY;
    return isValid ? { year, month, day } : null;
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return { year: parsed.getUTCFullYear(), month: parsed.getUTCMonth() + 1, day: parsed.getUTCDate() };
}

/** "Jun 12, 2026" -- the form the workspace already uses for dates. */
export function formatCalendarDate(date: CalendarDate): string {
  return `${MONTH_ABBREVIATIONS[date.month - 1]} ${date.day}, ${date.year}`;
}

/** The as-of date for display; null when it is missing or unparseable, never a guess. */
export function formatAsOf(asOf: string | null | undefined): string | null {
  const date = parseCalendarDate(asOf);
  return date ? formatCalendarDate(date) : null;
}

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The reader's own calendar day of a moment, such as when something was saved or run. A plain date stays the day it names. */
export function formatMoment(timestamp: string | null | undefined): string | null {
  if (!timestamp || PLAIN_DATE.test(timestamp)) return formatAsOf(timestamp);
  const moment = new Date(timestamp);
  if (Number.isNaN(moment.getTime())) return null;
  return formatCalendarDate({ year: moment.getFullYear(), month: moment.getMonth() + 1, day: moment.getDate() });
}

/** Builds a SourceMeta with the unset parts explicit (null / false). */
export function sourceMeta(source: string, options: SourceMetaOptions = {}): SourceMeta {
  return {
    source: source.trim(),
    asOf: options.asOf ?? null,
    limitation: options.limitation ?? null,
    isDemo: options.isDemo ?? false,
  };
}

/** The demo counterpart of a real note: same provider named, marked as not from it. */
export function toDemoSourceMeta(meta: SourceMeta, limitation: string = DEMO_LIMITATION): SourceMeta {
  return { ...meta, asOf: null, limitation, isDemo: true };
}

/**
 * "Source: RentCast · as of Jun 12, 2026", "Source: RentCast · date not
 * reported", or for sample data "Sample data · not from RentCast".
 */
export function formatSourceLine(meta: SourceMeta): string {
  // Some sources are named with a full sentence; its period would sit in the middle of the line.
  const source = meta.source.replace(/\.+$/, "");
  if (meta.isDemo) {
    return source ? `Sample data · not from ${source}` : "Sample data";
  }
  const date = formatAsOf(meta.asOf);
  const when = date ? `as of ${date}` : DATE_NOT_REPORTED;
  return source ? `Source: ${source} · ${when}` : `Source not reported · ${when}`;
}

/** The source line followed by the limitation, as one sentence-cased note. */
export function formatSourceNote(meta: SourceMeta): string {
  const line = formatSourceLine(meta);
  const limitation = meta.limitation ? meta.limitation.trim() : "";
  return limitation ? `${line}. ${limitation}` : `${line}.`;
}
