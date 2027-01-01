/**
 * lib/monthlyReport/capture.ts
 *
 * Brings this month's report up to date from what the workspace knows now.
 * It only runs while the workspace is open: nothing prepares a report on a
 * schedule. Writes only when the content changed.
 */

import type { AssumptionLimits } from "../assumptionStorage";
import { readLocalProperties } from "../localPortfolio";
import type { PropertyRecord } from "../propertyRecords";
import { buildHomeSnapshot, type ConnectedFacts } from "./build";
import { readMonthlyReports, upsertMonthlyReport, writeMonthlyReports, type MonthlyStore } from "./store";

export interface CaptureInput {
  accountId: string | null;
  /** Who is signed in: their list of typed-in homes is read. In an agency the report itself is the agency's. */
  personId: string | null;
  /** Real homes only, as the workspace lists them. */
  records: readonly PropertyRecord[];
  /** The account's homes and their portfolio figures have all been read. */
  isAccountComplete: boolean;
  connected: ConnectedFacts | null;
  limits?: AssumptionLimits;
}

/** "waiting": the list of browser-kept homes on screen is not the stored one yet, so nothing was touched. */
export type CaptureResult = "saved" | "unchanged" | "refused" | "waiting";

export function captureMonthlyReport(store: MonthlyStore, input: CaptureInput, now: Date): CaptureResult {
  const { records, personId, isAccountComplete, connected, limits } = input;
  const listed = new Set(records.map(({ id }) => id));
  // Read once: each of thousands of homes would otherwise read the whole list again.
  const own = readLocalProperties(store, personId, { limits });
  if (own.some(({ id }) => !listed.has(id))) return "waiting";
  const ownAssumptions = new Map(own.map(({ id, assumptions }) => [id, assumptions]));
  const usable = isAccountComplete ? records : records.filter((record) => record.status === "own");
  const reports = readMonthlyReports(store);
  const next = upsertMonthlyReport(reports, {
    accountId: input.accountId,
    homes: usable.map((record) => buildHomeSnapshot(record, { store, connected, limits, ownAssumptions })),
    isAccountComplete,
    now,
  });
  if (next === reports) return "unchanged";
  return writeMonthlyReports(store, next) ? "saved" : "refused";
}
