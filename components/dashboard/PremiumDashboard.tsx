"use client";

/**
 * components/dashboard/PremiumDashboard.tsx
 *
 * The property workspace shell. Nine sections -- Overview, Valuation,
 * Market Research, Investment Analysis, Rental Analysis, Renovation,
 * Scenarios, Comparisons, Reports -- each with a small set of views. Every
 * view key (TabKey) from the previous tabbed dashboard still exists and
 * still works with onNavigate, so no panel had to change how it links
 * elsewhere; they are simply grouped by the question they answer. Max-only
 * engines stay gated exactly as before.
 *
 * The sections stay in reach: their bar is sticky under the header's pill
 * (.ws-bar in workspace.css), at every width.
 */

import { useEffect, useRef, useState, type ComponentType } from "react";
import AlertsManager from "./AlertsManager";
import { AssumptionsProvider, useAssumptions } from "./AssumptionsContext";
import CapitalDecisionEngine from "./CapitalDecisionEngine";
import ComparativeMarketAnalysis from "./ComparativeMarketAnalysis";
import DashboardOverview from "./DashboardOverview";
import DynamicRenovationEngine from "./DynamicRenovationEngine";
import InvestmentMetrics from "./InvestmentMetrics";
import InvestmentModel from "./InvestmentModel";
import InvestmentScenarioSimulator from "./InvestmentScenarioSimulator";
import MarketIntelligence from "./MarketIntelligence";
import MicroMarketSensitivity from "./MicroMarketSensitivity";
import NeighborhoodAnalytics from "./NeighborhoodAnalytics";
import PortfolioManager from "./PortfolioManager";
import PropertyComparison from "./PropertyComparison";
import PropertyValuation from "./PropertyValuation";
import RentalAnalysis from "./RentalAnalysis";
import RenovationROI from "./RenovationROI";
import ReportExport from "./ReportExport";
import RunEvaluation from "./RunEvaluation";
import ScenarioBuilder from "./ScenarioBuilder";
import { COLORS, FONT_FAMILY } from "./theme";
import { PlanBadge, TextAction, ViewHeader, choiceProps, planned } from "./ui";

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
  | "micro_market";

export interface PanelProps {
  tier: DashboardTier;
  onNavigate: (tab: TabKey) => void;
  onExport: () => void;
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
        label: "Neighborhood",
        Component: NeighborhoodAnalytics,
        sampleNote: "Illustrative only: walkability, school and momentum figures here are sample values; no live neighborhood feed is connected yet.",
      },
      {
        key: "micro_market",
        label: "Rate sensitivity",
        Component: MicroMarketSensitivity,
        maxOnly: true,
        sampleNote: "Illustrative only: the 8-week rate history here is sample data, and the sensitivity coefficient is yours to set.",
      },
    ],
  },
  {
    key: "investment",
    label: "Investment Analysis",
    views: [
      { key: "financial", label: "Investment model", Component: InvestmentModel },
      { key: "metrics", label: planned("Property metrics"), Component: InvestmentMetrics },
    ],
  },
  { key: "rental", label: "Rental Analysis", views: [{ key: "rental", label: "Rental analysis", Component: RentalAnalysis }] },
  {
    key: "renovation",
    label: "Renovation",
    views: [
      { key: "renovation", label: "Renovation ROI", Component: RenovationROI },
      { key: "dynamic_renovation", label: "Cost-adjusted renovation", Component: DynamicRenovationEngine, maxOnly: true },
    ],
  },
  {
    key: "scenarios",
    label: "Scenarios",
    views: [
      { key: "simulator", label: "Return cases", Component: InvestmentScenarioSimulator },
      { key: "scenario", label: "What-if", Component: ScenarioBuilder },
      { key: "evaluate", label: planned("Property evaluation"), Component: RunEvaluation },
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
      { key: "export", label: "Report and export", Component: ReportExport },
      { key: "alerts", label: "History and alerts", Component: AlertsManager },
    ],
  },
];

const VIEW_SECTION = Object.fromEntries(
  SECTIONS.flatMap((section) => section.views.map((view) => [view.key, section])),
) as Record<TabKey, Section>;

const PRINT_DELAY_MS = 150;

export default function PremiumDashboard({ tier }: { tier: DashboardTier }) {
  return (
    <AssumptionsProvider>
      <WorkspaceShell tier={tier} />
    </AssumptionsProvider>
  );
}

function WorkspaceContext({ asHeading }: { asHeading: boolean }) {
  const { connectedProperty } = useAssumptions();
  const { property } = connectedProperty;
  const status = property?.data_sync_status;
  const label = property ? `${property.address_line1}, ${property.city}` : "Sample property";
  const state = !property ? "Illustrative figures" : status === "synced" ? "Live data" : status === "failed" ? "Sync failed" : "Syncing";
  const dot = !property ? COLORS.ochre : status === "synced" ? COLORS.moss : status === "failed" ? COLORS.clay : COLORS.ochre;
  // The Overview names the property in its own h1; every other view is a chapter of it.
  const Name = asHeading ? "h1" : "span";
  return (
    <div className="flex min-w-0 items-center gap-2.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      <Name className="truncate font-semibold" style={{ color: COLORS.ink }}>{label}</Name>
      <span className="inline-flex shrink-0 items-center gap-2">
        <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 7, height: 7, backgroundColor: dot }} />
        {/* On the narrowest phones the name comes first; the note above says what the sample is. */}
        <span className={property ? undefined : "max-[359px]:sr-only"}>{state}</span>
      </span>
    </div>
  );
}

