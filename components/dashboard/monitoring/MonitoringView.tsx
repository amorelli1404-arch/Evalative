"use client";

/**
 * components/dashboard/monitoring/MonitoringView.tsx
 *
 * What has changed on the clients' properties: the updates first, then how
 * each property's figures moved and how old they are. Nothing here runs by
 * itself: a synced property's valuation is compared when it syncs or the
 * workspace is opened, and a property kept in this browser follows the
 * prices the agent saves. The copy says so.
 */

import { useEffect, useRef, useState } from "react";
import { watchesFor } from "../../../lib/monitoring";
import { primaryFirst } from "../../../lib/profile";
import AccountNotice from "../AccountNotice";
import { Card, SecondaryButton } from "../cards";
import type { PanelProps, TabKey } from "../PremiumDashboard";
import { EmptyState, Skeleton, SkeletonShape } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, SectionHeader } from "../ui";
import UpdatesPanel from "../UpdatesPanel";
import { useProfile } from "../workspace/ProfileProvider";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ActivityList from "./ActivityList";
import AllHomes from "./AllHomes";
import PeriodSummary from "./PeriodSummary";
import SourceFreshness from "./SourceFreshness";
import { useMonitoringData, type HomeMonitor } from "./useMonitoringData";
import ValueOverTime from "./ValueOverTime";
import WatchSettings from "./WatchSettings";

function HomeSelect({ homes, value, onChange }: { homes: readonly HomeMonitor[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="block min-w-0 max-w-full">
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Show property</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="ws-input h-11 px-3 border w-full sm:w-72 max-w-full" style={{ ...INPUT_STYLE, ...TYPE.body }}>
        {homes.map((home) => <option key={home.id} value={home.id}>{home.client ? `${home.title} (${home.client})` : home.title}</option>)}
      </select>
    </label>
  );
}

/** The property picked here; otherwise the open one, then the primary one. Opening another drops the pick. */
function useShownHome(homes: HomeMonitor[]) {
  const { id: openId } = useOpenProperty();
  const { profile } = useProfile();
  const [pickedId, setPickedId] = useState<string | null>(null);
  useEffect(() => {
    if (openId !== null) setPickedId(null);
  }, [openId]);
  const ordered = primaryFirst(homes, profile.primaryPropertyId);
  const shown = ordered.find((home) => home.id === pickedId) ?? ordered.find((home) => home.id === openId) ?? ordered[0];
  return { ordered, shown, pick: setPickedId };
}

function NoHomes({ onNavigate, onAnalyze }: Pick<PanelProps, "onNavigate" | "onAnalyze">) {
  const { isLoading, openRecord } = useWorkspace();
  if (isLoading) return <Skeleton label="Loading your properties" variant="rows" rows={4} />;
  return (
    <div className={SPACE.block}>
      <AccountNotice onExploreSample={() => { openRecord(null); onNavigate("overview"); }} />
      <EmptyState title="No properties to follow yet" action={<PrimaryButton size="sm" onClick={() => (onAnalyze ? onAnalyze() : onNavigate("properties"))}>Analyze a property</PrimaryButton>}>
        Add a client's property. This page then shows its value, how that changed and how old the figures are. Sample properties are not followed.
      </EmptyState>
    </div>
  );
}

function AlertsNote({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { canConnect } = useWorkspace();
  return (
    <Card
      titleId="alerts-note-title"
      title="Alerts"
      description={canConnect
        ? "Alerts on value, rent or mortgage rates belong to your account. They are not checked while the server cannot be reached, and no emails or push notifications are sent."
        : "Alerts on value, rent or mortgage rates belong to an account, so the ones shown here are examples."}
      action={<SecondaryButton onClick={() => onNavigate("alerts")}>Go to alerts</SecondaryButton>}
    />
  );
}

export default function MonitoringView({ onNavigate, onAnalyze }: PanelProps) {
  const { records, openRecord } = useWorkspace();
  const { homes, now, toggle } = useMonitoringData();
  const { ordered, shown, pick } = useShownHome(homes);
  const homeRef = useRef<HTMLElement>(null);

  const openAt = (id: string | null, view: TabKey) => {
    // A null id (a mortgage-rate alert) keeps whichever property is open.
    if (id !== null && !records.some((record) => record.id === id && record.isActive)) openRecord(id);
    onNavigate(view);
  };
  const openView = (home: HomeMonitor, view: TabKey) => openAt(home.id, view);
  const pickFromTable = (id: string) => {
    pick(id);
    homeRef.current?.focus({ preventScroll: true });
    homeRef.current?.scrollIntoView({ block: "start" });
  };
  const isAllHidden = shown !== undefined && watchesFor(shown.record.status).every((key) => shown.hidden.includes(key));

  return (
    <div className={SPACE.block}>
      <SectionHeader
        level="view"
        className=""
        eyebrow="Deal Analyzer"
        title="What has changed"
        description="Changes on your clients' properties. Valuations are compared when a property updates or you open the workspace. Properties with typed-in figures follow the prices you save. Nothing is checked in the background."
      />
      <UpdatesPanel onOpen={openAt} />
      {shown === undefined ? (
        <NoHomes onNavigate={onNavigate} onAnalyze={onAnalyze} />
      ) : now === null ? (
        <Skeleton label="Loading your properties"><SkeletonShape variant="strip" /><SkeletonShape variant="rows" rows={4} /></Skeleton>
      ) : (
        <>
          <AccountNotice onExploreSample={() => { openRecord(null); onNavigate("overview"); }} />
          <section ref={homeRef} tabIndex={-1} aria-labelledby="monitored-home-title" className={`ws-anchor ${SPACE.stack}`} style={{ outline: "none" }}>
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <SectionHeader id="monitored-home-title" className="min-w-0" title={shown.title} description={[shown.client && `Client: ${shown.client}`, shown.record.locality].filter(Boolean).join(" · ") || undefined} />
              {ordered.length > 1 && <HomeSelect homes={ordered} value={shown.id} onChange={pick} />}
            </div>
            {isAllHidden && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>You turned everything off for this property. Turn something on below to see it again.</p>}
            {!shown.hidden.includes("value") && <ValueOverTime home={shown} onEnterPrice={() => openView(shown, "financial")} />}
            {!isAllHidden && (
              <div className="grid lg:grid-cols-2 items-start gap-4">
                <SourceFreshness home={shown} now={now} onOpenHome={() => openRecord(shown.id)} />
                <ActivityList key={shown.id} events={shown.events} onOpen={(view) => openView(shown, view)} />
              </div>
            )}
            <WatchSettings home={shown} onToggle={(key) => toggle(shown.id, key)} />
          </section>
          <PeriodSummary homes={homes} now={now} />
          <AllHomes homes={ordered} shownId={shown.id} now={now} onSelect={pickFromTable} />
        </>
      )}
      <AlertsNote onNavigate={onNavigate} />
    </div>
  );
}
