"use client";

/**
 * components/dashboard/DashboardHome.tsx
 *
 * The first screen, laid out by the user: a homeowner or an agency default,
 * then whichever sections they keep and in the order they choose
 * (lib/workspacePrefs.ts). The sections are in ./home. One that has nothing
 * to draw from (no portfolio, no signed-in account) takes no space.
 */

import { useState } from "react";
import { accountInsights } from "../../lib/dashboardHome";
import type { PropertyRecord } from "../../lib/propertyRecords";
import { ROLE_LABEL, placeWidgets, visibleWidgets, type HomeWidgetKey, type WorkspaceRole } from "../../lib/workspacePrefs";
import { useConnectedProperty } from "./AssumptionsContext";
import ConnectPropertyCard, { focusAddressForm } from "./ConnectPropertyCard";
import { Attention, FirstRun, Market, Opportunities, Research } from "./home/AccountWidgets";
import ContinueStrip from "./home/ContinueStrip";
import CustomizePanel from "./home/CustomizePanel";
import FollowUps from "./home/FollowUps";
import { Clients, Renovation, Reports } from "./home/WorkWidgets";
import { Reveal } from "./motion";
import PortfolioPanel from "./PortfolioPanel";
import PropertyCards, { type OpenRecord } from "./PropertyCards";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { ErrorState, Skeleton, SkeletonShape } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { PrimaryButton, SectionHeader, TextAction } from "./ui";
import UpdatesPanel from "./UpdatesPanel";
import { useAlertsSource, useNotificationsSource } from "./usePropertyData";
import { useWorkspace } from "./workspace/WorkspaceProvider";
import type { PanelProps, TabKey } from "./PremiumDashboard";

const SHOWN_PROPERTIES = 6;
/** What the first screen still offers before there is a property to show. */
const FIRST_RUN_WIDGETS: readonly HomeWidgetKey[] = ["renovation", "followUps"];

const HEADING: Record<WorkspaceRole, { title: string; description: string }> = {
  owner: { title: "Your properties today", description: "What they are worth, what has changed and what to do next." },
  agency: { title: "Your client work today", description: "Every client\u2019s properties, what is waiting and what to follow up." },
};

