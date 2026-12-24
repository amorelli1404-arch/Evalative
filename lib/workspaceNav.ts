/**
 * lib/workspaceNav.ts
 *
 * The workspace's navigation as a pure key table: six sections, each an
 * ordered list of views. It holds keys and labels only -- no components --
 * so the shell can attach a component to each view key and tests can check
 * that no existing view key (TabKey) is orphaned by the regrouping.
 *
 * Keys whose view was merged into another are aliases: they open the merged
 * view and scroll to their part of it.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";

/** The landing view of My Properties. New in the five-section layout, so it may not be in TabKey yet. */
export const PROPERTIES_VIEW_KEY = "properties";

/** The first screen: every saved property, what was researched last and what needs attention. */
export const HOME_VIEW_KEY = "home";

/** Every key the workspace can navigate to: the existing tab keys plus the My Properties landing view. */
export type WorkspaceViewKey = TabKey | typeof PROPERTIES_VIEW_KEY;

export type WorkspaceSectionKey = "home" | "overview" | "properties" | "market" | "scenarios" | "reports";

export interface WorkspaceView {
  key: WorkspaceViewKey;
  label: string;
  /** Available on the Max plan only; the shell shows the upsell otherwise. */
  maxOnly?: boolean;
}

export interface WorkspaceSection {
  key: WorkspaceSectionKey;
  label: string;
  views: readonly WorkspaceView[];
}

