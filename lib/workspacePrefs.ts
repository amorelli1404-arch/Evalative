/**
 * lib/workspacePrefs.ts
 *
 * How one person has arranged their workspace: whether they work as a
 * homeowner or an agency, which blocks the dashboard shows and in what
 * order, pinned tools, the sidebar's width, and the property list's filters
 * and saved views. Kept in this browser. It holds layout choices only,
 * never a property figure.
 *
 * Stored data is external data: every field is checked on the way in and an
 * unusable one falls back to its default, so an old or damaged record never
 * costs the rest.
 */

import { DEFAULT_PROPERTY_QUERY, parsePropertyQuery, type PropertyQuery } from "./propertyQuery";
import { isWorkspaceViewKey } from "./workspaceNav";

export const WORKSPACE_PREFS_KEY = "evalative.workspace.prefs.v1";

export type WorkspaceRole = "owner" | "agency";
export const ROLE_LABEL: Record<WorkspaceRole, string> = { owner: "Homeowner", agency: "Agency" };

export const HOME_WIDGETS = {
  portfolio: { label: "Portfolio value", description: "Combined value, equity and a month's rent", width: "full" },
  properties: { label: "Properties", description: "Each property with its value and quick actions", width: "full" },
  clients: { label: "Clients", description: "Properties grouped by client", width: "full" },
  attention: { label: "Needs attention", description: "Triggered alerts, failed updates and homes that lose money each month", width: "half" },
  followUps: { label: "Follow-ups", description: "Your own reminders with due dates", width: "half" },
  updates: { label: "Your Property Intelligence", description: "Value, rent and market changes, and the scenarios, plans and reports you saved", width: "half" },
  opportunities: { label: "Opportunities", description: "Your properties ranked by rental yield", width: "half" },
  renovation: { label: "Renovation opportunities", description: "Projects by how much of the cost they return", width: "half" },
  decisions: { label: "Financial decisions", description: "Your saved scenarios and the questions worth answering next", width: "half" },
  research: { label: "Recent evaluations", description: "Questions you have run on the open property", width: "half" },
  market: { label: "Local market", description: "Prices and listings around the open property", width: "half" },
  reports: { label: "Reports", description: "Saved contractor reports and new exports", width: "half" },
} as const;

export type HomeWidgetKey = keyof typeof HOME_WIDGETS;
export const HOME_WIDGET_KEYS = Object.keys(HOME_WIDGETS) as HomeWidgetKey[];

export interface HomeLayout {
  /** Every widget exactly once, in display order. */
  order: HomeWidgetKey[];
  hidden: HomeWidgetKey[];
}

export const DEFAULT_LAYOUT: Record<WorkspaceRole, HomeLayout> = {
  owner: {
    order: ["portfolio", "properties", "attention", "updates", "renovation", "opportunities", "decisions", "market", "reports", "research", "followUps", "clients"],
    hidden: ["followUps", "clients"],
  },
  agency: {
    order: ["clients", "properties", "attention", "followUps", "updates", "research", "market", "reports", "portfolio", "opportunities", "renovation", "decisions"],
    hidden: ["portfolio", "opportunities", "renovation", "decisions"],
  },
};

export const MAX_PINNED = 6;
export const MAX_SAVED_VIEWS = 8;
export const MAX_VIEW_NAME_LENGTH = 40;

export interface SavedPropertyView {
  id: string;
  name: string;
  query: PropertyQuery;
}

export interface WorkspacePrefs {
  role: WorkspaceRole;
  layouts: Record<WorkspaceRole, HomeLayout>;
  pinned: string[];
  isSidebarCollapsed: boolean;
  propertyQuery: PropertyQuery;
  savedViews: SavedPropertyView[];
}

export const DEFAULT_PREFS: WorkspacePrefs = {
  role: "owner",
  layouts: DEFAULT_LAYOUT,
  pinned: [],
  isSidebarCollapsed: false,
  propertyQuery: DEFAULT_PROPERTY_QUERY,
  savedViews: [],
};

const isWidget = (value: unknown): value is HomeWidgetKey => typeof value === "string" && Object.prototype.hasOwnProperty.call(HOME_WIDGETS, value);
const unique = <T>(list: readonly T[]): T[] => list.filter((item, index) => list.indexOf(item) === index);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A stored layout made whole: unknown widgets dropped, widgets added since it was saved put at the end with their default visibility. */
export function normaliseLayout(raw: unknown, role: WorkspaceRole): HomeLayout {
  const fallback = DEFAULT_LAYOUT[role];
  if (!isRecord(raw) || !Array.isArray(raw.order)) return fallback;
  const known = unique(raw.order.filter(isWidget));
  if (known.length === 0) return fallback;
  const added = fallback.order.filter((key) => !known.includes(key));
  const hidden = Array.isArray(raw.hidden) ? unique(raw.hidden.filter(isWidget)) : fallback.hidden;
  return { order: [...known, ...added], hidden: unique([...hidden, ...added.filter((key) => fallback.hidden.includes(key))]) };
}

export function visibleWidgets(layout: HomeLayout): HomeWidgetKey[] {
  return layout.order.filter((key) => !layout.hidden.includes(key));
}

export interface PlacedWidget {
  key: HomeWidgetKey;
  /** Spans both columns on a wide screen. */
  isWide: boolean;
}

/** Halves sit side by side; one left without a partner takes the full row, so the page never shows a hole. */
export function placeWidgets(keys: readonly HomeWidgetKey[]): PlacedWidget[] {
  let isPairOpen = false;
  return keys.map((key, index) => {
    if (HOME_WIDGETS[key].width === "full") {
      isPairOpen = false;
      return { key, isWide: true };
    }
    if (isPairOpen) {
      isPairOpen = false;
      return { key, isWide: false };
    }
    const next = keys[index + 1];
    isPairOpen = next !== undefined && HOME_WIDGETS[next].width === "half";
    return { key, isWide: !isPairOpen };
  });
}

/** Moves a widget one place up (-1) or down (1). At either end the layout is unchanged. */
export function moveWidget(layout: HomeLayout, key: HomeWidgetKey, step: -1 | 1): HomeLayout {
  const from = layout.order.indexOf(key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= layout.order.length) return layout;
  const order = [...layout.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...layout, order };
}

export function toggleWidget(layout: HomeLayout, key: HomeWidgetKey): HomeLayout {
  return { ...layout, hidden: layout.hidden.includes(key) ? layout.hidden.filter((other) => other !== key) : [...layout.hidden, key] };
}

/** Puts a hidden widget back in its place; one already shown is left as it is. */
export function showWidget(layout: HomeLayout, key: HomeWidgetKey): HomeLayout {
  return layout.hidden.includes(key) ? toggleWidget(layout, key) : layout;
}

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
  const layouts = isRecord(stored.layouts) ? stored.layouts : {};
  const pinned = Array.isArray(stored.pinned) ? stored.pinned.filter((key): key is string => typeof key === "string" && isWorkspaceViewKey(key)) : [];
  return {
    role: stored.role === "agency" ? "agency" : "owner",
    layouts: { owner: normaliseLayout(layouts.owner, "owner"), agency: normaliseLayout(layouts.agency, "agency") },
    pinned: unique(pinned).slice(0, MAX_PINNED),
    isSidebarCollapsed: stored.isSidebarCollapsed === true,
    propertyQuery: parsePropertyQuery(stored.propertyQuery),
    savedViews: parseSavedViews(stored.savedViews),
  };
}
