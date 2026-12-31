"use client";

/**
 * components/dashboard/PremiumDashboard.tsx
 *
 * The property workspace shell: the AssumptionsProvider, the
 * navigation and whichever view is open. The sections, their views and the
 * old keys that now open part of another view are a table in
 * lib/workspaceNav.ts; this file attaches a component to each view.
 *
 * The open view is mirrored in the address as ?view=<key> (lib/viewUrl.ts),
 * so a view can be linked to and back/forward move between views. The
 * address is only read after mount, never while rendering.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ComponentType, type MutableRefObject } from "react";
import { SWRConfig } from "swr";
import { SWR_DEFAULTS } from "../../lib/api/hooks";
import { hasFigureGuide } from "../../lib/figureKinds";
import { reportError } from "../../lib/reportError";
import { ADDRESS_WRITTEN_EVENT, VIEW_PARAM, buildViewHref, decisionChoiceFromSearch, sellerChoiceFromSearch, viewFromSearch, type SellerChoice } from "../../lib/viewUrl";
import { resolveView, sectionOfView, viewDirection, viewOf, type ResolvedView, type WorkspaceSection } from "../../lib/workspaceNav";
import { AssumptionsProvider, useConnectedProperty } from "./AssumptionsContext";
import AgencyAccountProvider from "./agency/AgencyAccountProvider";
import AgencyNotice from "./agency/AgencyNotice";
import AgencyProvider, { useAgency } from "./agency/AgencyProvider";
import { useBellFollowsLeads } from "./leads/useLeadDesk";
import DashboardOverview from "./DashboardOverview";
import Entrance from "./entrance/Entrance";
import FigureGuide from "./FigureGuide";
import ListingTrail from "./listings/ListingTrail";
import SectionErrorBoundary from "./SectionErrorBoundary";
import { Notice, SecondaryButton } from "./cards";
import { openFoldsAt } from "./Fold";
import { LoadingState, StatusDot } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import { ViewTransition, WorkspaceMotion } from "./motion";
import TodayView from "./today/TodayView";
import WorkspaceTopBar from "./WorkspaceTopBar";
import { BottomTabBar, PathFooter, ViewPills } from "./WorkspaceNavigation";
import CommandMenu from "./workspace/CommandMenu";
import Sidebar from "./workspace/Sidebar";
import { Icon } from "./workspace/icons";
import ProfileProvider from "./workspace/ProfileProvider";
import WorkspaceProvider, { useWorkspace } from "./workspace/WorkspaceProvider";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { keepFieldClear } from "./workspace/keepFieldClear";
import { useOpenForPrint } from "./workspace/useOpenForPrint";
import { useSidebarRail } from "./workspace/useSidebarRail";
import { useRecentActivity } from "./workspace/useRecentActivity";
import { useRecordEnteredValues } from "./monitoring/useRecordEnteredValues";
import { useMonthlySnapshot } from "./monthly/useMonthlySnapshot";
import { focusAddressForm } from "./ConnectPropertyCard";
import DecisionEditsProvider from "./decisions/DecisionEditsProvider";

/** Shown in a section's place while its code is being downloaded. */
function SectionLoading() {
  return <LoadingState label="Loading section" />;
}

