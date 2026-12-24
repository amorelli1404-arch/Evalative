/**
 * lib/workspaceNav.ts
 *
 * The workspace's navigation as a pure key table: the sections, each an
 * ordered list of views. Clients is there for agencies only (sectionsFor). It holds keys and labels only -- no components --
 * so the shell can attach a component to each view key and tests can check
 * that no existing view key (TabKey) is orphaned by the regrouping.
 *
 * Keys whose view was merged into another are aliases: they open the merged
 * view and scroll to their part of it.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";
import type { WorkspaceRole } from "./workspacePrefs";

/** The landing view of My Properties. New in the five-section layout, so it may not be in TabKey yet. */
export const PROPERTIES_VIEW_KEY = "properties";

/** The first screen: every saved property, what was researched last and what needs attention. */
export const HOME_VIEW_KEY = "home";

/** Every key the workspace can navigate to: the existing tab keys plus the My Properties landing view. */
export type WorkspaceViewKey = TabKey | typeof PROPERTIES_VIEW_KEY;

export type WorkspaceSectionKey = "home" | "clients" | "overview" | "properties" | "market" | "scenarios" | "reports";

export interface WorkspaceView {
  key: WorkspaceViewKey;
  label: string;
  /** Available on the Max plan only; the shell shows the upsell otherwise. */
  maxOnly?: boolean;
  /** The fold it sits in on the sidebar. Views of one group follow each other. */
  group?: string;
}

export interface WorkspaceSection {
  key: WorkspaceSectionKey;
  label: string;
  views: readonly WorkspaceView[];
  /** Listed for people who work for clients; anyone can still search for it or follow a link. */
  isAgencyOnly?: boolean;
}

const SCENARIO_TOOLS = "Scenario tools";
const RENOVATION_TOOLS = "Renovation tools";

export const WORKSPACE_SECTIONS: readonly WorkspaceSection[] = [
  { key: "home", label: "Dashboard", views: [
    { key: HOME_VIEW_KEY, label: "Overview" },
    { key: "advisor", label: "Property advisor" },
    { key: "monitoring", label: "What has changed" },
    { key: "profile", label: "Your settings" },
  ] },
  { key: "clients", label: "Clients", isAgencyOnly: true, views: [{ key: "clients", label: "Clients" }] },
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
      { key: "simulator", label: "Best and worst cases", group: SCENARIO_TOOLS },
      { key: "evaluate", label: "Ask about your home", group: SCENARIO_TOOLS },
      { key: "renovation", label: "Renovation return", group: RENOVATION_TOOLS },
      { key: "projects", label: "Renovation projects", group: RENOVATION_TOOLS },
      { key: "kitchen", label: "Kitchen cost estimate", group: RENOVATION_TOOLS },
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

/** The sections to list for this role. One that is open is always listed, whoever opened it. */
export function sectionsFor(role: WorkspaceRole, openSection: WorkspaceSectionKey): WorkspaceSection[] {
  return WORKSPACE_SECTIONS.filter((section) => !section.isAgencyOnly || role === "agency" || section.key === openSection);
}

/**
 * The same for the bar of a phone, which has room for six. With Clients in it the analysis
 * makes way: an agency opens it from a client's home.
 */
export function barSectionsFor(role: WorkspaceRole, openSection: WorkspaceSectionKey): WorkspaceSection[] {
  const sections = sectionsFor(role, openSection);
  return sections.some((section) => section.key === "clients") ? sections.filter((section) => section.key !== "overview") : sections;
}

export interface WorkspaceViewGroup {
  /** Null for the views that stand on their own. */
  label: string | null;
  views: readonly WorkspaceView[];
}

/** A section's views in their order, those of one group together. */
export function groupViews(views: readonly WorkspaceView[]): WorkspaceViewGroup[] {
  return views.reduce<WorkspaceViewGroup[]>((groups, view) => {
    const label = view.group ?? null;
    const last = groups[groups.length - 1];
    if (last && last.label === label) return [...groups.slice(0, -1), { label, views: [...last.views, view] }];
    return [...groups, { label, views: [view] }];
  }, []);
}

/**
 * Element ids the aliases scroll to. CombinedViews and MyProperties put them
 * on the parts they name.
 */
export const WORKSPACE_ANCHORS = {
  metrics: "view-real-metrics",
  costAdjusted: "view-cost-adjusted",
  whatIf: "view-what-if",
  setbacks: "view-setbacks",
  rentalComparables: "view-rental-comparables",
  rentTrend: "view-rent-trend",
  affordability: "view-affordability",
  savedScenarios: "view-scenario-comparison",
  portfolio: "view-portfolio",
} as const;

export interface WorkspaceViewAlias {
  view: WorkspaceViewKey;
  anchor: string;
}

/** Keys that open one part of a view: old views that were merged into another, and parts that links lead to. */
export const WORKSPACE_VIEW_ALIASES = {
  metrics: { view: "financial", anchor: WORKSPACE_ANCHORS.metrics },
  dynamic_renovation: { view: "renovation", anchor: WORKSPACE_ANCHORS.costAdjusted },
  scenario: { view: "simulator", anchor: WORKSPACE_ANCHORS.whatIf },
  setbacks: { view: "simulator", anchor: WORKSPACE_ANCHORS.setbacks },
  rental_comparables: { view: "rental", anchor: WORKSPACE_ANCHORS.rentalComparables },
  rent_trend: { view: "rental", anchor: WORKSPACE_ANCHORS.rentTrend },
  affordability: { view: "financial", anchor: WORKSPACE_ANCHORS.affordability },
  saved_scenarios: { view: "simulator", anchor: WORKSPACE_ANCHORS.savedScenarios },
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
  setbacks: true,
  rental_comparables: true,
  rent_trend: true,
  affordability: true,
  saved_scenarios: true,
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
  clients: true,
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
