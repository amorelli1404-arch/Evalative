/**
 * lib/monthlyReport/store.ts
 *
 * The monthly reports kept in this browser, one per calendar month and
 * account. The current month is replaced while it lasts; an earlier month is
 * never changed again, except to remove a home the user deleted.
 */

import { groupBy } from "../groupBy";
import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { homeSchema, reportSchema, type HomeSnapshot, type MonthlyReport } from "./types";

export const MAX_MONTHS_KEPT = 24;

export interface MonthlyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The calendar month in the user's own time zone, as "2026-12". */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const isSameSlot = (a: MonthlyReport, b: Pick<MonthlyReport, "accountId" | "month">): boolean => a.accountId === b.accountId && a.month === b.month;

export function parseMonthlyReports(raw: string | null): MonthlyReport[] {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? "null");
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored.reduce<MonthlyReport[]>((kept, entry: unknown) => {
    const parsed = reportSchema.safeParse(entry);
    if (!parsed.success || parsed.data.homes.length === 0 || kept.some((report) => isSameSlot(report, parsed.data))) return kept;
    const homes = parsed.data.homes.filter((home, index, all) => all.findIndex((other) => other.id === home.id) === index);
    return [...kept, { ...parsed.data, homes }];
  }, []);
}

/** Every account's reports. Storage that cannot be read gives none. */
export function readMonthlyReports(store: Pick<MonthlyStore, "getItem">): MonthlyReport[] {
  try {
    return parseMonthlyReports(store.getItem(MONTHLY_REPORTS_KEY));
  } catch {
    return [];
  }
}

/** False when the browser refused. */
export function writeMonthlyReports(store: Pick<MonthlyStore, "setItem">, reports: readonly MonthlyReport[]): boolean {
  try {
    store.setItem(MONTHLY_REPORTS_KEY, JSON.stringify(reports));
    return true;
  } catch {
    return false;
  }
}

/** One account's reports, newest month first. */
export function reportsOf(reports: readonly MonthlyReport[], accountId: string | null): MonthlyReport[] {
  return reports.filter((report) => report.accountId === accountId).sort((a, b) => b.month.localeCompare(a.month));
}

/**
 * Market facts and advice are only known for the home that is open, so what
 * was recorded earlier this month stays when another home is open now. Advice
 * goes with the figures it was worked out from.
 */
function carryForward(home: HomeSnapshot, earlier: HomeSnapshot | undefined): HomeSnapshot {
  if (!earlier || home.status === "own") return home;
  const isSameValue = home.value?.amount === earlier.value?.amount;
  return {
    ...home,
    comparables: home.comparables ?? earlier.comparables,
    market: home.market ?? earlier.market,
    rental: home.rental ?? earlier.rental,
    mortgageRate: home.mortgageRate ?? earlier.mortgageRate,
    advice: home.advice ?? (isSameValue ? earlier.advice : null),
  };
}

/** By title, so a report reads the same whoever recorded its homes. */
export const inOrder = <T extends { id?: unknown; title?: unknown }>(homes: readonly T[]): T[] =>
  [...homes].sort((a, b) => String(a.title ?? "").localeCompare(String(b.title ?? ""), "en", { numeric: true }) || String(a.id ?? "").localeCompare(String(b.id ?? "")));

/** The account's newest months, with other accounts' left alone. */
function withinLimit(reports: readonly MonthlyReport[], accountId: string | null): MonthlyReport[] {
  const kept = reportsOf(reports, accountId).slice(0, MAX_MONTHS_KEPT);
  return reports.filter((report) => report.accountId !== accountId || kept.includes(report));
}

export interface MonthlyUpdate {
  accountId: string | null;
  homes: readonly HomeSnapshot[];
  /** False when the account's homes could not be read: the ones recorded earlier this month then stay. */
  isAccountComplete: boolean;
  now: Date;
}

/**
 * The reports with the current month brought up to date. Returns the same
 * array when nothing changed. Every other month is left exactly as it was,
 * and nothing is written into a month that a later report has closed.
 */
export function upsertMonthlyReport(reports: MonthlyReport[], update: MonthlyUpdate): MonthlyReport[] {
  const { accountId, now } = update;
  const month = monthOf(now);
  if (reports.some((report) => report.accountId === accountId && report.month > month)) return reports;
  const current = reports.find((report) => isSameSlot(report, { accountId, month }));
  const known = current?.homes ?? [];
  const knownById = groupBy(known, ({ id }) => [id]);
  const fresh = update.homes.map((home) => carryForward(home, knownById.get(home.id)?.[0]));
  const freshIds = new Set(fresh.map(({ id }) => id));
  const waiting = update.isAccountComplete ? [] : known.filter((home) => home.status !== "own" && !freshIds.has(home.id));
  // Parsed so that new and stored homes have the same shape and can be compared as text.
  const homes = inOrder([...fresh, ...waiting].flatMap((home) => {
    const parsed = homeSchema.safeParse(home);
    return parsed.success ? [parsed.data] : [];
  }));
  if (JSON.stringify(homes) === JSON.stringify(known)) return reports;
  const others = reports.filter((report) => report !== current);
  if (homes.length === 0) return others;
  return withinLimit([...others, { accountId, month, updatedAt: now.toISOString(), homes }], accountId);
}

/**
 * Takes a deleted home out of every month, and drops a month left empty.
 * Refuses an empty id. True when nothing of the home is left.
 */
export function removeHomeFromMonthlyReports(store: MonthlyStore, propertyId: string): boolean {
  if (propertyId === "") return false;
  let raw: string | null;
  try {
    raw = store.getItem(MONTHLY_REPORTS_KEY);
  } catch {
    return false;
  }
  if (raw === null) return true;
  const kept = parseMonthlyReports(raw)
    .map((report) => (report.homes.some((home) => home.id === propertyId) ? { ...report, homes: report.homes.filter((home) => home.id !== propertyId) } : report))
    .filter((report) => report.homes.length > 0);
  // Written even when no readable home matched: a damaged entry may still have held it.
  return JSON.stringify(kept) === raw || writeMonthlyReports(store, kept);
}