export const WORKSPACE_SECTIONS: readonly WorkspaceSection[] = [
  { key: "home", label: "Dashboard", views: [
    { key: HOME_VIEW_KEY, label: "Overview" },
    { key: "advisor", label: "Property advisor" },
    { key: "monitoring", label: "What has changed" },
    { key: "profile", label: "Your settings" },
  ] },
  { key: "overview", label: "Property analysis", views: [{ key: "overview", label: "Property analysis" }] },
  {
    key: "properties",
    label: "My Properties",
    views: [
      { key: PROPERTIES_VIEW_KEY, label: "All properties" },
      { key: "valuation", label: "Home value" },
      { key: "cma", label: "Similar homes" },
      { key: "financial", label: "Investment" },
      { key: "rental", label: "Renting it out" },
      { key: "compare", label: "Compare homes" },
    ],
  },
  {
    key: "market",
    label: "Market Insights",
    views: [
      { key: "market_intelligence", label: "Local market" },
      { key: "neighborhood", label: "Neighborhood" },
      { key: "micro_market", label: "Mortgage rate changes", maxOnly: true },
    ],
  },
  {
    key: "scenarios",
    label: "Scenarios",
    views: [
      { key: "simulator", label: "Best and worst cases" },
      { key: "renovation", label: "Renovation return" },
      { key: "projects", label: "Renovation projects" },
      { key: "kitchen", label: "Kitchen cost estimate" },
      { key: "evaluate", label: "Ask about your home" },
      { key: "capital_decision", label: "Compare your options", maxOnly: true },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    views: [
      { key: "export", label: "Property report" },
      { key: "monthly", label: "Monthly report" },
      { key: "alerts", label: "History & alerts" },
    ],
  },
];

/**
 * Element ids the aliases scroll to. CombinedViews and MyProperties put them
 * on the parts they name.
 */
export const WORKSPACE_ANCHORS = {
  metrics: "view-real-metrics",
  costAdjusted: "view-cost-adjusted",
  whatIf: "view-what-if",
  portfolio: "view-portfolio",
} as const;

export interface WorkspaceViewAlias {
  view: WorkspaceViewKey;
  anchor: string;
}

/** Old view keys whose content now lives inside another view. */
export const WORKSPACE_VIEW_ALIASES = {
  metrics: { view: "financial", anchor: WORKSPACE_ANCHORS.metrics },
  dynamic_renovation: { view: "renovation", anchor: WORKSPACE_ANCHORS.costAdjusted },
  scenario: { view: "simulator", anchor: WORKSPACE_ANCHORS.whatIf },
  portfolio: { view: PROPERTIES_VIEW_KEY, anchor: WORKSPACE_ANCHORS.portfolio },
} as const satisfies Partial<Record<TabKey, WorkspaceViewAlias>>;

export type WorkspaceAliasKey = keyof typeof WORKSPACE_VIEW_ALIASES;

/**
 * Compile-time coverage: this object must list every TabKey exactly, so a
 * key added to (or removed from) the union fails the type check here until
 * the table above is updated with it.
 */
const TAB_KEY_COVERAGE: Record<Exclude<TabKey, typeof PROPERTIES_VIEW_KEY>, true> = {
  home: true,
  overview: true,
  evaluate: true,
  valuation: true,
  simulator: true,
  metrics: true,
  market_intelligence: true,
  portfolio: true,
  alerts: true,
  financial: true,
  cma: true,
  scenario: true,
  neighborhood: true,
  export: true,
  renovation: true,
  rental: true,
  compare: true,
  dynamic_renovation: true,
  capital_decision: true,
  micro_market: true,
  kitchen: true,
  advisor: true,
  monitoring: true,
  profile: true,
  projects: true,
  monthly: true,
};

/** Every view key that existed before the five-section layout, for checks that none is orphaned. */
export const EXISTING_TAB_KEYS = Object.keys(TAB_KEY_COVERAGE) as TabKey[];

interface ViewEntry {
  view: WorkspaceView;
  section: WorkspaceSection;
}

function buildViewIndex(): Record<string, ViewEntry> {
  const index: Record<string, ViewEntry> = {};
  WORKSPACE_SECTIONS.forEach((section) => {
    section.views.forEach((view) => {
      index[view.key] = { view, section };
    });
  });
  return index;
}

const VIEW_INDEX = buildViewIndex();

const ALIAS_INDEX: Record<string, WorkspaceViewAlias | undefined> = WORKSPACE_VIEW_ALIASES;

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

/** Whether a string (a saved value, a `?view=` parameter) is a key the workspace can open. */
export function isWorkspaceViewKey(value: string): value is WorkspaceViewKey {
  return hasOwn(VIEW_INDEX, value) || hasOwn(ALIAS_INDEX, value);
}

export interface ResolvedView {
  /** The view that is actually rendered. */
  view: WorkspaceViewKey;
  /** Element id to scroll to once it is shown; null when the key is a view in its own right. */
  anchor: string | null;
}

/** Follows an alias to the view that renders it. Null for a key the workspace does not know. */
export function resolveView(key: string): ResolvedView | null {
  if (hasOwn(VIEW_INDEX, key)) return { view: VIEW_INDEX[key].view.key, anchor: null };
  const alias = hasOwn(ALIAS_INDEX, key) ? ALIAS_INDEX[key] : undefined;
  return alias ? { view: alias.view, anchor: alias.anchor } : null;
}

/** The section a view (or an alias of one) belongs to. Null for an unknown key. */
export function sectionOfView(key: string): WorkspaceSection | null {
  const resolved = resolveView(key);
  return resolved ? VIEW_INDEX[resolved.view].section : null;
}

/** The view's own entry (label, maxOnly), following aliases. Null for an unknown key. */
export function viewOf(key: string): WorkspaceView | null {
  const resolved = resolveView(key);
  return resolved ? VIEW_INDEX[resolved.view].view : null;
}

/** Which way a view lies from the one before it: beside it within a section, by their order there, or in another section. */
export function viewDirection(from: string, to: string): "left" | "right" | "other" {
  const section = sectionOfView(to);
  if (from === to || section === null || section !== sectionOfView(from)) return "other";
  const at = (key: string) => section.views.findIndex((view) => view.key === resolveView(key)?.view);
  return at(to) === at(from) ? "other" : at(to) > at(from) ? "right" : "left";
}

/** The section with this key. Null for an unknown key. */
export function sectionByKey(sectionKey: string): WorkspaceSection | null {
  const found = WORKSPACE_SECTIONS.filter((section) => section.key === sectionKey);
  return found.length > 0 ? found[0] : null;
}

/** The view a section opens on. Null for an unknown section. */
export function firstViewOfSection(sectionKey: string): WorkspaceViewKey | null {
  const section = sectionByKey(sectionKey);
  return section ? section.views[0].key : null;
}