// Only the Dashboard and the analysis are needed at first paint, so they are the views in the
// first-load bundle. Every other view is downloaded when it is first opened.
const AlertsManager = dynamic<PanelProps>(() => import("./AlertsManager"), { loading: SectionLoading });
const CapitalDecisionEngine = dynamic<PanelProps>(() => import("./CapitalDecisionEngine"), { loading: SectionLoading });
const ComparativeMarketAnalysis = dynamic<PanelProps>(() => import("./ComparativeMarketAnalysis"), { loading: SectionLoading });
const InvestmentAnalysisView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.InvestmentAnalysisView), { loading: SectionLoading });
const LeadsView = dynamic<PanelProps>(() => import("./leads/LeadsView"), { loading: SectionLoading });
const ListingsView = dynamic<PanelProps>(() => import("./listings/ListingsView"), { loading: SectionLoading });
const ValuationsView = dynamic<PanelProps>(() => import("./valuations/ValuationsView"), { loading: SectionLoading });
const OpportunitiesView = dynamic<PanelProps>(() => import("./opportunities/OpportunitiesView"), { loading: SectionLoading });
const AssistantView = dynamic<PanelProps>(() => import("./agencyAssistant/AssistantView"), { loading: SectionLoading });
const MarketReportView = dynamic<PanelProps>(() => import("./market/MarketReportView"), { loading: SectionLoading });
const PresentationView = dynamic<PanelProps>(() => import("./presentation/PresentationView"), { loading: SectionLoading });
const InvestorReportView = dynamic<PanelProps>(() => import("./deals/InvestorReportView"), { loading: SectionLoading });
const MarketRecordsView = dynamic<PanelProps>(() => import("./market/MarketRecordsView"), { loading: SectionLoading });
const MarketMapView = dynamic<PanelProps>(() => import("./market/MarketMapView"), { loading: SectionLoading });
const CompetitorsView = dynamic<PanelProps>(() => import("./market/CompetitorsView"), { loading: SectionLoading });
const MarketIntelligence = dynamic<PanelProps>(() => import("./MarketIntelligence"), { loading: SectionLoading });
const MicroMarketSensitivity = dynamic<PanelProps>(() => import("./MicroMarketSensitivity"), { loading: SectionLoading });
const MyProperties = dynamic<PanelProps>(() => import("./MyProperties"), { loading: SectionLoading });
const NeighborhoodAnalytics = dynamic<PanelProps>(() => import("./NeighborhoodAnalytics"), { loading: SectionLoading });
const PropertyComparison = dynamic<PanelProps>(() => import("./PropertyComparison"), { loading: SectionLoading });
const PropertyValuation = dynamic<PanelProps>(() => import("./PropertyValuation"), { loading: SectionLoading });
const RenovationView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.RenovationView), { loading: SectionLoading });
const RentalAnalysis = dynamic<PanelProps>(() => import("./RentalAnalysis"), { loading: SectionLoading });
const ReportExport = dynamic<PanelProps>(() => import("./ReportExport"), { loading: SectionLoading });
const ReturnScenariosView = dynamic<PanelProps>(() => import("./CombinedViews").then((m) => m.ReturnScenariosView), { loading: SectionLoading });
const MonitoringView = dynamic<PanelProps>(() => import("./monitoring/MonitoringView"), { loading: SectionLoading });
const ProfileView = dynamic<PanelProps>(() => import("./personal/ProfileView"), { loading: SectionLoading });
const ClientsView = dynamic<PanelProps>(() => import("./clients/ClientsView"), { loading: SectionLoading });
const MonthlyReportView = dynamic<PanelProps>(() => import("./monthly/MonthlyReportView"), { loading: SectionLoading });
const AgencyPerformance = dynamic<PanelProps>(() => import("./performance/AgencyPerformance"), { loading: SectionLoading });
const ProfitView = dynamic<PanelProps>(() => import("./profit/ProfitView"), { loading: SectionLoading });
const TasksView = dynamic<PanelProps>(() => import("./today/TasksView"), { loading: SectionLoading });
const HelpView = dynamic<PanelProps>(() => import("./help/HelpView"), { loading: SectionLoading });

export type TabKey =
  | "home"
  | "overview"
  | "properties"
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
  | "setbacks"
  | "rental_comparables"
  | "rent_trend"
  | "affordability"
  | "saved_scenarios"
  | "neighborhood"
  | "export"
  | "renovation"
  | "rental"
  | "compare"
  | "dynamic_renovation"
  | "capital_decision"
  | "micro_market"
  | "kitchen"
  | "advisor"
  | "monitoring"
  | "profile"
  | "projects"
  | "monthly"
  | "clients"
  | "listings"
  | "tasks"
  | "valuations"
  | "opportunities"
  | "assistant"
  | "market_report"
  | "presentation"
  | "investor"
  | "market_records"
  | "market_map"
  | "competitors"
  | "help"
  | "agency_details"
  | "team"
  | "leads"
  | "leads_settings"
  | "profit"
  | "performance";

export interface PanelProps {
  /** `decision` is the one the seller advice opens on; without it both answers are shown. */
  onNavigate: (tab: TabKey, decision?: SellerChoice) => void;
  onExport: () => void;
  /** Views opened so far for the current property, for the analysis path. */
  visitedViews?: readonly string[];
  /** Opens the box where a property is looked up or typed in. Offered by search, Valuations and the Deal Analyzer. */
  onAnalyze?: () => void;
}