function MaxUpsell() {
  return (
    <div className="max-w-3xl pt-6 pb-10">
      <ViewHeader title="This engine is part of the Max plan." badge={<PlanBadge plan="Max" className="mb-3" />} />
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Cost-adjusted renovation returns, confidence-scored capital decisions and rate-sensitivity tracking, built on the
        same assumptions you&apos;re already using.
      </p>
      <a href="/pricing" className="ws-link mt-5 inline-flex text-[15px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Compare plans
      </a>
    </div>
  );
}

function SectionNav({ activeKey, onSelect }: { activeKey: string; onSelect: (tab: TabKey) => void }) {
  const listRef = useRef<HTMLUListElement>(null);

  // On a phone the row is longer than the screen: keep the open section in it.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !item) return;
    list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
  }, [activeKey]);

  return (
    <nav aria-label="Workspace sections" className="no-print">
      <ul ref={listRef} className="ws-tabs">
        {SECTIONS.map((section) => (
          <li key={section.key}>
            <button type="button" onClick={() => onSelect(section.views[0].key)} aria-current={section.key === activeKey ? "page" : undefined} className="ws-tab" data-label={section.label}>
              {section.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ViewNav({ section, activeTab, tier, onSelect }: { section: Section; activeTab: TabKey; tier: DashboardTier; onSelect: (tab: TabKey) => void }) {
  return (
    <nav aria-label={`${section.label} views`} className="no-print mb-8 lg:mb-10">
      <ul className="flex flex-wrap gap-2">
        {section.views.map((view) => {
          const isActive = view.key === activeTab;
          const isViewLocked = view.maxOnly && tier !== "max";
          return (
            <li key={view.key}>
              <button type="button" onClick={() => onSelect(view.key)} aria-current={isActive ? "page" : undefined} {...choiceProps(isActive)}>
                {view.label}
                {view.maxOnly && (
                  <span className="ml-2 text-[13px] font-semibold" style={{ color: isActive ? "#735412" : isViewLocked ? COLORS.inkFaint : COLORS.gold }}>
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

function WorkspaceShell({ tier }: { tier: DashboardTier }) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const topRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const activeSection = VIEW_SECTION[activeTab];
  const activeView = activeSection.views.find((v) => v.key === activeTab) as View;
  const isLocked = Boolean(activeView.maxOnly) && tier !== "max";
  const ActiveComponent = activeView.Component;

  // Links deep inside a long view (e.g. the bottom of the Overview) should
  // land at the top of the view they open, not mid-page: where the bar has
  // just met the header.
  const navigate = (tab: TabKey) => {
    const content = contentRef.current;
    // The link that was pressed goes away with its view; the keyboard goes on from the new one.
    if (tab !== activeTab && content?.contains(document.activeElement)) content.focus({ preventScroll: true });
    setActiveTab(tab);
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    const headerHeight = barRef.current ? parseFloat(getComputedStyle(barRef.current).top) || 0 : 0;
    if (top < headerHeight) window.scrollTo({ top: window.scrollY + top - headerHeight, behavior: "auto" });
  };

  const exportReport = () => {
    setActiveTab("overview");
    window.setTimeout(() => window.print(), PRINT_DELAY_MS);
  };

  return (
    <div className="ws-root">
      <div>
        <div className="ws-wrap no-print flex items-center justify-between gap-4 pt-3">
          <div className="flex min-w-0 items-center gap-3">
            <PlanBadge plan={tier === "max" ? "Max" : "Pro"} />
            <WorkspaceContext asHeading={activeTab !== "overview"} />
          </div>
          {/* On a phone this row belongs to the property; Reports prints as well. */}
          <div className="hidden shrink-0 sm:block">
            <TextAction onClick={exportReport} muted>Print overview</TextAction>
          </div>
        </div>
      </div>

      <div ref={topRef} />
      <div ref={barRef} className="ws-bar">
        <div className="ws-wrap">
          <SectionNav activeKey={activeSection.key} onSelect={navigate} />
        </div>
      </div>

      <div ref={contentRef} tabIndex={-1} aria-label={activeSection.label} role="group" className="ws-content ws-wrap pt-8 lg:pt-10">
        {activeSection.views.length > 1 && <ViewNav section={activeSection} activeTab={activeTab} tier={tier} onSelect={navigate} />}

        {activeView.sampleNote && !isLocked && (
          <p role="note" className="mb-8 max-w-3xl rounded-sm py-3 px-4 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, backgroundColor: COLORS.ochreSoft }}>
            {activeView.sampleNote}
          </p>
        )}

        <div key={activeTab} className="ws-enter">
          {isLocked ? <MaxUpsell /> : <ActiveComponent tier={tier} onNavigate={navigate} onExport={exportReport} />}
        </div>
      </div>
    </div>
  );
}
