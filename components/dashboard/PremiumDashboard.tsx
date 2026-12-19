"use client";

/**
 * components/dashboard/PremiumDashboard.tsx
 *
 * The property workspace shell. Nine sections -- Overview, Valuation,
 * Market Research, Investment Analysis, Rental Analysis, Renovation,
 * Scenarios, Comparisons, Reports -- each with a small set of views. Every view key (TabKey) from the previous tabbed
 * dashboard still works with onNavigate, so no panel had to change how it
 * links elsewhere. Keys whose view was merged into another (see
 * CombinedViews) are VIEW_ALIASES: they open the merged view and scroll to
 * their part of it. Max-only engines stay gated as before.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { SWRConfig } from "swr";
import { SWR_DEFAULTS } from "../../lib/api/hooks";
import { ANALYSIS_PATH, nextPathStep, pathPosition } from "../../lib/analysisPath";
import { AssumptionsProvider, useConnectedProperty } from "./AssumptionsContext";
import DashboardOverview from "./DashboardOverview";
import SectionErrorBoundary from "./SectionErrorBoundary";
import { LoadingState } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow } from "./ui";
import { VIEW_ANCHORS } from "./viewAnchors";

/** Shown in a section's place while its code is being downloaded. */
function SectionLoading() {
  return <LoadingState label="Loading section" />;
}

// Only the Overview is needed at first paint, so it is the one view in the
// first-load bundle. Every other view is downloaded when it is first opened.
const AlertsManager = dynamic<PanelProps>(() => import("./AlertsManager"), { loading: SectionLoading });
const CapitalDecisionEngine = dynamic<PanelProps>(() => import("./CapitalDecisionEngine"), { loading: SectionLoading });
const ComparativeMarketAnalysis = dynamic<PanelProps>(() => import("./ComparativeMarketAnalysis"), { loading: SectionLoading });
const InvestmentAnalysisView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.InvestmentAnalysisView), { loading: SectionLoading });
const KitchenRenovation = dynamic<PanelProps>(() => import("./kitchen/KitchenRenovation"), { loading: SectionLoading });
const MarketIntelligence = dynamic<PanelProps>(() => import("./MarketIntelligence"), { loading: SectionLoading });
const MicroMarketSensitivity = dynamic<PanelProps>(() => import("./MicroMarketSensitivity"), { loading: SectionLoading });
const NeighborhoodAnalytics = dynamic<PanelProps>(() => import("./NeighborhoodAnalytics"), { loading: SectionLoading });
const PortfolioManager = dynamic<PanelProps>(() => import("./PortfolioManager"), { loading: SectionLoading });
const PropertyComparison = dynamic<PanelProps>(() => import("./PropertyComparison"), { loading: SectionLoading });
const PropertyValuation = dynamic<PanelProps>(() => import("./PropertyValuation"), { loading: SectionLoading });
const RenovationView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.RenovationView), { loading: SectionLoading });
const RentalAnalysis = dynamic<PanelProps>(() => import("./RentalAnalysis"), { loading: SectionLoading });
const ReportExport = dynamic<PanelProps>(() => import("./ReportExport"), { loading: SectionLoading });
const ReturnScenariosView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.ReturnScenariosView), { loading: SectionLoading });
const RunEvaluation = dynamic<PanelProps>(() => import("./RunEvaluation"), { loading: SectionLoading });

export type DashboardTier = "pro" | "max";

export type TabKey =
  | "overview"
  | "evaluate"
  | "valuation"
  | "simulator"
  | "metrics"
  | "market_intelligence"
  | "portfolio"
  | "alerts"
  | "financial"
  | "cma"
  | "scenario"
  | "neighborhood"
  | "export"
  | "renovation"
  | "rental"
  | "compare"
  | "dynamic_renovation"
  | "capital_decision"
  | "micro_market"
  | "kitchen";

export interface PanelProps {
  tier: DashboardTier;
  onNavigate: (tab: TabKey) => void;
  onExport: () => void;
  /** Sections opened so far for the current property (keys of SECTIONS), for the analysis path. */
  visitedSections?: readonly string[];
}