function RoleSwitch() {
  const { prefs, updatePrefs } = useWorkspace();
  return (
    <div role="radiogroup" aria-label="Dashboard for" onKeyDown={handleRadioKeys} className="flex p-0.5" style={{ border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
      {(Object.keys(ROLE_LABEL) as WorkspaceRole[]).map((role, index) => {
        const isOn = prefs.role === role;
        return (
          <button key={role} type="button" role="radio" aria-checked={isOn} tabIndex={radioTabIndex(isOn, index, true)} onClick={() => updatePrefs((current) => ({ ...current, role }))} className="ws-quick px-3 h-8" style={{ ...TYPE.caption, fontWeight: isOn ? 600 : 450, color: isOn ? COLORS.ink : COLORS.inkMuted, backgroundColor: isOn ? COLORS.raised : undefined, borderRadius: "var(--ws-radius)" }}>
            {ROLE_LABEL[role]}
          </button>
        );
      })}
    </div>
  );
}

/** The open property first, then the most recently valued. */
function leading(records: readonly PropertyRecord[]): PropertyRecord[] {
  return [...records]
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || (b.valuedAt ?? "").localeCompare(a.valuedAt ?? "") || (b.value ?? 0) - (a.value ?? 0))
    .slice(0, SHOWN_PROPERTIES);
}

function Properties({ onNavigate, onOpen }: Pick<PanelProps, "onNavigate"> & { onOpen: OpenRecord }) {
  const { records } = useWorkspace();
  return (
    <section aria-labelledby="properties-title">
      <SectionHeader
        id="properties-title"
        eyebrow="Properties"
        title="Your portfolio"
        action={<TextAction onClick={() => onNavigate("properties")}>{records.length > SHOWN_PROPERTIES ? `See all ${records.length}` : "Search and manage"}</TextAction>}
      />
      <PropertyCards records={leading(records)} onOpen={onOpen} />
    </section>
  );
}

export default function DashboardHome({ onNavigate }: PanelProps) {
  const connectedProperty = useConnectedProperty();
  const { prefs, records, portfolio, isLoading, isAccountUnavailable, refresh, openRecord } = useWorkspace();
  const alerts = useAlertsSource();
  const updates = useNotificationsSource({ limit: 20 });
  const [isCustomizing, setIsCustomizing] = useState(false);

  const isFirstRun = !isLoading && records.length === 0;
  const openView: OpenRecord = (record, view) => {
    openRecord(record.id);
    onNavigate(view);
  };
  const openById = (id: string) => {
    openRecord(id);
    onNavigate("overview");
  };
  // A null id (a mortgage-rate alert) keeps whichever property is open.
  const openUpdate = (id: string | null, view: TabKey) => {
    if (id !== null && !records.some((record) => record.id === id && record.isActive)) openRecord(id);
    onNavigate(view);
  };
  const exploreSample = () => {
    openRecord(null);
    onNavigate("overview");
  };
  const addProperty = () => {
    onNavigate("properties");
    focusAddressForm();
  };

  const hasUpdates = updates.source !== "none" || updates.isLoading || Boolean(updates.error) || records.length > 0;
  const canShow = (key: HomeWidgetKey) => (key === "portfolio" ? portfolio !== null && portfolio.properties.length > 0 : key === "updates" ? hasUpdates : true);
  const visible = visibleWidgets(prefs.layouts[prefs.role]).filter(canShow);
  const placed = placeWidgets(isFirstRun ? FIRST_RUN_WIDGETS : visible);

  const renderWidget = (key: HomeWidgetKey) => {
    switch (key) {
      case "portfolio": return portfolio && <PortfolioPanel portfolio={portfolio} />;
      case "properties": return <Properties onNavigate={onNavigate} onOpen={openView} />;
      case "clients": return <Clients onNavigate={onNavigate} />;
      case "attention": return <Attention insights={accountInsights(records, alerts.source === "live" ? alerts.data ?? [] : [])} onNavigate={onNavigate} />;
      case "followUps": return <FollowUps onOpenProperty={openById} />;
      case "updates": return <UpdatesPanel onOpen={openUpdate} />;
      case "opportunities": return <Opportunities records={records} onOpen={openById} onCompare={() => onNavigate(records.some((record) => record.status === "own") ? "properties" : "compare")} />;
      case "renovation": return <Renovation onNavigate={onNavigate} />;
      case "research": return <Research onNavigate={onNavigate} hasProperty={connectedProperty.propertyId !== null} />;
      case "market": return <Market onNavigate={onNavigate} isSynced={connectedProperty.property?.data_sync_status === "synced"} />;
      case "reports": return <Reports onNavigate={onNavigate} />;
    }
  };

  return (
    <div className={SPACE.view}>
      <div>
        <SectionHeader className="" level="view" title={HEADING[prefs.role].title} description={HEADING[prefs.role].description} />
        <div className="no-print mt-6 flex flex-wrap items-center gap-3">
          <RoleSwitch />
          {!isFirstRun && !isLoading && (
            <>
              <button type="button" aria-expanded={isCustomizing} onClick={() => setIsCustomizing(!isCustomizing)} className="ws-quick inline-flex items-center gap-2 px-3 h-9" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.inkMuted, borderRadius: "var(--ws-radius)" }}>Customize</button>
              <span className="flex-1" />
              <PrimaryButton size="sm" onClick={addProperty}>Add a property</PrimaryButton>
            </>
          )}
        </div>
        {isCustomizing && !isFirstRun && <div className="mt-5"><CustomizePanel onClose={() => setIsCustomizing(false)} /></div>}
      </div>

      {isAccountUnavailable && <ErrorState message="The properties saved to your account could not be loaded right now." onRetry={refresh} />}
      {isLoading ? (
        <Skeleton label="Loading your properties">
          <SkeletonShape variant="strip" columns={4} />
          <SkeletonShape variant="table" rows={3} columns={5} />
        </Skeleton>
      ) : (
        <>
          {isFirstRun && <FirstRun onExplore={exploreSample} onUseOwnFigures={() => onNavigate("properties")}><ConnectPropertyCard connectedProperty={connectedProperty} /></FirstRun>}
          {placed.length === 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Every section is hidden. Choose Customize to bring some back.</p>}
          {!isFirstRun && <ContinueStrip onNavigate={onNavigate} />}
          <div className="grid lg:grid-cols-2 gap-x-14 gap-y-14">
            {placed.map(({ key, isWide }) => (
              <Reveal key={key} className={`min-w-0 ${isWide ? "lg:col-span-2" : ""}`}>{renderWidget(key)}</Reveal>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