/** Keys that open part of a view; see WORKSPACE_VIEW_ALIASES. */
type AliasKey = "metrics" | "dynamic_renovation" | "scenario" | "setbacks" | "rental_comparables" | "rent_trend" | "saved_scenarios" | "portfolio" | "projects" | "kitchen" | "affordability" | "evaluate" | "advisor" | "agency_details" | "team" | "leads_settings";

export type ViewKey = Exclude<TabKey, AliasKey>;

const VIEW_COMPONENTS: Record<ViewKey, ComponentType<PanelProps>> = {
  home: TodayView,
  opportunities: OpportunitiesView,
  assistant: AssistantView,
  market_report: MarketReportView,
  overview: DashboardOverview,
  properties: MyProperties,
  valuation: PropertyValuation,
  cma: ComparativeMarketAnalysis,
  financial: InvestmentAnalysisView,
  rental: RentalAnalysis,
  compare: PropertyComparison,
  market_intelligence: MarketIntelligence,
  neighborhood: NeighborhoodAnalytics,
  micro_market: MicroMarketSensitivity,
  simulator: ReturnScenariosView,
  renovation: RenovationView,
  capital_decision: CapitalDecisionEngine,
  export: ReportExport,
  alerts: AlertsManager,
  monitoring: MonitoringView,
  profile: ProfileView,
  monthly: MonthlyReportView,
  clients: ClientsView,
  leads: LeadsView,
  listings: ListingsView,
  tasks: TasksView,
  valuations: ValuationsView,
  presentation: PresentationView,
  investor: InvestorReportView,
  market_records: MarketRecordsView,
  market_map: MarketMapView,
  competitors: CompetitorsView,
  profit: ProfitView,
  performance: AgencyPerformance,
  help: HelpView,
};

const PRINT_DELAY_MS = 150;
/** How long a deep link waits for its part of a lazily loaded view to appear before settling for the top. */
const ANCHOR_WAIT_MS = 1500;

/** What the server sends for a sample. Every link to one opens it, so it is there to read before the scripts are. */
const SAMPLE_VIEW = "overview" satisfies ViewKey;

/**
 * Runs before a sample is painted: where the address asks for another view, the one from the server
 * is not shown (app/globals.css). For 8 s at most, like the motion gate in app/layout.tsx, so it is
 * still there to read if the scripts never arrive.
 */
const OTHER_VIEW_SCRIPT =
  `if((new URLSearchParams(location.search).get('${VIEW_PARAM}')||'').trim()!=='${SAMPLE_VIEW}'){` +
  "document.documentElement.setAttribute('data-other-view','');" +
  "setTimeout(function(){document.documentElement.removeAttribute('data-other-view')},8000)}";

interface PremiumDashboardProps {
  /** Opens through the house (entrance/Entrance.tsx) the first time in a visit. */
  hasEntrance?: boolean;
  /** What the address opens without a ?view= (lib/viewUrl.ts). Left out, it is the Dashboard. */
  openingView?: ViewKey;
}

export default function PremiumDashboard({ hasEntrance = false, openingView }: PremiumDashboardProps) {
  const shell = <WorkspaceShell initialView={openingView ?? (hasEntrance ? "home" : SAMPLE_VIEW)} openingView={openingView} />;
  return (
    // One request policy for everything inside, the provider's own hooks included.
    <SWRConfig value={SWR_DEFAULTS}>
      <AgencyAccountProvider>
        <AssumptionsProvider>
          <WorkspaceMotion>
            <AgencyProvider>
              <WorkspaceProvider>
                <ProfileProvider>
                  <DecisionEditsProvider>
                    {!hasEntrance && <script dangerouslySetInnerHTML={{ __html: OTHER_VIEW_SCRIPT }} />}
                    {hasEntrance ? <Entrance>{shell}</Entrance> : shell}
                  </DecisionEditsProvider>
                </ProfileProvider>
              </WorkspaceProvider>
            </AgencyProvider>
          </WorkspaceMotion>
        </AssumptionsProvider>
      </AgencyAccountProvider>
    </SWRConfig>
  );
}

