/**
 * lib/workspaceNav.ts
 *
 * The workspace's navigation as a pure key table: the sections, each an
 * ordered list of views. It holds keys and labels only -- no components --
 * so the shell can attach a component to each view key and tests can check
 * that no existing view key (TabKey) is orphaned by the regrouping.
 *
 * Keys whose view was merged into another are aliases: they open the merged
 * view and scroll to their part of it.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";

/** Every property the agency has saved for its clients. */
export const PROPERTIES_VIEW_KEY = "properties";

/** The first screen, Dashboard: the market, the valuations, what is due today and the pipeline. */
export const HOME_VIEW_KEY = "home";

/** Every key the workspace can navigate to. */
export type WorkspaceViewKey = TabKey | typeof PROPERTIES_VIEW_KEY;

export type WorkspaceSectionKey = "dashboard" | "pipeline" | "valuations" | "opportunities" | "market" | "assistant" | "deals" | "reports" | "settings" | "help";

export interface WorkspaceView {
  key: WorkspaceViewKey;
  label: string;
  /** The fold it sits in on the sidebar. Views of one group follow each other. */
  group?: string;
  /** Opened from inside a listing or another view, so no menu lists it. */
  isUnlisted?: boolean;
  /** Listed for an owner of the agency only. The service refuses everybody else what is on it. */
  isOwnersOnly?: boolean;
}

export interface WorkspaceSection {
  key: WorkspaceSectionKey;
  label: string;
  /** Where the sidebar lists it: with the agent's daily work, under Tools, or at its foot. */
  place: SectionPlace;
  /** The view it opens on, where that is not its first one. */
  opensOn?: WorkspaceViewKey;
  views: readonly WorkspaceView[];
}

export type SectionPlace = "main" | "tools" | "foot";

