"use client";

/**
 * components/dashboard/DashboardHome.tsx
 *
 * The first screen: the home they put first, or the address box while there is
 * none to show; the home stands over its own photograph with the
 * person's name and that home's figures (./home/PropertyStage), why the
 * account's homes are missing when they are (./AccountNotice), totals across all homes, then whichever sections
 * they keep and in the order they choose (lib/workspacePrefs.ts). The sections are in ./home. One
 * that has nothing to draw from (no portfolio, no signed-in account) takes
 * no space. Homes kept in this browser are shown without the figures the
 * user never entered.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { accountInsights, leadRecord, orderForHome } from "../../lib/dashboardHome";
import type { PropertyRecord } from "../../lib/propertyRecords";
import type { DecisionChoice } from "../../lib/viewUrl";
import { FIRST_STEP, isFullName } from "../../lib/profile";
import { setupDisplay } from "../../lib/setupSession";
import { HOME_WIDGETS, ROLE_LABEL, placeWidgets, visibleWidgets, type HomeWidgetKey, type PlacedWidget, type WorkspaceRole } from "../../lib/workspacePrefs";
import AccountNotice from "./AccountNotice";
import { useAssumptions } from "./AssumptionsContext";
import { SecondaryButton } from "./cards";
import ConnectPropertyCard, { focusAddressForm } from "./ConnectPropertyCard";
import { Attention, Opportunities, Research } from "./home/AccountWidgets";
import ContinueStrip from "./home/ContinueStrip";
import CustomizePanel from "./home/CustomizePanel";
import Decisions from "./home/Decisions";
import FigureTiles from "./home/FigureTiles";
import FollowUps from "./home/FollowUps";
import GuidedStart from "./home/GuidedStart";
import HomeWelcome from "./home/HomeWelcome";
import LocalMarket from "./home/LocalMarket";
import Fold from "./Fold";
import PackedCards from "./home/PackedCards";
import PropertyStage from "./home/PropertyStage";
import SampleHome from "./home/stage/SampleHome";
import StartActions, { QUIET_LINK } from "./home/StartActions";
import { Clients, Renovation, Reports } from "./home/WorkWidgets";
import { Collapse } from "./motion";
import { useSetupSession } from "./personal/useSetupSession";
import PortfolioPanel from "./PortfolioPanel";
import PropertyCards, { type OpenRecord } from "./PropertyCards";
import SlidingTabs from "./SlidingTabs";
import { LoadingState, Skeleton, SkeletonShape } from "./states";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE, SectionHeader, TextAction } from "./ui";
import UpdatesPanel from "./UpdatesPanel";
import { useLocalPortfolio } from "./useLocalPortfolio";
import { useKnownRecords } from "./useKnownRecords";
import { useAlertsSource, useNotificationsSource } from "./usePropertyData";
import { useIsSampleHome } from "./workspace/useOpenProperty";
import { useProfile } from "./workspace/ProfileProvider";
import { useWorkspace } from "./workspace/WorkspaceProvider";
import type { PanelProps, TabKey } from "./PremiumDashboard";

// Most visits never show the setup, so its forms are downloaded only when they are wanted.
const Onboarding = dynamic(() => import("./personal/Onboarding"), { loading: () => <LoadingState label="Loading the setup" /> });

const AddedHome = dynamic(() => import("./addhome/AddedHome"), { loading: () => <LoadingState label="Loading your home" /> });

const SHOWN_PROPERTIES = 6;
/** What the first screen still offers before there is a property to show. */
const FIRST_RUN_WIDGETS: readonly PlacedWidget[] = [{ key: "renovation", isWide: true }, { key: "followUps", isWide: true }];

const ROLES = (Object.keys(ROLE_LABEL) as WorkspaceRole[]).map((key) => ({ key, label: ROLE_LABEL[key] }));

function RoleSwitch() {
  const { prefs, updatePrefs } = useWorkspace();
  return <SlidingTabs label="Dashboard for" options={ROLES} active={prefs.role} onChange={(role) => updatePrefs((current) => ({ ...current, role }))} className="w-full max-w-[340px]" />;
}

/** Which home leads the page. */
function ShowFirst({ records, leadId }: { records: readonly PropertyRecord[]; leadId: string | null }) {
  const { updateProfile } = useProfile();
  return (
    <label className="inline-flex items-center gap-2.5 min-w-0">
      <span className="shrink-0" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Show first</span>
      <select
        value={leadId ?? ""}
        onChange={(event) => { const primaryPropertyId = event.target.value || null; updateProfile((current) => ({ ...current, primaryPropertyId })); }}
        className="ws-input h-11 px-3 border min-w-0 w-full max-w-[260px]"
        style={{ ...INPUT_STYLE, ...TYPE.body }}
      >
        <option value="">The one that is open</option>
        {records.map((record) => <option key={record.id} value={record.id}>{record.title}</option>)}
      </select>
    </label>
  );
}

