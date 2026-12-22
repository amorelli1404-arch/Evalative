/**
 * lib/savedReports.ts
 *
 * Every report saved in this browser as one list, for the dashboard and
 * search: those of account homes, of homes kept in this browser, and those
 * made with neither open.
 */

import { listReportVersions, type VersionStore } from "./contractorReport";
import type { PropertyRecord } from "./propertyRecords";
import { listPropertyReports } from "./reportVersions";
import type { WorkspaceViewKey } from "./workspaceNav";

export type SavedReportKind = "contractor" | "property";

export interface SavedReport {
  key: string;
  kind: SavedReportKind;
  /** Null for a report made with no saved home open. */
  propertyId: string | null;
  propertyTitle: string | null;
  title: string;
  version: number;
  /** ISO time it was saved. */
  savedAt: string;
}

const UNTITLED: Record<SavedReportKind, string> = { contractor: "Contractor report", property: "Property report" };
const REPORT_VIEW: Record<SavedReportKind, WorkspaceViewKey> = { contractor: "kitchen", property: "export" };

/** The view that lists this kind of report's versions. */
export const reportView = (kind: SavedReportKind): WorkspaceViewKey => REPORT_VIEW[kind];

/** Stored text: the title may be missing from a damaged entry. */
const titleOf = (title: unknown, kind: SavedReportKind): string => (typeof title === "string" && title.trim()) || UNTITLED[kind];

/** The saved reports, newest first. */
export function listSavedReports(store: VersionStore, records: readonly Pick<PropertyRecord, "id" | "title">[]): SavedReport[] {
  const titles = new Map(records.map((record) => [record.id, record.title]));
  const ids: (string | null)[] = [null, ...Array.from(titles.keys())];
  const entry = (kind: SavedReportKind, propertyId: string | null, saved: { version: number; savedAt: string; report: { title: unknown } }): SavedReport => ({
    key: `${kind}:${propertyId === null ? "none" : `home:${propertyId}`}:${saved.version}`,
    kind,
    propertyId,
    propertyTitle: propertyId === null ? null : titles.get(propertyId) ?? null,
    title: titleOf(saved.report.title, kind),
    version: saved.version,
    savedAt: saved.savedAt,
  });
  return ids
    .flatMap((propertyId) => [
      ...listReportVersions(store, propertyId).map((saved) => entry("contractor", propertyId, saved)),
      // The sample property keeps no property reports.
      ...(propertyId === null ? [] : listPropertyReports(store, propertyId).map((saved) => entry("property", propertyId, saved))),
    ])
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}
