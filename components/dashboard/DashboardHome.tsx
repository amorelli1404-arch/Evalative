"use client";

/**
 * components/dashboard/DashboardHome.tsx
 *
 * The first screen: the person's name beside the home they put first, four
 * figures, that home ten years ahead, the first-time setup while it is
 * wanted, then whichever sections they keep and in the
 * order they choose (lib/workspacePrefs.ts). The sections are in ./home. One
 * that has nothing to draw from (no portfolio, no signed-in account) takes
 * no space. Homes kept in this browser are shown without the figures the
 * user never entered.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { accountInsights, basisNote, leadRecord, orderForHome } from "../../lib/dashboardHome";
import type { PropertyRecord } from "../../lib/propertyRecords";
import { setupDisplay } from "../../lib/setupSession";
import { ROLE_LABEL, placeWidgets, visibleWidgets, type HomeWidgetKey, type WorkspaceRole } from "../../lib/workspacePrefs";
import { useAssumptions } from "./AssumptionsContext";
import ConnectPropertyCard, { focusAddressForm } from "./ConnectPropertyCard";
import { Attention, FirstRun, Market, Opportunities, Research } from "./home/AccountWidgets";
import ContinueStrip from "./home/ContinueStrip";
import CustomizePanel from "./home/CustomizePanel";
import Decisions from "./home/Decisions";
import FollowUps from "./home/FollowUps";
import HomeWelcome from "./home/HomeWelcome";
import AroundCard from "./home/AroundCard";
import FigureTiles from "./home/FigureTiles";
import LeadHero, { EmptyHero } from "./home/LeadHero";
import OwnershipDial from "./home/OwnershipDial";
import ValuePathCard from "./home/ValuePathCard";
import { Clients, Renovation, Reports } from "./home/WorkWidgets";
import { Reveal } from "./motion";
import { SelectField } from "./personal/fields";
import { useSetupSession } from "./personal/useSetupSession";
import PortfolioPanel from "./PortfolioPanel";
import PropertyCards, { type OpenRecord } from "./PropertyCards";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { ErrorState, LoadingState, Skeleton, SkeletonShape } from "./states";
import { COLORS, TYPE } from "./theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction } from "./ui";
import UpdatesPanel from "./UpdatesPanel";
import { useLocalPortfolio } from "./useLocalPortfolio";
import { useKnownRecords } from "./useKnownRecords";
import { useAlertsSource, useNotificationsSource } from "./usePropertyData";
import { useProfile } from "./workspace/ProfileProvider";
import { useWorkspace } from "./workspace/WorkspaceProvider";
import type { PanelProps, TabKey } from "./PremiumDashboard";

// Most visits never show the setup, so its forms are downloaded only when they are wanted.
const Onboarding = dynamic(() => import("./personal/Onboarding"), { loading: () => <LoadingState label="Loading the setup" /> });

const SHOWN_PROPERTIES = 6;
/** What the first screen still offers before there is a property to show. */
const FIRST_RUN_WIDGETS: readonly HomeWidgetKey[] = ["renovation", "followUps"];

/** Sections made of panels themselves, so they are not put inside another. */
const HAS_OWN_PANELS: readonly HomeWidgetKey[] = ["portfolio", "properties"];

function RoleSwitch() {
  const { prefs, updatePrefs } = useWorkspace();
  return (
    <div role="radiogroup" aria-label="Dashboard for" onKeyDown={handleRadioKeys} className="flex p-1" style={{ backgroundColor: COLORS.canvas, borderRadius: "var(--ws-radius)" }}>
      {(Object.keys(ROLE_LABEL) as WorkspaceRole[]).map((role, index) => {
        const isOn = prefs.role === role;
        return (
          <button key={role} type="button" role="radio" aria-checked={isOn} tabIndex={radioTabIndex(isOn, index, true)} onClick={() => updatePrefs((current) => ({ ...current, role }))} className="ws-quick px-2.5 h-7" style={{ ...TYPE.caption, fontWeight: isOn ? 600 : 450, color: isOn ? COLORS.ink : COLORS.inkMuted, backgroundColor: isOn ? COLORS.raised : undefined, borderRadius: "calc(var(--ws-radius) - 3px)" }}>
            {ROLE_LABEL[role]}
          </button>
        );
      })}
    </div>
  );
}