/** Name, status word and dot colour for whatever the workspace is analysing right now. */
function describeWorkspace(connected: ReturnType<typeof useConnectedProperty>): { label: string; state: string; dot: string } {
  const { propertyId, property, loadError, isSyncStalled } = connected;
  if (!property) {
    if (!propertyId) return { label: "Sample property", state: "Sample data", dot: COLORS.ochre };
    if (loadError) return { label: "Connected property", state: "Could not load", dot: COLORS.clay };
    return { label: "Connected property", state: "Loading", dot: COLORS.ochre };
  }
  const label = `${property.address_line1}, ${property.city}`;
  const status = property.data_sync_status;
  if (status === "synced") return { label, state: "Live data", dot: COLORS.moss };
  if (status === "failed") return { label, state: "Update failed", dot: COLORS.clay };
  return { label, state: isSyncStalled ? "Update delayed" : "Loading", dot: COLORS.ochre };
}

/**
 * Says so when the connected property cannot be loaded, or its sync has
 * stopped being polled, and offers the two ways out: ask again, or go back
 * to the sample property. Both can take the notice away with the button
 * just pressed, so the page then takes the focus (onUsed). Without it a saved property with an unreachable
 * backend would sit on "Syncing" with no end.
 */
function ConnectionNotice({ onManage, onUsed }: { onManage: (() => void) | null; onUsed: () => void }) {
  const { property, loadError, canRetryLoad, isSyncStalled, isLoadingProperty, retryLoad, disconnect } = useConnectedProperty();
  const hasSyncFailed = property?.data_sync_status === "failed";
  if (!loadError && !isSyncStalled && !hasSyncFailed) return null;
  const message = loadError ?? (hasSyncFailed ? "Live data for this property could not be loaded." : null) ?? "Loading this property is taking longer than usual, so automatic checking has paused.";
  const retryLabel = isLoadingProperty ? "Trying again…" : loadError ? "Try again" : "Check again";
  return (
    <Notice
      role="alert"
      tone={loadError ? "negative" : "warning"}
      title={message}
      className="no-print mb-4"
      actions={
        <>
          {/* A failed sync is a stored result: asking again only re-reads it. All properties can start the sync itself again. */}
          {hasSyncFailed && !loadError && onManage && <SecondaryButton onClick={() => { onManage(); onUsed(); }}>Update again in All properties</SecondaryButton>}
          {((loadError && canRetryLoad) || isSyncStalled) && <SecondaryButton onClick={retryLoad} isBusy={isLoadingProperty}>{retryLabel}</SecondaryButton>}
          <SecondaryButton onClick={() => { disconnect(); onUsed(); }}>Use the sample property</SecondaryButton>
        </>
      }
    >
      {hasSyncFailed && !loadError && property.last_sync_error ? `${property.last_sync_error} ` : ""}The figures below are typed-in or starting numbers, not live data for this property. Everything still works on the figures you enter.
    </Notice>
  );
}

const CONTENT_ID = "workspace-content";
/** The seller tools, opened from inside a listing: they lead back to it. */
const VIEWS_OF_A_LISTING: readonly string[] = ["capital_decision", "renovation"];
/**
 * Puts the open view in the address bar. "push" adds a history entry, so
 * Back returns to the view before; "replace" corrects the current entry.
 * Next.js (14.1 and later) wraps these two History calls: given no state of
 * its own it keeps its router state on the entry and updates the address it
 * tracks, without asking the server for anything or remounting the page.
 */
function writeViewToUrl(view: ViewKey, mode: "push" | "replace", openingView?: ViewKey, decision?: SellerChoice | null) {
  const { pathname, search, hash } = window.location;
  const href = buildViewHref({ pathname, search, hash }, view, openingView, decision);
  if (href === `${pathname}${search}${hash}`) return;
  if (mode === "push") window.history.pushState(null, "", href);
  else window.history.replaceState(null, "", href);
}

