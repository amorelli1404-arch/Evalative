/**
 * lib/savedReports.ts
 *
 * Every report saved in this browser as one list, for the dashboard and
 * search: those of account properties and of properties kept in this browser.
 */

import type { PropertyRecord } from "./propertyRecords";
import type { LayoutStore } from "./reportLayout";
import { listPropertyReports } from "./reportVersions";
import type { WorkspaceViewKey } from "./workspaceNav";

export type SavedReportKind = "property";

export interface SavedReport {
  key: string;
  kind: SavedReportKind;
  propertyId: string;
  propertyTitle: string | null;
  title: string;
  version: number;
  /** ISO time it was saved. */
  savedAt: string;
}

const UNTITLED = "Property report";
const REPORT_VIEW: Record<SavedReportKind, WorkspaceViewKey> = { property: "export" };

/** The view that lists this kind of report's versions. */
export const reportView = (kind: SavedReportKind): WorkspaceViewKey => REPORT_VIEW[kind];

/** The saved reports, newest first. */
export function listSavedReports(store: Pick<LayoutStore, "getItem">, records: readonly Pick<PropertyRecord, "id" | "title">[]): SavedReport[] {
  const titles = new Map(records.map((record) => [record.id, record.title]));
  return Array.from(titles.keys())
    .flatMap((propertyId) => listPropertyReports(store, propertyId).map((saved): SavedReport => ({
      key: `property:home:${propertyId}:${saved.version}`,
      kind: "property",
      propertyId,
      propertyTitle: titles.get(propertyId) ?? null,
      title: saved.report.title.trim() || UNTITLED,
      version: saved.version,
      savedAt: saved.savedAt,
    })))
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}
