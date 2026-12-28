/**
 * lib/workspacePrefs.ts
 *
 * How one person has arranged their workspace: pinned tools, the sidebar's
 * width, and the property list's filters and saved views. Kept in this
 * browser. It holds layout choices only, never a property figure.
 *
 * Stored data is external data: every field is checked on the way in and an
 * unusable one falls back to its default, so an old or damaged record never
 * costs the rest. Records from before also hold a role and a home page
 * layout: they are not read, and overStored leaves them where they are.
 */

import { DEFAULT_PROPERTY_QUERY, parsePropertyQuery, type PropertyQuery } from "./propertyQuery";
import { isWorkspaceViewKey } from "./workspaceNav";

export const WORKSPACE_PREFS_KEY = "evalative.workspace.prefs.v1";

export const MAX_PINNED = 6;
export const MAX_SAVED_VIEWS = 8;
export const MAX_VIEW_NAME_LENGTH = 40;

export interface SavedPropertyView {
  id: string;
  name: string;
  query: PropertyQuery;
}

export interface WorkspacePrefs {
  pinned: string[];
  isSidebarCollapsed: boolean;
  propertyQuery: PropertyQuery;
  savedViews: SavedPropertyView[];
}

export const DEFAULT_PREFS: WorkspacePrefs = {
  pinned: [],
  isSidebarCollapsed: false,
  propertyQuery: DEFAULT_PROPERTY_QUERY,
  savedViews: [],
};

const unique = <T>(list: readonly T[]): T[] => list.filter((item, index) => list.indexOf(item) === index);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Pins or unpins a view. A full list, or a key the workspace does not know, is left as it is. */
export function togglePinned(pinned: readonly string[], view: string): string[] {
  if (pinned.includes(view)) return pinned.filter((other) => other !== view);
  if (!isWorkspaceViewKey(view) || pinned.length >= MAX_PINNED) return [...pinned];
  return [...pinned, view];
}

export type SaveViewError = "name_missing" | "name_taken" | "list_full";
export const SAVE_VIEW_ERROR_COPY: Record<SaveViewError, string> = {
  name_missing: "Give the view a name.",
  name_taken: "You already have a view with that name.",
  list_full: `You can keep up to ${MAX_SAVED_VIEWS} views. Remove one to add another.`,
};

const tidyName = (name: string): string => name.replace(/\s+/g, " ").trim().slice(0, MAX_VIEW_NAME_LENGTH);

export function saveViewError(views: readonly SavedPropertyView[], name: string): SaveViewError | null {
  const clean = tidyName(name);
  if (clean === "") return "name_missing";
  if (views.some((view) => view.name.toLowerCase() === clean.toLowerCase())) return "name_taken";
  return views.length >= MAX_SAVED_VIEWS ? "list_full" : null;
}

/** The list with a view added. Call saveViewError first; an invalid add returns the list unchanged. */
export function addSavedView(views: readonly SavedPropertyView[], name: string, query: PropertyQuery, id: string): SavedPropertyView[] {
  if (saveViewError(views, name) !== null) return [...views];
  return [...views, { id, name: tidyName(name), query }];
}

function parseSavedViews(raw: unknown): SavedPropertyView[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => isRecord(entry) && typeof entry.id === "string" && typeof entry.name === "string" && tidyName(entry.name) !== "")
    .map((entry) => ({ id: entry.id as string, name: tidyName(entry.name as string), query: parsePropertyQuery(entry.query) }))
    .slice(0, MAX_SAVED_VIEWS);
}

export function parsePrefs(raw: string | null): WorkspacePrefs {
  if (!raw) return DEFAULT_PREFS;
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (!isRecord(stored)) return DEFAULT_PREFS;
  const pinned = Array.isArray(stored.pinned) ? stored.pinned.filter((key): key is string => typeof key === "string" && isWorkspaceViewKey(key)) : [];
  return {
    pinned: unique(pinned).slice(0, MAX_PINNED),
    isSidebarCollapsed: stored.isSidebarCollapsed === true,
    propertyQuery: parsePropertyQuery(stored.propertyQuery),
    savedViews: parseSavedViews(stored.savedViews),
  };
}

/** What to store for `next`: laid over the record already there, so fields nothing reads any more are kept rather than erased. */
export function overStored(raw: string | null, next: object): string {
  let stored: unknown = null;
  try {
    stored = JSON.parse(raw ?? "null");
  } catch {
    // Damaged: there is nothing in it to keep.
  }
  return JSON.stringify(isRecord(stored) ? { ...stored, ...next } : next);
}