interface View {
  key: TabKey;
  label: string;
  Component: ComponentType<PanelProps>;
  maxOnly?: boolean;
  /** Shown above the view: it runs on illustrative figures, not this property's data. */
  sampleNote?: string;
}

interface Section {
  key: string;
  label: string;
  views: View[];
}

const SECTIONS: Section[] = [
  { key: "overview", label: "Overview", views: [{ key: "overview", label: "Overview", Component: DashboardOverview }] },
  {
    key: "valuation",
    label: "Valuation",
    views: [
      { key: "valuation", label: "Evidence", Component: PropertyValuation },
      { key: "cma", label: "Comparables estimator", Component: ComparativeMarketAnalysis },
    ],
  },
  {
    key: "market",
    label: "Market Research",
    views: [
      { key: "market_intelligence", label: "Local market", Component: MarketIntelligence },
      {
        key: "neighborhood",
        label: "Neighbourhood",
        Component: NeighborhoodAnalytics,
      },
      {
        key: "micro_market",
        label: "Rate sensitivity",
        Component: MicroMarketSensitivity,
        maxOnly: true,
      },
    ],
  },
  {
    key: "investment",
    label: "Investment Analysis",
    views: [
      { key: "financial", label: "Investment model", Component: InvestmentAnalysisView },
    ],
  },
  { key: "rental", label: "Rental Analysis", views: [{ key: "rental", label: "Rental analysis", Component: RentalAnalysis }] },
  {
    key: "renovation",
    label: "Renovation",
    views: [
      { key: "renovation", label: "Renovation return", Component: RenovationView },
      { key: "kitchen", label: "Kitchen cost estimate", Component: KitchenRenovation },
    ],
  },
  {
    key: "scenarios",
    label: "Scenarios",
    views: [
      { key: "simulator", label: "Return cases & what-if", Component: ReturnScenariosView },
      { key: "evaluate", label: "Real-data evaluation", Component: RunEvaluation },
      { key: "capital_decision", label: "Capital decisions", Component: CapitalDecisionEngine, maxOnly: true },
    ],
  },
  {
    key: "compare",
    label: "Comparisons",
    views: [
      { key: "compare", label: "Compare properties", Component: PropertyComparison },
      { key: "portfolio", label: "Portfolio", Component: PortfolioManager },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    views: [
      { key: "export", label: "Report & export", Component: ReportExport },
      { key: "alerts", label: "History & alerts", Component: AlertsManager },
    ],
  },
];

/** Old view keys whose view now lives inside a merged one: open that view, then scroll to this part. */
const VIEW_ALIASES: Partial<Record<TabKey, { view: TabKey; anchor: string }>> = {
  metrics: { view: "financial", anchor: VIEW_ANCHORS.metrics },
  dynamic_renovation: { view: "renovation", anchor: VIEW_ANCHORS.costAdjusted },
  scenario: { view: "simulator", anchor: VIEW_ANCHORS.whatIf },
};

const VIEW_SECTION = Object.fromEntries(
  SECTIONS.flatMap((section) => section.views.map((view) => [view.key, section])),
) as Record<TabKey, Section>;

const PRINT_DELAY_MS = 150;
/** How long a deep link waits for its part of a lazily loaded view to appear before settling for the top. */
const ANCHOR_WAIT_MS = 1500;

export default function PremiumDashboard({ tier }: { tier: DashboardTier }) {
  return (
    // One request policy for everything inside, the provider's own hooks included.
    <SWRConfig value={SWR_DEFAULTS}>
      <AssumptionsProvider>
        <WorkspaceShell tier={tier} />
      </AssumptionsProvider>
    </SWRConfig>
  );
}

/** Name, status word and dot colour for whatever the workspace is analysing right now. */
function describeWorkspace(connected: ReturnType<typeof useConnectedProperty>): { label: string; state: string; dot: string } {
  const { propertyId, property, loadError, isSyncStalled } = connected;
  if (!property) {
    if (!propertyId) return { label: "Sample property", state: "Illustrative figures", dot: COLORS.ochre };
    if (loadError) return { label: "Connected property", state: "Could not load", dot: COLORS.clay };
    return { label: "Connected property", state: "Loading", dot: COLORS.ochre };
  }
  const label = `${property.address_line1}, ${property.city}`;
  const status = property.data_sync_status;
  if (status === "synced") return { label, state: "Live data", dot: COLORS.moss };
  if (status === "failed") return { label, state: "Sync failed", dot: COLORS.clay };
  return { label, state: isSyncStalled ? "Sync delayed" : "Syncing", dot: COLORS.ochre };
}

function WorkspaceContext({ stacked = false }: { stacked?: boolean }) {
  const { label, state, dot } = describeWorkspace(useConnectedProperty());
  return (
    <span className={`${stacked ? "flex flex-col gap-1" : "inline-flex items-center gap-2"} min-w-0 text-xs`} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      {stacked && <span className="text-sm leading-snug" style={{ color: COLORS.ink }}>{label}</span>}
      <span className="inline-flex items-center gap-2 min-w-0">
        <span aria-hidden="true" className="inline-block rounded-full shrink-0" style={{ width: 6, height: 6, backgroundColor: dot }} />
        {!stacked && <span className="truncate" style={{ color: COLORS.ink }}>{label}</span>}
        <span className={stacked ? undefined : "hidden sm:inline"}>{stacked ? state : `· ${state}`}</span>
      </span>
    </span>
  );
}

/**
 * Says so when the connected property cannot be loaded, or its sync has
 * stopped being polled, and offers the two ways out: ask again, or go back
 * to the sample property. Without it a saved property with an unreachable
 * backend would sit on "Syncing" with no end.
 */
function ConnectionNotice() {
  const { loadError, isSyncStalled, isLoadingProperty, retryLoad, disconnect } = useConnectedProperty();
  if (!loadError && !isSyncStalled) return null;
  const message = loadError ?? "Syncing this property is taking longer than usual, so automatic checking has paused.";
  const retryLabel = isLoadingProperty ? "Trying again…" : loadError ? "Try again" : "Check again";
  return (
    <div role="alert" className="no-print mb-8 max-w-2xl pl-4 py-1" style={{ borderLeft: `2px solid ${loadError ? COLORS.clay : COLORS.ochre}` }}>
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{message}</p>
      <p className="mt-1 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        The figures below are your own typed-in numbers, not live data for this property.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <button type="button" onClick={retryLoad} disabled={isLoadingProperty} className="ws-link text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {retryLabel}
        </button>
        <button type="button" onClick={disconnect} className="ws-link text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Use the sample property
        </button>
      </div>
    </div>
  );
}

function MaxUpsell() {
  return (
    <div className="py-16 max-w-xl">
      <Eyebrow>Max</Eyebrow>
      <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "2rem", lineHeight: 1.1, color: COLORS.ink }}>
        This engine is part of the Max plan.
      </h2>
      <p className="mt-3 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Cost-adjusted renovation returns, confidence-scored capital decisions and rate-sensitivity tracking — built on the
        same assumptions you&apos;re already using.
      </p>
      <a href="/pricing" className="ws-link inline-block mt-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Compare plans
      </a>
    </div>
  );
}