function Properties({ records, leadId, onNavigate, onOpen }: Pick<PanelProps, "onNavigate"> & { records: readonly PropertyRecord[]; leadId: string | null; onOpen: OpenRecord }) {
  return (
    <section aria-labelledby="properties-title" className="ws-properties pt-2">
      <SectionHeader
        id="properties-title"
        title="Your portfolio"
        className="mb-4"
        action={
          <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2">
            <ShowFirst records={records} leadId={leadId} />
            <TextAction onClick={() => onNavigate("properties")}>{records.length > SHOWN_PROPERTIES ? `See all ${records.length}` : "Search and manage"}</TextAction>
          </div>
        }
      />
      <PropertyCards records={records.slice(0, SHOWN_PROPERTIES)} onOpen={onOpen} />
    </section>
  );
}

const START = {
  title: "See these answers for your own home",
  address: "Type its address in the box at the top of this page, or enter your own figures.",
  figures: "Enter its price, rent and loan, and this page shows its value, equity and monthly cash flow. It is saved in this browser.",
} as const;

interface HomeWidgetsProps extends Pick<PanelProps, "tier" | "onNavigate"> {
  widgets: readonly PlacedWidget[];
  records: readonly PropertyRecord[];
  lead: PropertyRecord | null;
  onOpenAt: (id: string | null, view: TabKey, decision?: DecisionChoice) => void;
}

/** The sections the user keeps, in their order. */
function HomeWidgets({ widgets, records, lead, tier, onNavigate, onOpenAt }: HomeWidgetsProps) {
  const { portfolio } = useWorkspace();
  const { profile } = useProfile();
  const { connectedProperty } = useAssumptions();
  const alerts = useAlertsSource();
  const openById = (id: string) => onOpenAt(id, "overview");
  const render = ({ key, isWide }: PlacedWidget) => {
    switch (key) {
      case "portfolio": return portfolio && <PortfolioPanel portfolio={portfolio} />;
      case "properties": return <Properties records={orderForHome(records, profile.primaryPropertyId)} leadId={records.some((record) => record.id === profile.primaryPropertyId) ? profile.primaryPropertyId : null} onNavigate={onNavigate} onOpen={(record, view) => onOpenAt(record.id, view)} />;
      case "clients": return <Clients records={records} onNavigate={onNavigate} />;
      case "attention": return <Attention insights={accountInsights(records, alerts.source === "live" ? alerts.data ?? [] : [])} onNavigate={onNavigate} />;
      case "followUps": return <FollowUps onOpenProperty={openById} />;
      case "updates": return <UpdatesPanel onOpen={onOpenAt} />;
      case "opportunities": return <Opportunities records={records} onOpen={openById} onCompare={() => onNavigate(records.some((record) => record.status === "own") ? "properties" : "compare")} />;
      case "renovation": return <Renovation onNavigate={onNavigate} isWide={isWide} />;
      case "decisions": return <Decisions records={records} lead={lead} tier={tier} onOpen={onOpenAt} />;
      case "research": return <Research onNavigate={onNavigate} hasProperty={connectedProperty.propertyId !== null} />;
      // Shared with the overview, which frames it itself.
      case "market": return <div className="ws-panel p-4 md:p-5"><LocalMarket onNavigate={onNavigate} isSynced={connectedProperty.property?.data_sync_status === "synced"} /></div>;
      case "reports": return <Reports onNavigate={onNavigate} />;
    }
  };
  return <PackedCards cards={widgets.map((widget) => ({ ...widget, content: render(widget) }))} />;
}

