"use client";

/**
 * components/dashboard/monitoring/MonitoringView.tsx
 *
 * How each home's figures have changed and how old they are. Nothing here
 * runs by itself: a synced home's valuation is compared when it syncs or the
 * workspace is opened, and a home kept in this browser follows the prices
 * the user saves. The copy says so.
 */

import { useEffect, useRef, useState } from "react";
import { watchesFor } from "../../../lib/monitoring";
import { primaryFirst } from "../../../lib/profile";
import { Reveal } from "../motion";
import type { PanelProps, TabKey } from "../PremiumDashboard";
import { EmptyState, ErrorState, Skeleton, SkeletonShape, UnavailableState } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, SectionHeader, TextAction } from "../ui";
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
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Show home</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="ws-input h-10 px-2.5 border w-full sm:w-72 max-w-full" style={{ ...INPUT_STYLE, ...TYPE.body }}>
        {homes.map((home) => <option key={home.id} value={home.id}>{home.title}</option>)}
      </select>
    </label>
  );
}

/** The home picked here; otherwise the open one, then the user's primary one. Opening another home drops the pick. */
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

function NoHomes({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { isLoading, isAccountUnavailable, refresh } = useWorkspace();
  if (isLoading) return <Skeleton label="Loading your homes" variant="rows" rows={4} />;
  return (
    <div className={SPACE.block}>
      {isAccountUnavailable && <ErrorState message="The homes in your account could not be read right now." onRetry={refresh} />}
      <EmptyState title="Your homes will be tracked here" action={<PrimaryButton size="sm" onClick={() => onNavigate("properties")}>Add a home</PrimaryButton>}>
        Save a home first. Its value, how that changed and how old the figures are will then be shown here. The sample property is not tracked.
      </EmptyState>
    </div>
  );
}

function AlertsNote({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  return (
    <section aria-labelledby="alerts-note-title">
      <SectionHeader
        id="alerts-note-title"
        level="sub"
        className="mb-3"
        title="Alerts"
        description="Alerts on value, rent or mortgage rates belong to your account and need the server. They are not evaluated while it cannot be reached, and no emails or push notifications are sent."
      />
      <TextAction onClick={() => onNavigate("alerts")}>Go to your alerts</TextAction>
    </section>
  );
}

export default function MonitoringView({ onNavigate }: PanelProps) {
  const { openRecord, isAccountUnavailable } = useWorkspace();
  const { homes, now, toggle } = useMonitoringData();
  const { ordered, shown, pick } = useShownHome(homes);
  const homeRef = useRef<HTMLElement>(null);

  const openView = (home: HomeMonitor, view: TabKey) => {
    if (!home.record.isActive) openRecord(home.id);
    onNavigate(view);
  };
  const pickFromTable = (id: string) => {
    pick(id);
    homeRef.current?.focus({ preventScroll: true });
    homeRef.current?.scrollIntoView({ block: "start" });
  };
  const isAllHidden = shown !== undefined && watchesFor(shown.record.status).every((key) => shown.hidden.includes(key));

  return (
    <div className={SPACE.view}>
      <SectionHeader
        level="view"
        className="max-w-3xl"
        eyebrow="Monitoring"
        title="What has changed, and how current is it?"
        description="Valuations of synced homes are compared when the home syncs or you open the workspace. Homes kept in this browser follow the prices you save. Nothing is checked in the background."
      />
      {shown === undefined ? (
        <NoHomes onNavigate={onNavigate} />
      ) : now === null ? (
        <Skeleton label="Loading your homes"><SkeletonShape variant="strip" /><SkeletonShape variant="rows" rows={4} /></Skeleton>
      ) : (
        <>
          {isAccountUnavailable && <UnavailableState what="Homes in your account">They could not be read right now. Homes kept in this browser are shown below.</UnavailableState>}
          <section ref={homeRef} tabIndex={-1} aria-labelledby="monitored-home-title" className={`ws-anchor ${SPACE.block}`} style={{ outline: "none" }}>
            <SectionHeader
              id="monitored-home-title"
              className=""
              eyebrow={shown.record.locality || undefined}
              title={shown.title}
              action={ordered.length > 1 ? <HomeSelect homes={ordered} value={shown.id} onChange={pick} /> : undefined}
            />
            {isAllHidden && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>You turned everything off for this home. Turn something on below to see it again.</p>}
            {!shown.hidden.includes("value") && <ValueOverTime home={shown} onEnterPrice={() => openView(shown, "financial")} />}
            {!isAllHidden && (
              <div className="grid lg:grid-cols-2 gap-10 lg:gap-14">
                <SourceFreshness home={shown} now={now} onOpenHome={() => openRecord(shown.id)} />
                <ActivityList key={shown.id} events={shown.events} onOpen={(view) => openView(shown, view)} />
              </div>
            )}
            <WatchSettings home={shown} onToggle={(key) => toggle(shown.id, key)} />
          </section>
          <Reveal><PeriodSummary homes={homes} now={now} /></Reveal>
          <Reveal><AllHomes homes={ordered} shownId={shown.id} now={now} onSelect={pickFromTable} /></Reveal>
        </>
      )}
      <AlertsNote onNavigate={onNavigate} />
    </div>
  );
}