function SectionNav({ activeKey, onSelect }: { activeKey: string; onSelect: (tab: TabKey) => void }) {
  return (
    <nav aria-label="Workspace sections" className="ws-scroll no-print -mx-1 overflow-x-auto">
      <ul className="flex gap-1 min-w-max">
        {SECTIONS.map((section) => {
          const isActive = section.key === activeKey;
          return (
            <li key={section.key}>
              <button
                type="button"
                onClick={() => onSelect(section.views[0].key)}
                aria-current={isActive ? "page" : undefined}
                className="relative px-3 py-3.5 text-sm whitespace-nowrap transition-colors"
                style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.ink : COLORS.inkMuted, fontWeight: isActive ? 500 : 400 }}
              >
                {section.label}
                <span
                  aria-hidden="true"
                  className="absolute left-3 right-3 bottom-0"
                  style={{ height: 2, backgroundColor: COLORS.gold, transform: isActive ? "scaleX(1)" : "scaleX(0)", transformOrigin: "left", transition: "transform 250ms cubic-bezier(0.16,1,0.3,1)" }}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** How the sidebar groups the sections: where to start, then the analysis, then what to do with it. */
const NAV_GROUPS: { label: string; sectionKeys: string[] }[] = [
  { label: "Start here", sectionKeys: ["overview"] },
  { label: "Analyse", sectionKeys: ["valuation", "market", "investment", "rental"] },
  { label: "Plan", sectionKeys: ["renovation", "scenarios"] },
  { label: "Compare and report", sectionKeys: ["compare", "reports"] },
];

/** Height of the sticky site header (components/marketing/Header.tsx) the sidebar parks under. */
const SITE_HEADER_HEIGHT_PX = 69;
const CONTENT_ID = "workspace-content";

function SideNav({ activeSection, activeTab, tier, visitedSections, onSelect }: { activeSection: Section; activeTab: TabKey; tier: DashboardTier; visitedSections: readonly string[]; onSelect: (tab: TabKey) => void }) {
  return (
    <nav aria-label="Workspace sections" className="flex flex-col gap-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <span className="block px-2 mb-1.5 text-[10px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkFaint, letterSpacing: "0.16em" }}>{group.label}</span>
          <ul>
            {SECTIONS.filter((section) => group.sectionKeys.includes(section.key)).map((section) => {
              const isActive = section.key === activeSection.key;
              const isOpened = pathPosition(section.key) !== null && visitedSections.includes(section.key);
              return (
                <li key={section.key}>
                  <button
                    type="button"
                    onClick={() => onSelect(section.views[0].key)}
                    aria-current={isActive && section.views.length === 1 ? "page" : undefined}
                    aria-expanded={section.views.length > 1 ? isActive : undefined}
                    className="ws-nav-item w-full text-left px-2 py-2 text-sm flex items-center justify-between gap-2"
                    style={{ fontFamily: FONT_FAMILY.body, color: isActive ? COLORS.ink : COLORS.inkMuted, fontWeight: isActive ? 500 : 400, boxShadow: isActive ? `inset 2px 0 0 ${COLORS.gold}` : "none" }}
                  >
                    {section.label}
                    {isOpened && (
                      <>
                        <span aria-hidden="true" className="shrink-0 rounded-full" style={{ width: 5, height: 5, backgroundColor: COLORS.moss }} />
                        <span className="sr-only"> (opened)</span>
                      </>
                    )}
                  </button>
                  {isActive && section.views.length > 1 && (
                    <ul className="ws-enter mt-0.5 mb-2 ml-2" style={{ borderLeft: `1px solid ${COLORS.hairline}` }}>
                      {section.views.map((view) => {
                        const isCurrent = view.key === activeTab;
                        const isViewLocked = view.maxOnly && tier !== "max";
                        return (
                          <li key={view.key}>
                            <button
                              type="button"
                              onClick={() => onSelect(view.key)}
                              aria-current={isCurrent ? "page" : undefined}
                              className="ws-nav-item w-full text-left pl-3 pr-2 py-1.5 text-[13px]"
                              style={{ fontFamily: FONT_FAMILY.body, color: isCurrent ? COLORS.ink : COLORS.inkMuted }}
                            >
                              {view.label}
                              {view.maxOnly && (
                                <span className="ml-1.5 text-[9px] uppercase" style={{ letterSpacing: "0.12em", color: isViewLocked ? COLORS.inkFaint : COLORS.gold }}>Max</span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function ViewNav({ section, activeTab, tier, onSelect }: { section: Section; activeTab: TabKey; tier: DashboardTier; onSelect: (tab: TabKey) => void }) {
  return (
    <nav aria-label={`${section.label} views`} className="ws-scroll no-print mb-10 -mx-1 overflow-x-auto">
      <ul className="flex gap-1 min-w-max px-1">
        {section.views.map((view) => {
          const isActive = view.key === activeTab;
          const isViewLocked = view.maxOnly && tier !== "max";
          return (
            <li key={view.key}>
              <button
                type="button"
                onClick={() => onSelect(view.key)}
                aria-current={isActive ? "page" : undefined}
                className="px-3 py-1.5 text-xs whitespace-nowrap transition-colors"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  color: isActive ? COLORS.canvas : COLORS.inkMuted,
                  backgroundColor: isActive ? COLORS.ink : "transparent",
                  border: `1px solid ${isActive ? COLORS.ink : COLORS.hairline}`,
                }}
              >
                {view.label}
                {view.maxOnly && (
                  <span className="ml-1.5 text-[9px] uppercase" style={{ letterSpacing: "0.12em", color: isActive ? COLORS.canvas : isViewLocked ? COLORS.inkFaint : COLORS.gold }}>
                    Max
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The suggested next section, at the foot of every section on the analysis path. */
function PathFooter({ sectionKey, onSelect }: { sectionKey: string; onSelect: (tab: TabKey) => void }) {
  const next = nextPathStep(sectionKey);
  if (!next) return null;
  return (
    <nav aria-label="Analysis path" className="no-print mt-20 pt-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <button type="button" onClick={() => onSelect(next.tab)} className="ws-path-next group w-full text-left flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <span>
          <span className="block text-[10.5px] uppercase mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em" }}>
            {sectionKey === "overview" ? "Start the analysis" : "Next"} · step {pathPosition(next.sectionKey)} of {ANALYSIS_PATH.length} · {next.label}
          </span>
          <span className="block" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.5rem, 1.2rem + 1vw, 2rem)", lineHeight: 1.1, color: COLORS.ink }}>{next.question}</span>
        </span>
        <span aria-hidden="true" className="ws-path-arrow text-2xl pb-1" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.gold }}>→</span>
      </button>
    </nav>
  );
}

function WorkspaceShell({ tier }: { tier: DashboardTier }) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  // The connection only: the shell and its navigation do not re-render when an assumption is edited.
  const connectedProperty = useConnectedProperty();
  // Opened sections belong to one property: connecting another starts the path again.
  const [visited, setVisited] = useState<{ propertyId: string | null; sectionKeys: string[] }>({ propertyId: null, sectionKeys: [] });
  const visitedSections = visited.propertyId === connectedProperty.propertyId ? visited.sectionKeys : [];
  const topRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const anchorFrameRef = useRef(0);

  useEffect(() => () => window.cancelAnimationFrame(anchorFrameRef.current), []);

  // A merged view may still be downloading when its key is opened, so look
  // for its part on each frame for a moment. The part can also be absent for
  // good (e.g. no synced property), in which case the top of the view is right.
  const scrollToAnchorWhenReady = (anchor: string) => {
    const deadline = window.performance.now() + ANCHOR_WAIT_MS;
    const attempt = () => {
      const part = document.getElementById(anchor);
      if (part) part.scrollIntoView({ block: "start" });
      else if (window.performance.now() < deadline) anchorFrameRef.current = window.requestAnimationFrame(attempt);
    };
    anchorFrameRef.current = window.requestAnimationFrame(attempt);
  };

  const activeSection = VIEW_SECTION[activeTab];
  const activeView = activeSection.views.find((v) => v.key === activeTab) as View;
  const isLocked = Boolean(activeView.maxOnly) && tier !== "max";
  const ActiveComponent = activeView.Component;

  // Links deep inside a long view (e.g. the bottom of the Overview) should
  // land at the top of the view they open, not mid-page.
  const navigate = (tab: TabKey) => {
    const alias = VIEW_ALIASES[tab];
    const target = alias?.view ?? tab;
    window.cancelAnimationFrame(anchorFrameRef.current);
    setActiveTab(target);
    const sectionKey = VIEW_SECTION[target].key;
    if (!visitedSections.includes(sectionKey)) setVisited({ propertyId: connectedProperty.propertyId, sectionKeys: [...visitedSections, sectionKey] });
    // The top bar is hidden on wide screens, where the content column is the top of the view.
    const top = topRef.current?.offsetParent ? topRef.current : contentRef.current;
    if (top && top.getBoundingClientRect().top < SITE_HEADER_HEIGHT_PX) top.scrollIntoView({ block: "start" });
    if (alias) scrollToAnchorWhenReady(alias.anchor);
  };

  const exportReport = () => {
    setActiveTab("overview");
    window.setTimeout(() => window.print(), PRINT_DELAY_MS);
  };

  const badge = (
    <span
      className="text-[10px] uppercase px-1.5 py-0.5 shrink-0"
      style={{ border: `1px solid ${tier === "max" ? COLORS.gold : COLORS.lineStrong}`, color: tier === "max" ? COLORS.gold : COLORS.inkMuted, fontFamily: FONT_FAMILY.body, letterSpacing: "0.14em" }}
    >
      {tier === "max" ? "Max" : "Pro"}
    </span>
  );

  return (
    <div className="ws-root w-full lg:grid lg:grid-cols-[236px_minmax(0,1fr)]" style={{ minHeight: "100vh" }}>
      {/* Keyboard users can jump past the section list straight to the open section. */}
      <a href={`#${CONTENT_ID}`} className="ws-skip no-print" style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}>
        Skip to the section content
      </a>
      <aside
        className="no-print hidden lg:flex flex-col sticky self-start overflow-y-auto ws-scroll px-4 py-6"
        style={{ top: SITE_HEADER_HEIGHT_PX, height: `calc(100vh - ${SITE_HEADER_HEIGHT_PX}px)`, borderRight: `1px solid ${COLORS.hairline}` }}
      >
        <div className="flex items-center gap-2.5 px-2 mb-2">
          {badge}
          <span className="text-[10.5px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em" }}>Property workspace</span>
        </div>
        <div className="px-2 mt-2 mb-7 pb-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}><WorkspaceContext stacked /></div>
        <SideNav activeSection={activeSection} activeTab={activeTab} tier={tier} visitedSections={visitedSections} onSelect={navigate} />
        <button type="button" onClick={exportReport} className="ws-link self-start mx-2 mt-auto text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Print overview
        </button>
      </aside>

      <div className="min-w-0">
        <div ref={topRef} className="scroll-mt-20 w-full lg:hidden" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <div className="px-5 md:px-10">
            <div className="no-print flex items-center justify-between gap-4 pt-5 pb-2">
              <div className="flex items-center gap-3 min-w-0">
                {badge}
                <WorkspaceContext />
              </div>
              <button type="button" onClick={exportReport} className="ws-link text-xs shrink-0" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Print overview
              </button>
            </div>
            <SectionNav activeKey={activeSection.key} onSelect={navigate} />
          </div>
        </div>

        <div ref={contentRef} id={CONTENT_ID} tabIndex={-1} className="scroll-mt-20 max-w-[1240px] mx-auto px-5 md:px-10 pt-8 pb-24" style={{ outline: "none" }}>
          {activeSection.views.length > 1 && (
            <div className="lg:hidden">
              <ViewNav section={activeSection} activeTab={activeTab} tier={tier} onSelect={navigate} />
            </div>
          )}

          {activeView.sampleNote && !isLocked && (
            <p role="note" className="mb-8 text-xs py-2.5 px-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre, backgroundColor: COLORS.ochreSoft, borderLeft: `2px solid ${COLORS.ochre}` }}>
              {activeView.sampleNote}
            </p>
          )}

          <ConnectionNotice />

          <div key={activeTab} className="ws-enter">
            {/* A section that fails to render or download is replaced by an error with "Try again"; the rest of the workspace carries on. */}
            <SectionErrorBoundary>
              {isLocked ? <MaxUpsell /> : <ActiveComponent tier={tier} onNavigate={navigate} onExport={exportReport} visitedSections={visitedSections} />}
            </SectionErrorBoundary>
            <PathFooter sectionKey={activeSection.key} onSelect={navigate} />
          </div>
        </div>
      </div>
    </div>
  );
}