export default function DashboardHome({ tier, onNavigate, onStartTour }: PanelProps) {
  const { connectedProperty, assumptions } = useAssumptions();
  const { properties: localProperties } = useLocalPortfolio();
  const { prefs, portfolio, isLoading: isListLoading, isAccountUnavailable, accountStatus, canConnect, openRecord } = useWorkspace();
  const { profile, name, isReady, updateProfile } = useProfile();
  const isSampleHome = useIsSampleHome();
  const records = useKnownRecords();
  const setup = useSetupSession();
  const updates = useNotificationsSource({ limit: 20 });
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [notice, setNotice] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // What closed the setup went with it, so the focus moves to what happened.
  useEffect(() => {
    if (notice !== "") noticeRef.current?.focus();
  }, [notice]);

  // With no property, what to show depends on the profile too; with one, there is no need to wait.
  const isLoading = isListLoading || (records.length === 0 && !(isReady && setup.isRead));
  const display = isLoading || !isReady || !setup.isRead ? "none" : setupDisplay({ status: profile.onboarding.status, homeCount: records.length, isOpen: setup.session.isOpen, isAccountUnavailable });
  const isFirstRun = !isLoading && records.length === 0;
  const isSettingUp = display === "steps";
  // Homes that failed to load. The public samples have no account to load them from, which is no failure.
  const isMissingHomes = isAccountUnavailable && canConnect;
  // Only while the home just added is the one open: opening another, or the sample, leaves it behind.
  const isAddedOpen = connectedProperty.addedId !== null && connectedProperty.addedId === connectedProperty.propertyId;
  // Once there is a home to show, it comes first and the box is one press away. A lookup that failed is not a home yet.
  const needsAddress = !records.some((record) => record.status !== "failed");
  // The setup has the box itself. An address that cannot be looked up is not asked for.
  const canAskAddress = !isLoading && !isSettingUp && canConnect && accountStatus !== "signedOut" && needsAddress;
  const hasAddressBox = canAskAddress && !isAddedOpen;
  // One place to begin: it stands in for the greeting until there is a home.
  const isBrowserOnly = accountStatus === "notSwitchedOn";
  const isStarting = isFirstRun && !isSettingUp && !isAddedOpen;
  const showsSample = isFirstRun && !isMissingHomes && isSampleHome;
  const lead = leadRecord(records, profile.primaryPropertyId);
  // A home's own assumptions: its stored ones, or the workspace's while it is the one open.
  const assumptionsOf = (record: PropertyRecord) => (record.status === "own" ? localProperties.find((home) => home.id === record.id)?.assumptions ?? null : record.isActive ? assumptions : null);
  const marketOf = (record: PropertyRecord) => (record.id === connectedProperty.propertyId && record.status === "synced" ? connectedProperty.marketData ?? null : null);
  const openAt = (id: string | null, view: TabKey, decision?: DecisionChoice) => {
    // A null id (a mortgage-rate alert) keeps whichever property is open.
    if (id !== null && !records.some((record) => record.id === id && record.isActive)) openRecord(id);
    onNavigate(view, decision);
  };
  const openView: OpenRecord = (record, view) => openAt(record.id, view);
  const exploreSample = () => {
    openRecord(null);
    onNavigate("overview");
  };
  const openProfile = () => onNavigate("profile");
  const addProperty = () => {
    if (isAddedOpen && !isSettingUp) connectedProperty.closeAdded();
    if (!canAskAddress) onNavigate("properties");
    if (canConnect) focusAddressForm();
  };
  const startSetup = () => {
    setNotice("");
    setup.setSession({ isOpen: true });
    updateProfile((current) => ({ ...current, onboarding: { status: "started", step: current.onboarding.status === "done" ? FIRST_STEP : current.onboarding.step } }));
    headingRef.current?.focus();
  };
  const dismissSetup = () => {
    updateProfile((current) => ({ ...current, onboarding: { ...current.onboarding, status: "dismissed" } }));
    setNotice("You can set this up later under Your settings.");
  };

  const hasUpdates = updates.source !== "none" || updates.isLoading || Boolean(updates.error) || records.length > 0;
  const canShow = (key: HomeWidgetKey) => {
    if (key === "portfolio") return portfolio !== null && portfolio.properties.length > 0;
    // The only property is already shown large above.
    if (key === "properties") return records.length > 1;
    return key === "updates" ? hasUpdates : true;
  };
  // Sections that cannot show anything yet, whatever else is loaded, wait together behind one row.
  const isWaiting = (key: HomeWidgetKey) => {
    if (key === "opportunities") return records.length < 2;
    return (key === "market" || key === "research") && connectedProperty.propertyId === null;
  };
  const chosen = visibleWidgets(prefs.layouts[prefs.role]);
  const shown = chosen.filter(canShow);
  const waiting = isFirstRun ? [] : placeWidgets(shown.filter(isWaiting));
  const namesOf = (widgetsOf: readonly PlacedWidget[]) => widgetsOf.map(({ key }) => HOME_WIDGETS[key].label.toLowerCase()).join(", ");
  const forAnotherHome = waiting.filter(({ key }) => key === "opportunities");
  const forAnAddress = waiting.filter(({ key }) => key !== "opportunities");
  const waitingFor = [
    forAnotherHome.length > 0 && `Add a second property to see: ${namesOf(forAnotherHome)}.`,
    forAnAddress.length > 0 && `For homes added by address: ${namesOf(forAnAddress)}.`,
  ].filter(Boolean).join(" ");
  // The bell in the top bar leads to this list, so real updates are shown before there is a property too.
  const firstRunUpdates: readonly PlacedWidget[] = (updates.data?.notifications.length ?? 0) > 0 ? [{ key: "updates", isWide: true }] : [];
  const widgets = isFirstRun ? [...firstRunUpdates, ...(isSettingUp ? [] : FIRST_RUN_WIDGETS)] : placeWidgets(shown.filter((key) => !isWaiting(key)));

  return (
    <div className="ws-overview flex flex-col gap-4">
      {/* Before everything else, whatever the account has: nobody should have to look for where a home goes in. */}
      {isSettingUp && <Onboarding setup={setup} onClosed={setNotice} onOpenHome={(id) => openAt(id, "overview")} onExploreSample={exploreSample} />}
      {!isSettingUp && isAddedOpen && <AddedHome onClosed={setNotice} />}
      {hasAddressBox && <div className="ws-panel no-print p-4 md:p-5"><ConnectPropertyCard connectedProperty={connectedProperty} title={isFirstRun ? "Add your home" : "Add another home"} /></div>}
      <PropertyStage records={orderForHome(records, profile.primaryPropertyId)} leadId={lead?.id ?? null} isLoading={!isFirstRun} isUnavailable={isMissingHomes} assumptionsOf={assumptionsOf} marketOf={marketOf} marketError={connectedProperty.marketDataError} onOpen={openView} onManage={() => onNavigate("properties")} onAddAddress={canConnect ? addProperty : null} onAddHome={addProperty} sample={showsSample ? <SampleHome onNavigate={onNavigate} /> : null} tools={(onScreen) => <GuidedStart tier={tier} answersFor={onScreen ? (onScreen.isActive ? "home" : null) : isFirstRun && !isMissingHomes ? "sample" : null} onNavigate={(view, decision) => openAt(onScreen?.id ?? null, view, decision)} />}>
        <HomeWelcome headingRef={headingRef} onOpenProfile={openProfile} start={isStarting ? { title: START.title, text: hasAddressBox ? START.address : START.figures } : null}>
          {isStarting ? (
            <StartActions
              onAddHome={addProperty}
              onExploreSample={exploreSample}
              onUseOwnFigures={canConnect ? () => onNavigate("properties") : null}
              onSetUp={startSetup}
              onAddName={isReady && !isFullName(name) ? openProfile : null}
              onStartTour={onStartTour}
              roleSwitch={<RoleSwitch />}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {!isFirstRun && !isLoading && <SecondaryButton size="md" ariaExpanded={isCustomizing} onClick={() => setIsCustomizing(!isCustomizing)}>Customize</SecondaryButton>}
              <RoleSwitch />
              {display === "offer" && <TextAction className={QUIET_LINK} onClick={startSetup}>Set up my workspace</TextAction>}
              {display === "offer" && <TextAction className={QUIET_LINK} onClick={dismissSetup}>Skip the setup</TextAction>}
              {isBrowserOnly && !isLoading && <TextAction className={QUIET_LINK} onClick={exploreSample}>Open the sample analysis</TextAction>}
            </div>
          )}
        </HomeWelcome>
      </PropertyStage>
      <div className={`ws-flush ${isCustomizing || notice !== "" ? "" : "ws-flush--empty"}`}>
        <Collapse isOpen={isCustomizing && !isFirstRun} className="no-print"><CustomizePanel onClose={() => setIsCustomizing(false)} /></Collapse>
        <p ref={noticeRef} role="status" tabIndex={-1} className={notice === "" ? "sr-only" : "px-1 py-2"} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{notice}</p>
      </div>

      <AccountNotice onExploreSample={isStarting ? null : exploreSample} />
      {isLoading ? (
        <Skeleton label="Loading your properties">
          <SkeletonShape variant="strip" columns={4} />
          <SkeletonShape variant="cards" columns={2} />
        </Skeleton>
      ) : (
        <>
          {!isFirstRun && <ContinueStrip onNavigate={onNavigate} />}
          <FigureTiles records={records} onNavigate={onNavigate} />
          {!isFirstRun && chosen.length === 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Every section is hidden. Choose Customize to bring some back.</p>}
          <HomeWidgets widgets={widgets} records={records} lead={lead} tier={tier} onNavigate={onNavigate} onOpenAt={openAt} />
          {waiting.length > 0 && (
            <Fold title="More for your homes" detail={waitingFor}>
              <HomeWidgets widgets={waiting} records={records} lead={lead} tier={tier} onNavigate={onNavigate} onOpenAt={openAt} />
            </Fold>
          )}
        </>
      )}
    </div>
  );
}