// A merged view may still be downloading when its key is opened, so look
// for its part on each frame for a moment. The part can also be absent for
// good (e.g. no synced property), in which case the top of the view is right.
function scrollToAnchorWhenReady(anchor: string, frameRef: MutableRefObject<number>) {
  const deadline = window.performance.now() + ANCHOR_WAIT_MS;
  const attempt = () => {
    const part = document.getElementById(anchor);
    if (part) {
      openFoldsAt(part);
      part.scrollIntoView({ block: "start" });
    }
    else if (window.performance.now() < deadline) frameRef.current = window.requestAnimationFrame(attempt);
  };
  frameRef.current = window.requestAnimationFrame(attempt);
}

interface VisitedViews {
  propertyId: string | null;
  views: string[];
}

/** The views opened for `propertyId` with `view` added; the same object when it is already there. */
function withVisited(visited: VisitedViews, propertyId: string | null, view: string): VisitedViews {
  const views = visited.propertyId === propertyId ? visited.views : [];
  if (views.includes(view)) return visited.propertyId === propertyId ? visited : { propertyId, views };
  return { propertyId, views: [...views, view] };
}

function WorkspaceShell({ initialView, openingView }: { initialView: ViewKey; openingView?: ViewKey }) {
  useBellFollowsLeads();
  // The same on the server and at first paint; the address is read once mounted.
  const [activeTab, setActiveTab] = useState<ViewKey>(initialView);
  // Until then the view is only where most people arrive, not one this reader has opened.
  const [isAddressRead, setIsAddressRead] = useState(false);
  // The connection only: the shell and its navigation do not re-render when an assumption is edited.
  const connectedProperty = useConnectedProperty();
  const { setCommandScope, saveProblem, setSaveProblem, records } = useWorkspace();
  const { isSample, isReady } = useAgency();
  // Something of the reader's own is on the screen beside the sample, so each part says which it is (app/globals.css).
  const isMixed = isReady && (!isSample || records.length > 0);
  const { id: openId, ownRecord } = useOpenProperty();
  const { record: recordVisit } = useRecentActivity();
  useRecordEnteredValues();
  useMonthlySnapshot();
  // Opened views belong to one property: connecting another starts the path again.
  const [visited, setVisited] = useState<VisitedViews>({ propertyId: null, views: [] });
  const visitedViews = visited.propertyId === openId ? visited.views : [];
  const topRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useOpenForPrint(contentRef);
  const anchorFrameRef = useRef(0);
  const shouldMoveFocusRef = useRef(false);

  useEffect(() => () => window.cancelAnimationFrame(anchorFrameRef.current), []);

  // Opening a view from a control inside the old one removes that control, and the keyboard's place with it.
  useEffect(() => {
    if (!shouldMoveFocusRef.current) return;
    shouldMoveFocusRef.current = false;
    contentRef.current?.focus({ preventScroll: true });
  }, [activeTab]);

  // The address decides the view: on arrival (a shared or reloaded link) and
  // whenever Back or Forward moves through the views opened so far. An
  // unknown ?view= opens the same as none, and is tidied out of the address.
  useEffect(() => {
    const showViewFromUrl = () => {
      const resolved: ResolvedView = viewFromSearch(window.location.search, openingView);
      // An alias always resolves to a view in its own right, so every target has a component.
      const target = resolved.view as ViewKey;
      // A decision that is no longer offered is tidied out of the address with the view it was for.
      const { search } = window.location;
      writeViewToUrl(target, "replace", openingView, decisionChoiceFromSearch(search) === null ? undefined : target === "capital_decision" ? sellerChoiceFromSearch(search) : null);
      window.cancelAnimationFrame(anchorFrameRef.current);
      setActiveTab(target);
      setIsAddressRead(true);
      if (resolved.anchor) scrollToAnchorWhenReady(resolved.anchor, anchorFrameRef);
    };
    showViewFromUrl();
    window.addEventListener("popstate", showViewFromUrl);
    return () => window.removeEventListener("popstate", showViewFromUrl);
  }, [openingView]);

  // Apart from the address: a home remembered from last time is only known after mount, and
  // reading the address again then would cancel a scroll to part of a view.
  useEffect(() => {
    if (isAddressRead && activeTab !== "home") setVisited((current) => withVisited(current, openId, activeTab));
  }, [isAddressRead, openId, activeTab]);

  // Someone who arrives comes from the Dashboard, whichever view the server sent.
  const lastTab = useRef<ViewKey>("home");
  const side = viewDirection(lastTab.current, activeTab);
  const enterFrom = side === "other" ? "below" : side;
  useEffect(() => { if (isAddressRead) lastTab.current = activeTab; }, [isAddressRead, activeTab]);
  const activeSection = sectionOfView(activeTab) as WorkspaceSection;
  const ActiveComponent = VIEW_COMPONENTS[activeTab];

  // Where to continue next time. The sample is not the user's.
  useEffect(() => {
    if (openId !== null) recordVisit(openId, activeTab);
  }, [openId, activeTab, recordVisit]);

  // Links deep inside a long view (e.g. the bottom of the Overview) should
  // land at the top of the view they open, not mid-page.
  const navigate = (tab: TabKey, decision?: SellerChoice) => {
    const resolved = resolveView(tab);
    if (!resolved) return;
    const target = resolved.view as ViewKey;
    window.cancelAnimationFrame(anchorFrameRef.current);
    shouldMoveFocusRef.current = target !== activeTab && document.activeElement?.closest("[data-view-content]") != null;
    setActiveTab(target);
    // Without a decision of its own a view opens afresh, not on the one looked at before.
    writeViewToUrl(target, "push", openingView, decision ?? null);
    window.dispatchEvent(new Event(ADDRESS_WRITTEN_EVENT));
    // The top bar is hidden on wide screens, where the content column is the top of the view.
    const top = topRef.current?.offsetParent ? topRef.current : contentRef.current;
    // .ws-anchor keeps targets clear of the sticky site header; a top above that line is out of view.
    if (top && top.getBoundingClientRect().top < parseFloat(window.getComputedStyle(top).scrollMarginTop)) top.scrollIntoView({ block: "start" });
    if (resolved.anchor) scrollToAnchorWhenReady(resolved.anchor, anchorFrameRef);
  };

  // Prints the property overview, then puts back the view the reader was on.
  const exportReport = () => {
    const previous = activeTab;
    setActiveTab("overview");
    if (previous !== "overview") {
      window.addEventListener("afterprint", () => setActiveTab(previous), { once: true });
    }
    window.setTimeout(() => window.print(), PRINT_DELAY_MS);
  };

  // The menu keeps its list of commands between renders, so it is given functions that do not change.
  const { closeAdded } = connectedProperty;
  const latest = useRef({ navigate, exportReport, closeAdded });
  latest.current = { navigate, exportReport, closeAdded };
  const goTo = useCallback((tab: TabKey) => latest.current.navigate(tab), []);
  const print = useCallback(() => latest.current.exportReport(), []);
  const addProperty = useCallback(() => {
    // A home just added stands where the form goes until its next step is done or put off.
    latest.current.closeAdded();
    latest.current.navigate("properties");
    focusAddressForm();
  }, []);

  const { hasSidebar, isRail, toggleRail, columnRef } = useSidebarRail();
  // A property kept in this browser is remembered by its id, so it stays open while its figures are edited.
  const openProperty = ownRecord ? { label: ownRecord.title, state: "Your figures", dot: COLORS.accent } : describeWorkspace(connectedProperty);

  const focusContent = () => contentRef.current?.focus({ preventScroll: true });

  return (
    <div className="ws-root ws-frame ws-frame-width w-full" data-sidebar={isRail ? "rail" : "open"} data-mixed={isMixed || undefined} style={{ minHeight: "100vh" }}>
      {/* Keyboard users can jump past the section list straight to the open section. */}
      <a href={`#${CONTENT_ID}`} className="ws-skip no-print" style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}>
        Skip to the section content
      </a>
      <Sidebar isCollapsed={isRail} activeSection={activeSection} activeView={activeTab} visitedViews={visitedViews} openProperty={openProperty} onSelect={navigate} onPrint={exportReport} />
      <CommandMenu onNavigate={goTo} onAddProperty={addProperty} onPrint={print} isSidebarCollapsed={isRail} onToggleSidebar={hasSidebar ? toggleRail : null} />

      <div ref={columnRef} className="min-w-0">
        <WorkspaceTopBar
          workspace={{
            isSidebarCollapsed: isRail,
            onToggleSidebar: toggleRail,
            onSearch: () => setCommandScope("all"),
          }}
        />
        <div ref={topRef} className="ws-anchor w-full lg:hidden" >
          <div className="px-4 md:px-6">
            <div className="no-print flex flex-wrap md:flex-nowrap items-center gap-2 py-3">
              <button type="button" onClick={() => setCommandScope("properties")} className="ws-switcher min-w-0 flex-1 md:flex-none md:w-80 flex items-center gap-2.5 px-3 py-2.5 text-left text-[14px]" style={{ fontFamily: FONT_FAMILY.body, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)", backgroundColor: COLORS.paper }}>
                <StatusDot color={openProperty.dot} />
                <span className="min-w-0">
                  <span className="block truncate" style={{ fontWeight: 550, color: COLORS.ink }}>{openProperty.label}</span>
                  <span className="block truncate text-[14px]" style={{ color: COLORS.inkMuted }}>{openProperty.state}</span>
                  <span className="sr-only">Switch property</span>
                </span>
                <span className="ml-auto" style={{ color: COLORS.inkFaint }}><Icon name="switcher" size={16} /></span>
              </button>
              <span className="hidden md:block flex-1" />
              <button type="button" onClick={() => navigate("overview")} aria-label="Deal Analyzer" aria-current={activeSection.key === "deals" ? "page" : undefined} className="ws-icon-button ws-over-photo" style={{ width: 44, height: 44 }}><Icon name="deals" /></button>
              <button type="button" onClick={() => setCommandScope("all")} aria-label="Search the workspace" className="ws-icon-button ws-over-photo" style={{ width: 44, height: 44 }}><Icon name="search" /></button>
              <button type="button" data-guide="print" onClick={exportReport} aria-label="Print the analysis" className="ws-icon-button ws-over-photo" style={{ width: 44, height: 44 }}><Icon name="print" /></button>
              <button type="button" onClick={() => navigate("profile")} aria-label="Settings" aria-current={activeTab === "profile" ? "page" : undefined} className="ws-icon-button ws-over-photo" style={{ width: 44, height: 44 }}><Icon name="settings" /></button>
            </div>
          </div>
        </div>

        <div ref={contentRef} id={CONTENT_ID} onFocus={keepFieldClear} tabIndex={-1} role="region" aria-label={viewOf(activeTab)?.label} className="ws-anchor ws-readable px-4 md:px-6 pt-3 lg:pt-6 pb-2 lg:pb-16 print:!pb-0" style={{ outline: "none" }}>
          <ViewPills activeSection={activeSection} activeView={activeTab} isSidebarCollapsed={isRail} onSelect={navigate} />

          {/* The property overview shows the address as its heading; every other view is named here. */}
          {activeTab !== "overview" && <h1 className="sr-only">{viewOf(activeTab)?.label}</h1>}
          {VIEWS_OF_A_LISTING.includes(activeTab) && <ListingTrail onNavigate={navigate} />}
          <AgencyNotice isHome={activeTab === "home"} isSettings={activeTab === "profile"} onOpenSettings={() => navigate("profile")} onUsed={focusContent} />
          <ConnectionNotice onManage={activeTab === "properties" ? null : () => navigate("properties")} onUsed={focusContent} />
          {saveProblem && (
            <Notice role="alert" tone="negative" title={saveProblem} className="no-print mb-4" actions={<SecondaryButton onClick={() => { setSaveProblem(null); focusContent(); }}>Close</SecondaryButton>} />
          )}

          {/* Keyed by view, so each slides in once, from the side it lies on. */}
          <ViewTransition key={activeTab} from={enterFrom} subject={openId ?? "sample"} data-view-content={isAddressRead ? true : "unread"}>
            {/* A section that fails to render or download is replaced by an error with "Try again"; the rest of the workspace carries on. */}
            <SectionErrorBoundary onError={(error) => reportError(error, "section", activeTab)}>
              <ActiveComponent onNavigate={navigate} onExport={exportReport} visitedViews={visitedViews} onAnalyze={addProperty} />
            </SectionErrorBoundary>
            {hasFigureGuide(activeTab) && <FigureGuide />}
            <PathFooter activeView={activeTab} onSelect={navigate} />
          </ViewTransition>
        </div>
      </div>

      {/* Narrow screens: the agent's daily sections stay one tap away at the bottom of the screen. */}
      <BottomTabBar activeSection={activeSection} onSelect={navigate} />
    </div>
  );
}
