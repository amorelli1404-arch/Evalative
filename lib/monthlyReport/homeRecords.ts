/**
 * lib/monthlyReport/homeRecords.ts
 *
 * An agency's monthly reports on the server: one record per home, holding
 * that home's months. A home's figures then go to a colleague with the home,
 * and nobody can remove from a month what they cannot see. The screens keep
 * reading and writing one report per month.
 *
 * Before this there was one record per month for the whole agency. Those are
 * still read; a home's own record wins where both hold the same month.
 */

import { canonical, type RecordData } from "../agency/merge";
import { MAX_MONTHS_KEPT, inOrder } from "./store";
import { homeSchema } from "./types";

export const MONTHLY_HOMES_NAME = "evalative.monthlyHomes.v1";

/** Stored text is only trusted to be objects: what this version cannot read is kept, and never deleted. */
interface Report extends RecordData {
  accountId: string | null;
  month: string;
  updatedAt: string;
  homes: RecordData[];
}
interface HomeMonth {
  id: string;
  month: string;
  updatedAt: string;
  home: RecordData;
}
interface HomeRecord extends RecordData {
  id: string;
  accountId: string | null;
  months: HomeMonth[];
}

/** What to save: the home's record as it is to be, and null to remove it. */
export interface HomeChange {
  homeId: string;
  data: RecordData | null;
}
export interface MonthlyChanges {
  homes: HomeChange[];
  /** The older records of whole months that lose a home, by their place in what was given. */
  months: { index: number; data: RecordData | null }[];
}

const isObject = (value: unknown): value is RecordData => typeof value === "object" && value !== null && !Array.isArray(value);
const objectsOf = (value: unknown): RecordData[] => (Array.isArray(value) ? value.filter(isObject) : []);
const isReport = (data: RecordData): data is Report => typeof data.month === "string" && Array.isArray(data.homes);
const idOf = (home: RecordData): string => String(home.id ?? "");
const monthsOf = (record: RecordData | undefined): HomeMonth[] =>
  objectsOf(record?.months).filter((entry): entry is RecordData & HomeMonth => typeof entry.month === "string" && isObject(entry.home));
const latest = (a: string, b: string): string => (a > b ? a : b);

/** One report per month, as the screens know them, from the agency's records of both kinds. */
export function reportsFrom(wholeMonths: readonly RecordData[], homeRecords: readonly RecordData[]): RecordData[] {
  const byMonth = new Map<string, Report>();
  const add = (accountId: string | null, month: string, updatedAt: string, homes: readonly RecordData[]) => {
    const known = byMonth.get(month) ?? { accountId, month, updatedAt, homes: [] };
    const ids = new Set(homes.map(idOf));
    byMonth.set(month, { ...known, updatedAt: latest(known.updatedAt, updatedAt), homes: [...known.homes.filter((home) => !ids.has(idOf(home))), ...homes] });
  };
  wholeMonths.filter(isReport).forEach((report) => add(report.accountId ?? null, report.month, String(report.updatedAt ?? ""), objectsOf(report.homes)));
  homeRecords.forEach((record) => monthsOf(record).forEach(({ month, updatedAt, home }) => add((record.accountId as string | null) ?? null, month, String(updatedAt ?? ""), [home])));
  return Array.from(byMonth.values()).map((report) => ({ ...report, homes: inOrder(report.homes) }));
}

const parseReports = (text: string | null): Report[] => {
  try {
    return objectsOf(JSON.parse(text ?? "[]")).filter(isReport);
  } catch {
    return [];
  }
};

/** Every home of every month, by home and then month. */
function byHome(reports: readonly Report[]): Map<string, Map<string, HomeMonth>> {
  return reports.reduce((homes, { month, updatedAt, homes: listed }) => {
    objectsOf(listed).forEach((home) => {
      const months = homes.get(idOf(home)) ?? new Map<string, HomeMonth>();
      homes.set(idOf(home), months.set(month, { id: month, month, updatedAt, home }));
    });
    return homes;
  }, new Map<string, Map<string, HomeMonth>>());
}

/** A home as the screens read it, or null when they cannot. */
const readable = (home: RecordData): string | null => {
  const parsed = homeSchema.safeParse(home);
  return parsed.success ? canonical(parsed.data) : null;
};

/** The months of one home that differ from what the screen was shown. Reading alone, which fills in what is missing, is no change. */
function changedMonths(shown: ReadonlyMap<string, HomeMonth>, next: ReadonlyMap<string, HomeMonth>): { saved: HomeMonth[]; removed: Set<string> } {
  const isSame = (before: HomeMonth | undefined, after: HomeMonth): boolean => before !== undefined && [canonical(before.home), readable(before.home)].includes(canonical(after.home));
  return {
    saved: Array.from(next.values()).filter((entry) => !isSame(shown.get(entry.month), entry)),
    // A month the screen could not read was not removed by anybody.
    removed: new Set(Array.from(shown.values()).filter(({ month, home }) => !next.has(month) && readable(home) !== null).map(({ month }) => month)),
  };
}

function applied(homeId: string, accountId: string | null, stored: RecordData | undefined, saved: readonly HomeMonth[], removed: ReadonlySet<string>): RecordData | null {
  const replaced = new Set(saved.map(({ month }) => month));
  const kept = monthsOf(stored).filter(({ month }) => !replaced.has(month) && !removed.has(month));
  const months = [...kept, ...saved].sort((a, b) => b.month.localeCompare(a.month)).slice(0, MAX_MONTHS_KEPT);
  const record: HomeRecord = { ...stored, id: homeId, accountId, months };
  return months.length === 0 ? null : record;
}

/**
 * What a screen's new reports change. `shown` and `next` are the reports as
 * text; the other two are the records they came from. A home that was not
 * shown is never touched.
 */
export function changesTo(shown: string | null, next: string, wholeMonths: readonly RecordData[], homeRecords: readonly RecordData[]): MonthlyChanges {
  const [before, after] = [parseReports(shown), parseReports(next)];
  const [shownHomes, nextHomes] = [byHome(before), byHome(after)];
  const accountId = (after[0] ?? before[0])?.accountId ?? null;
  const none: ReadonlyMap<string, HomeMonth> = new Map();
  const changed = Array.from(new Set([...Array.from(shownHomes.keys()), ...Array.from(nextHomes.keys())])).flatMap((homeId) => {
    const change = changedMonths(shownHomes.get(homeId) ?? none, nextHomes.get(homeId) ?? none);
    return change.saved.length === 0 && change.removed.size === 0 ? [] : [{ homeId, ...change }];
  });
  const removedFrom = (month: string) => new Set(changed.filter(({ removed }) => removed.has(month)).map(({ homeId }) => homeId));
  return {
    homes: changed.flatMap(({ homeId, saved, removed }) => {
      const stored = homeRecords.find((record) => record.id === homeId);
      return stored === undefined && saved.length === 0 ? [] : [{ homeId, data: applied(homeId, accountId, stored, saved, removed) }];
    }),
    months: wholeMonths.flatMap((report, index) => {
      if (!isReport(report)) return [];
      const gone = removedFrom(report.month);
      const homes = objectsOf(report.homes).filter((home) => !gone.has(idOf(home)));
      return homes.length === report.homes.length ? [] : [{ index, data: homes.length === 0 ? null : { ...report, homes } }];
    }),
  };
}
