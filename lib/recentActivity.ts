/**
 * lib/recentActivity.ts
 *
 * The properties the agent worked on last and the view each was left on, kept in
 * this browser so they can carry on from there. One entry per property, newest
 * first. It holds ids only: a removed property drops out when the
 * list is joined to the properties that still exist.
 */

import type { PropertyRecord } from "./propertyRecords";
import { HOME_VIEW_KEY, PROPERTIES_VIEW_KEY, isWorkspaceViewKey, resolveView, type WorkspaceViewKey } from "./workspaceNav";

export const RECENT_KEY = "evalative.workspace.recent.v1";
export const MAX_RECENT = 8;

export interface RecentVisit {
  propertyId: string;
  view: WorkspaceViewKey;
  /** ISO time of the visit. */
  at: string;
}

export interface ResolvedVisit {
  visit: RecentVisit;
  record: PropertyRecord;
}

/** Views across all properties: opening one is not work on the property that happens to be open. */
const SHARED_VIEWS: readonly WorkspaceViewKey[] = [HOME_VIEW_KEY, PROPERTIES_VIEW_KEY, "clients", "listings", "valuations", "presentation", "market_records", "market_map", "competitors", "compare", "monitoring", "profile", "monthly", "profit", "performance", "help"];

const isOneHomesView = (key: string): boolean => {
  const resolved = resolveView(key);
  return resolved !== null && !SHARED_VIEWS.includes(resolved.view);
};

function isVisit(raw: unknown): raw is RecentVisit {
  if (typeof raw !== "object" || raw === null) return false;
  const { propertyId, view, at } = raw as Record<string, unknown>;
  return (
    typeof propertyId === "string" && propertyId !== "" &&
    typeof view === "string" && isWorkspaceViewKey(view) && isOneHomesView(view) &&
    typeof at === "string" && !Number.isNaN(Date.parse(at))
  );
}

/** The list with this visit first, in place of the property's earlier one. A visit that is not to one property leaves it as it was. */
export function recordVisit(list: readonly RecentVisit[], visit: RecentVisit): RecentVisit[] {
  if (!isVisit(visit)) return [...list];
  return [visit, ...list.filter((entry) => entry.propertyId !== visit.propertyId)].slice(0, MAX_RECENT);
}

/** The stored list. Entries that cannot be read are dropped; nothing is put in their place. */
export function parseRecent(raw: string | null): RecentVisit[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isVisit)
      .map(({ propertyId, view, at }) => ({ propertyId, view, at }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .filter((visit, index, sorted) => sorted.findIndex((entry) => entry.propertyId === visit.propertyId) === index)
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

/** Each visit with its property, in the same order. A visit to one that no longer exists is left out. */
export function resolveRecent(list: readonly RecentVisit[], records: readonly PropertyRecord[]): ResolvedVisit[] {
  return list.flatMap((visit) => {
    const record = records.find((entry) => entry.id === visit.propertyId);
    return record ? [{ visit, record }] : [];
  });
}
