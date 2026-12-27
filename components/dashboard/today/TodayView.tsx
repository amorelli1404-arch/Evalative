"use client";

/**
 * components/dashboard/today/TodayView.tsx
 *
 * The Dashboard, the first screen of the agent's day: what needs attention,
 * the valuations in progress, the listing pipeline, and the clients and
 * properties worked on last. The one main button starts a valuation. In the public demo the clients and
 * listings are made up, and every part that shows them says so.
 */

import KeptWhere from "../agency/KeptWhere";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { clientRows } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import AccountNotice from "../AccountNotice";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useTypicalDays } from "../agency/useListingMarket";
import { useConnectedProperty } from "../AssumptionsContext";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, ErrorState, LoadingState, Skeleton, SkeletonShape } from "../states";
import { COLORS, TYPE } from "../theme";
import { SourceNote, TextAction } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import Attention from "./Attention";
import ListingPipeline from "./ListingPipeline";
import RecentWork from "./RecentWork";
import SetupChecklist from "./SetupChecklist";
import TodayHeader from "./TodayHeader";
import { useTodayActions } from "./useTodayActions";
import ValuationsInProgress from "./ValuationsInProgress";

// Only wanted right after an address was looked up.
const AddedHome = dynamic(() => import("../addhome/AddedHome"), { loading: () => <LoadingState label="Loading the property" /> });

/** Long enough for a slow connection. After it, waiting is the wrong word. */
const ACCOUNT_WAIT_MS = 8000;

/** The time in this browser, read again when the page comes back into view: a tab is often left open overnight. */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const read = () => setNow(new Date());
    const onReturn = () => { if (!document.hidden) read(); };
    read();
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, []);
  return now;
}

/** Until sign-in has said whose records to read. */
function WaitingForAccount() {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLate(true), ACCOUNT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (isLate) {
    return (
      <ErrorState message="Your clients and listings could not be opened." onRetry={() => window.location.reload()}>
        Sign-in did not answer, so this page cannot tell whose records to show. Nothing is lost. Check your connection, or an ad blocker, and try again.
      </ErrorState>
    );
  }
  return (
    <Skeleton label="Loading your clients and listings">
      <SkeletonShape variant="rows" rows={4} />
      <SkeletonShape variant="strip" columns={6} />
    </Skeleton>
  );
}

function TodayContent({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { clients, listings, valuations, isSample } = useAgency();
  const { records, ownRecords, recordOf } = useAgencyProperties();
  const { typicalOf, isLoading: isLoadingTypical } = useTypicalDays(listings, records);
  const actions = useTodayActions(onNavigate);
  const rows = clientRows(clients, records, today);
  return (
    <>
      {isSample && (
        <DemoNotice action={<TextAction className="no-print" onClick={actions.openClients}>Go to Clients</TextAction>}>
          These clients, listings, valuations and properties are made up. They make way for your own once you add a client.
        </DemoNotice>
      )}
      <SetupChecklist actions={actions} onNavigate={onNavigate} />
      <Attention rows={rows} clients={clients} listings={listings} recordOf={recordOf} typicalOf={typicalOf} today={today} ownRecords={ownRecords} isSample={isSample} isLoadingTypical={isLoadingTypical} actions={actions} />
      <ValuationsInProgress valuations={valuations} clients={clients} isSample={isSample} actions={actions} />
      <ListingPipeline listings={listings} isSample={isSample} onOpenListings={actions.openListings} />
      <RecentWork rows={rows} clients={clients} records={records} ownRecords={ownRecords} isSample={isSample} actions={actions} />
      <SourceNote><KeptWhere shared="Clients, listings, valuations and follow-ups are kept with your agency, and shared with your team." here="Clients, listings, valuations and follow-ups are kept in this browser only: not backed up, and not visible on another device or to a colleague." /></SourceNote>
    </>
  );
}

export default function TodayView({ onNavigate, onAnalyze }: PanelProps) {
  const { isReady } = useAgency();
  const { name } = useProfile();
  const { openRecord } = useWorkspace();
  const { addedId, propertyId } = useConnectedProperty();
  const { newValuation } = useTodayActions(onNavigate);
  const now = useNow();
  const [notice, setNotice] = useState("");
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // What closed the added property's form went with it, so the focus moves to what happened.
  useEffect(() => {
    if (notice !== "") noticeRef.current?.focus();
  }, [notice]);

  const exploreSample = () => {
    openRecord(null);
    onNavigate("overview");
  };

  return (
    <div className="flex flex-col gap-5">
      <TodayHeader now={now} name={name} onNewValuation={newValuation} onAnalyze={onAnalyze ?? (() => onNavigate("properties"))} />
      {/* Only while the property just added is the one open: opening another leaves it behind. */}
      {addedId !== null && addedId === propertyId && <AddedHome isQuiet onClosed={setNotice} />}
      <p ref={noticeRef} role="status" tabIndex={-1} className={notice === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{notice}</p>
      <AccountNotice onExploreSample={exploreSample} />
      {now === null || !isReady ? <WaitingForAccount /> : <TodayContent today={localDay(now)} onNavigate={onNavigate} />}
    </div>
  );
}