export const WORKSPACE_SECTIONS: readonly WorkspaceSection[] = [
  { key: "dashboard", label: "Dashboard", place: "main", views: [{ key: HOME_VIEW_KEY, label: "Dashboard" }] },
  { key: "valuations", label: "Valuations", place: "main", views: [{ key: "valuations", label: "Valuations" }] },
  { key: "opportunities", label: "Opportunities", place: "main", views: [{ key: "opportunities", label: "Opportunities" }] },
  {
    key: "market",
    label: "Market",
    place: "main",
    views: [
      { key: "market_records", label: "Your market records" },
      { key: "market_map", label: "Market map" },
      { key: "competitors", label: "Competitors" },
      { key: "market_intelligence", label: "Local market" },
      { key: "neighborhood", label: "Area data" },
      { key: "micro_market", label: "Mortgage rate changes" },
    ],
  },
  {
    key: "pipeline",
    label: "Pipeline",
    place: "main",
    // Leads come first in the list, but an agency that takes none must not land on them.
    opensOn: "listings",
    views: [
      { key: "leads", label: "Leads" },
      { key: "listings", label: "Listings" },
      { key: "tasks", label: "Tasks" },
      { key: "clients", label: "Clients" },
      { key: PROPERTIES_VIEW_KEY, label: "All properties" },
      { key: "capital_decision", label: "Seller advice", isUnlisted: true },
      { key: "renovation", label: "Work before listing", isUnlisted: true },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    place: "main",
    views: [
      { key: "presentation", label: "Listing presentation" },
      { key: "market_report", label: "Market report" },
      { key: "investor", label: "Investor report" },
      { key: "export", label: "Property report" },
      { key: "monthly", label: "Client update" },
      { key: "performance", label: "Agency performance", isOwnersOnly: true },
      { key: "profit", label: "Agent profit", isOwnersOnly: true },
    ],
  },
  { key: "assistant", label: "Assistant", place: "tools", views: [{ key: "assistant", label: "Assistant" }] },
  {
    key: "deals",
    label: "Deal Analyzer",
    place: "tools",
    views: [
      { key: "overview", label: "Summary" },
      { key: "valuation", label: "Estimated value" },
      { key: "cma", label: "Comparables" },
      { key: "financial", label: "Investment returns" },
      { key: "rental", label: "Rental income" },
      { key: "simulator", label: "Best and worst cases" },
      { key: "compare", label: "Compare properties" },
      { key: "monitoring", label: "What has changed" },
      { key: "alerts", label: "Alerts and history", isUnlisted: true },
    ],
  },
  { key: "settings", label: "Settings", place: "foot", views: [{ key: "profile", label: "Settings" }] },
  { key: "help", label: "Help", place: "foot", views: [{ key: "help", label: "Help" }] },
];

/** The bar at the foot of a phone. The Assistant, the Deal Analyzer and Settings have their own buttons at the top there, and Help is opened from Settings. */
export const BAR_SECTIONS: readonly WorkspaceSection[] = WORKSPACE_SECTIONS.filter((section) => section.place === "main");

export const sectionsAt = (place: SectionPlace): readonly WorkspaceSection[] => WORKSPACE_SECTIONS.filter((section) => section.place === place);

/** The views of a section that a menu lists. */
export const listedViews = (section: WorkspaceSection, isOwner = false): readonly WorkspaceView[] => section.views.filter((view) => !view.isUnlisted && (isOwner || !view.isOwnersOnly));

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
 * Element ids the aliases scroll to. CombinedViews, MyProperties and the
 * parts of Settings put them on the parts they name.
 */
export const WORKSPACE_ANCHORS = {
  metrics: "view-real-metrics",
  costAdjusted: "view-cost-adjusted",
  whatIf: "view-what-if",
  setbacks: "view-setbacks",
  rentalComparables: "view-rental-comparables",
  rentTrend: "view-rent-trend",
  savedScenarios: "view-scenario-comparison",
  portfolio: "view-portfolio",
  agencyDetails: "view-agency-details",
  team: "view-team",
  leadsSettings: "view-leads-settings",
} as const;

export interface WorkspaceViewAlias {
  view: WorkspaceViewKey;
  /** Null opens the top of the view. */
  anchor: string | null;
}

/** Keys that open one part of a view: old views that were merged into another, and parts that links lead to. */
export const WORKSPACE_VIEW_ALIASES = {
  metrics: { view: "financial", anchor: WORKSPACE_ANCHORS.metrics },
  dynamic_renovation: { view: "renovation", anchor: WORKSPACE_ANCHORS.costAdjusted },
  scenario: { view: "simulator", anchor: WORKSPACE_ANCHORS.whatIf },
  setbacks: { view: "simulator", anchor: WORKSPACE_ANCHORS.setbacks },
  rental_comparables: { view: "rental", anchor: WORKSPACE_ANCHORS.rentalComparables },
  rent_trend: { view: "rental", anchor: WORKSPACE_ANCHORS.rentTrend },
  /** Two homeowner tools that are gone; their old addresses open what the work returns. */
  projects: { view: "renovation", anchor: null },
  kitchen: { view: "renovation", anchor: null },
  /** Buying a home to live in is no longer worked out here. */
  affordability: { view: "overview", anchor: null },
  /** The question tools: the seller's questions are asked inside a listing, the rest is in the analysis. */
  evaluate: { view: "capital_decision", anchor: null },
  advisor: { view: "overview", anchor: null },
  saved_scenarios: { view: "simulator", anchor: WORKSPACE_ANCHORS.savedScenarios },
  portfolio: { view: PROPERTIES_VIEW_KEY, anchor: WORKSPACE_ANCHORS.portfolio },
  /** Three cards of Settings, for whoever works in an agency. */
  agency_details: { view: "profile", anchor: WORKSPACE_ANCHORS.agencyDetails },
  team: { view: "profile", anchor: WORKSPACE_ANCHORS.team },
  leads_settings: { view: "profile", anchor: WORKSPACE_ANCHORS.leadsSettings },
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
  market_records: true,
  market_map: true,
  competitors: true,
  investor: true,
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
  listings: true,
  tasks: true,
  valuations: true,
  opportunities: true,
  assistant: true,
  market_report: true,
  presentation: true,
  help: true,
  agency_details: true,
  team: true,
  leads: true,
  leads_settings: true,
  profit: true,
  performance: true,
};

/** Every view key, for checks that none is orphaned. */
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

/** The view's own entry (label, group), following aliases. Null for an unknown key. */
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

export const openingViewOf = (section: WorkspaceSection): WorkspaceViewKey => section.opensOn ?? section.views[0].key;

/** The view a section opens on. Null for an unknown section. */
export function firstViewOfSection(sectionKey: string): WorkspaceViewKey | null {
  const section = sectionByKey(sectionKey);
  return section ? openingViewOf(section) : null;
}
