/** lib/profit/periods.ts: the month, quarter or year a report is about, by the calendar. Days are YYYY-MM-DD. */

export const PERIOD_KINDS = { month: "Month", quarter: "Quarter", year: "Year" } as const;
export type PeriodKind = keyof typeof PERIOD_KINDS;

export interface Period {
  kind: PeriodKind;
  /** The first day of it. */
  from: string;
  /** The last day of it. */
  to: string;
  /** For example "December 2026", "Q4 2026" or "2026". */
  title: string;
}

const MONTHS: Record<PeriodKind, number> = { month: 1, quarter: 3, year: 12 };
const dayOf = (year: number, month: number, day: number): string => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

/** The one a day is in, or one `steps` before (negative) or after it. */
export function periodOf(kind: PeriodKind, day: string, steps = 0): Period {
  const [year, month] = day.split("-").map(Number);
  const length = MONTHS[kind];
  const start = Math.floor((month - 1) / length) * length + steps * length;
  const from = dayOf(year, start, 1);
  const [ownYear, ownMonth] = from.split("-").map(Number);
  const title = kind === "year" ? String(ownYear)
    : kind === "quarter" ? `Q${Math.floor((ownMonth - 1) / length) + 1} ${ownYear}`
    : new Date(`${from}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return { kind, from, to: dayOf(year, start + length, 0), title };
}

export const isIn = ({ from, to }: Pick<Period, "from" | "to">, day: string): boolean => day >= from && day <= to;

/** The same day of a later month, or its last day where it is shorter. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const last = Number(dayOf(year, month + months, 0).slice(8));
  return dayOf(year, month - 1 + months, Math.min(date, last));
}