function Properties({ records, leadId, onNavigate, onOpen }: Pick<PanelProps, "onNavigate"> & { records: readonly PropertyRecord[]; leadId: string | null; onOpen: OpenRecord }) {
  const { updateProfile } = useProfile();
  return (
    <section aria-labelledby="properties-title" className="pt-4">
      <SectionHeader
        id="properties-title"
        title="Your portfolio"
        action={<TextAction onClick={() => onNavigate("properties")}>{records.length > SHOWN_PROPERTIES ? `See all ${records.length}` : "Search and manage"}</TextAction>}
      />
      <div className="no-print mb-5 max-w-xs">
        <SelectField
          label="Show first"
          value={leadId ?? ""}
          options={records.map((record) => ({ value: record.id, label: record.title }))}
          emptyLabel="The one that is open"
          onChange={(value) => updateProfile((current) => ({ ...current, primaryPropertyId: value || null }))}
        />
      </div>
      <PropertyCards records={records.slice(0, SHOWN_PROPERTIES)} onOpen={onOpen} />
    </section>
  );
}

/** For someone who already has homes: the setup is offered, never put in the way. */
function SetupOffer({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  return (
    <div className="ws-panel no-print flex flex-wrap items-baseline gap-x-6 gap-y-2 px-5 py-4">
      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Add your name and goals to arrange this page around them.</p>
      <TextAction onClick={onStart}>Set up my workspace</TextAction>
      <TextAction onClick={onDismiss}>No, thanks</TextAction>
    </div>
  );
}

export default function DashboardHome({ tier, onNavigate }: PanelProps) {
  const { connectedProperty, assumptions } = useAssumptions();
  const { properties: localProperties } = useLocalPortfolio();
  const { prefs, portfolio, isLoading: isListLoading, isAccountUnavailable, refresh, openRecord } = useWorkspace();
  const { profile, isReady, updateProfile } = useProfile();
  const records = useKnownRecords();
  const setup = useSetupSession();
  const alerts = useAlertsSource();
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
  const lead = leadRecord(records, profile.primaryPropertyId);
  // A home's own assumptions: its stored ones, or the workspace's while it is the one open.
  const leadAssumptions = lead === null ? null : lead.status === "own" ? localProperties.find((home) => home.id === lead.id)?.assumptions ?? null : lead.isActive ? assumptions : null;
  const leadMarket = lead !== null && lead.id === connectedProperty.propertyId && lead.status === "synced" ? connectedProperty.marketData : null;
  const openAt = (id: string | null, view: TabKey) => {
    // A null id (a mortgage-rate alert) keeps whichever property is open.
    if (id !== null && !records.some((record) => record.id === id && record.isActive)) openRecord(id);
    onNavigate(view);
  };
  const openView: OpenRecord = (record, view) => openAt(record.id, view);
  const openById = (id: string) => openAt(id, "overview");
  const exploreSample = () => {
    openRecord(null);
    onNavigate("overview");
  };
  const addProperty = () => {
    onNavigate("properties");
    focusAddressForm();
  };
  const startSetup = () => {
    setNotice("");
    setup.setSession({ isOpen: true });
    updateProfile((current) => ({ ...current, onboarding: { status: "started", step: current.onboarding.status === "done" ? "name" : current.onboarding.step } }));
    headingRef.current?.focus();
  };
  const dismissSetup = () => {
    updateProfile((current) => ({ ...current, onboarding: { ...current.onboarding, status: "dismissed" } }));
    setNotice("You can set this up later under Your workspace.");
  };

  const hasUpdates = updates.source !== "none" || updates.isLoading || Boolean(updates.error) || records.length > 0;
  const canShow = (key: HomeWidgetKey) => {
    if (key === "portfolio") return portfolio !== null && portfolio.properties.length > 0;
    // The only property is already shown large above.
    if (key === "properties") return records.length > 1;
    return key === "updates" ? hasUpdates : true;
  };
  const chosen = visibleWidgets(prefs.layouts[prefs.role]);
  const placed = placeWidgets(isFirstRun ? (isSettingUp ? [] : FIRST_RUN_WIDGETS) : chosen.filter(canShow));

  const renderWidget = (key: HomeWidgetKey) => {
    switch (key) {
      case "portfolio": return portfolio && <PortfolioPanel portfolio={portfolio} />;
      case "properties": return <Properties records={orderForHome(records, profile.primaryPropertyId)} leadId={records.some((record) => record.id === profile.primaryPropertyId) ? profile.primaryPropertyId : null} onNavigate={onNavigate} onOpen={openView} />;
      case "clients": return <Clients records={records} onNavigate={onNavigate} />;
      case "attention": return <Attention insights={accountInsights(records, alerts.source === "live" ? alerts.data ?? [] : [])} onNavigate={onNavigate} />;
      case "followUps": return <FollowUps onOpenProperty={openById} />;
      case "updates": return <UpdatesPanel onOpen={openAt} />;
      case "opportunities": return <Opportunities records={records} onOpen={openById} onCompare={() => onNavigate(records.some((record) => record.status === "own") ? "properties" : "compare")} />;
      case "renovation": return <Renovation onNavigate={onNavigate} />;
      case "decisions": return <Decisions records={records} lead={lead} tier={tier} onOpen={openAt} />;
      case "research": return <Research onNavigate={onNavigate} hasProperty={connectedProperty.propertyId !== null} />;
      case "market": return <Market onNavigate={onNavigate} isSynced={connectedProperty.property?.data_sync_status === "synced"} />;
      case "reports": return <Reports onNavigate={onNavigate} />;
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <div className="grid lg:grid-cols-12 gap-3 lg:gap-4">
        <div className="lg:col-span-5 min-w-0">
          <HomeWelcome headingRef={headingRef} onOpenProfile={() => onNavigate("profile")}>
            <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-3 pt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              {!isFirstRun && !isLoading && <PrimaryButton size="sm" onClick={addProperty}>Add a property</PrimaryButton>}
              <RoleSwitch />
              {!isFirstRun && !isLoading && <button type="button" aria-expanded={isCustomizing} onClick={() => setIsCustomizing(!isCustomizing)} className="ws-quick inline-flex items-center gap-2 px-2 h-9" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.inkMuted, borderRadius: "var(--ws-radius)" }}>Customize</button>}
            </div>
          </HomeWelcome>
        </div>
        <div className="lg:col-span-7 min-w-0">
          {lead ? <LeadHero key={lead.id} record={lead} isOnly={records.length === 1} onOpen={openView} onManage={() => onNavigate("properties")} /> : isFirstRun ? <EmptyHero /> : <div className="ws-panel ws-skeleton h-full min-h-[380px]" />}
        </div>
      </div>
      <div className={isCustomizing || notice !== "" ? "" : "sr-only"}>
        {isCustomizing && !isFirstRun && <CustomizePanel onClose={() => setIsCustomizing(false)} />}
        <p ref={noticeRef} role="status" tabIndex={-1} className={notice === "" ? "sr-only" : "px-1 py-2"} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{notice}</p>
      </div>

      {isAccountUnavailable && <ErrorState message="The properties saved to your account could not be loaded right now." onRetry={refresh} />}
      {isSettingUp && <Onboarding setup={setup} onClosed={setNotice} onOpenHome={openById} onExploreSample={exploreSample} />}
      {display === "offer" && <SetupOffer onStart={startSetup} onDismiss={dismissSetup} />}
      {isLoading ? (
        <Skeleton label="Loading your properties">
          <SkeletonShape variant="strip" columns={4} />
          <SkeletonShape variant="table" rows={3} columns={5} />
        </Skeleton>
      ) : (
        <>
          {isFirstRun && !isSettingUp && <FirstRun onExplore={exploreSample} onUseOwnFigures={() => onNavigate("properties")}><ConnectPropertyCard connectedProperty={connectedProperty} /></FirstRun>}
          {isFirstRun && display === "none" && <p className="no-print px-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Prefer to go step by step? <TextAction onClick={startSetup}>Set up my workspace</TextAction></p>}
          {!isFirstRun && <ContinueStrip onNavigate={onNavigate} />}
          <FigureTiles records={records} onOpen={openView} onNavigate={onNavigate} />
          {lead && (
            <div key={lead.id} className="grid lg:grid-cols-12 gap-3 lg:gap-4">
              <Reveal className="lg:col-span-8 min-w-0"><ValuePathCard record={lead} assumptions={leadAssumptions} onAddFigures={() => openView(lead, "financial")} /></Reveal>
              <Reveal className="lg:col-span-4 min-w-0" index={1}><OwnershipDial record={lead} onAddFigures={() => openView(lead, "financial")} /></Reveal>
            </div>
          )}
          {lead && basisNote(lead) && <div className="px-1"><SourceNote>{lead.title}: {basisNote(lead)}</SourceNote></div>}
          {lead && leadMarket && <Reveal key={`around-${lead.id}`}><AroundCard title={lead.title} market={leadMarket} onOpenComparables={() => openView(lead, "cma")} /></Reveal>}
          {!isFirstRun && chosen.length === 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Every section is hidden. Choose Customize to bring some back.</p>}
          <div className="grid lg:grid-cols-2 gap-3 lg:gap-4">
            {placed.map(({ key, isWide }) => (
              <Reveal key={key} className={`min-w-0 ${isWide ? "lg:col-span-2" : ""} ${HAS_OWN_PANELS.includes(key) ? "" : "ws-panel p-5 md:p-6"}`}>{renderWidget(key)}</Reveal>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
