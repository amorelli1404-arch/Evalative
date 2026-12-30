"use client";

/**
 * components/dashboard/today/TodayView.tsx
 *
 * The Dashboard: for an owner the leads nobody has answered, then the three
 * questions of the day with how much waits for each, then what
 * changed in the agency's market, the first of its opportunities, the other
 * valuations worked on last beside what is due today, the pipeline in one
 * row, and for an owner the agency's month. While there are no market records,
 * a short way in takes the market's place. The one main button starts a
 * valuation.
 */

import { WHO_SEES } from "../../../lib/agency/workScope";
import { settingsOf } from "../../../lib/opportunitySettings";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import KeptWhere from "../agency/KeptWhere";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { clientRows } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { areasOf } from "../../../lib/marketRecords";
import { marketSnapshot, shownMarket } from "../../../lib/marketSnapshot";
import AccountNotice from "../AccountNotice";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import PeopleFilter from "../agency/PeopleFilter";
import { useTypicalDays } from "../agency/useListingMarket";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { useConnectedProperty } from "../AssumptionsContext";
import type { PanelProps } from "../PremiumDashboard";
import { ErrorState, LoadingState, Skeleton, SkeletonShape } from "../states";
import { COLORS, TYPE } from "../theme";
import { SecondaryButton } from "../cards";
import { useFollowUps } from "../home/useFollowUps";
import { useMyId, useOpportunities } from "../opportunities/useOpportunities";
import { SourceNote } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ReadyReviews from "../agencyAssistant/ReadyReviews";
import AgencyHeader from "./AgencyHeader";
import Appointments, { showAppointments } from "./Appointments";
import { homeOpportunities } from "./homeOpportunities";
import LatestValuations from "./LatestValuations";
import ListingPipeline from "./ListingPipeline";
import MarketSnapshot from "./MarketSnapshot";
import MonthSummary from "./MonthSummary";
import NobodysWork from "./NobodysWork";
import SetupPath from "./SetupPath";
import ThreeQuestions from "./ThreeQuestions";
import TodayList from "./TodayList";
import TopOpportunities from "./TopOpportunities";
import UnansweredLeads from "./UnansweredLeads";
import { useTodayActions } from "./useTodayActions";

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
      <SkeletonShape variant="strip" columns={4} />
      <SkeletonShape variant="rows" rows={4} />
    </Skeleton>
  );
}

function TodayContent({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { clients, listings, valuations, marketRecords, isSample, marketChoice, setMarketChoice, opportunitySettings } = useAgency();
  const { staleAfterDays } = settingsOf(opportunitySettings);
  const { records, recordOf } = useAgencyProperties();
  const { typicalOf } = useTypicalDays(listings, records);
  const actions = useTodayActions(onNavigate);
  const { state } = useAgencyAccount();
  const isOwner = isSample || state?.role === "owner";
  const canSetUpAgency = state !== null && state.agency === null && state.invitations_for_you.length === 0;
  const market = shownMarket(marketRecords, marketChoice, today);
  const followUps = useFollowUps();
  const myId = useMyId();
  const { items } = useOpportunities(today);
  const opportunities = homeOpportunities(items, myId);
  const { isShown } = usePeopleChoice();
  // Of the people chosen: the lists of work below and the appointments counted above them. The market, the leads and the agency's month stay whole.
  const theirClients = clients.filter(({ id }) => isShown("client", id));
  const theirListings = listings.filter(({ id }) => isShown("listing", id));
  // An empty workspace shows the way in and nothing else.
  const hasWork = market !== null || clients.length + listings.length + valuations.length + followUps.items.length > 0;
  return (
    <>
      {/* Somebody is waiting, whatever else there is to show. */}
      <UnansweredLeads onNavigate={onNavigate} />
      {hasWork && <ThreeQuestions items={items} theirListings={theirListings} today={today} isOwner={isOwner} onOpenListing={actions.openListing} onOpenAppointments={showAppointments} onNavigate={onNavigate} />}
      <ReadyReviews today={today} onNavigate={onNavigate} />
      {/* A phone has no sidebar, and its bars have no room for one more. */}
      <SecondaryButton size="md" className="no-print lg:hidden" onClick={() => onNavigate("assistant")}>Ask the Assistant</SecondaryButton>
      {market === null
        ? <SetupPath counts={{ marketRecords: marketRecords.length, listings: listings.length, valuations: valuations.length }} actions={actions} />
        : <MarketSnapshot snapshot={marketSnapshot(marketRecords, market.area, market.months, today)} isSample={isSample} onPeriod={(months) => setMarketChoice({ area: market.area, months })} onOpenMarket={actions.openMarket} />}
      {hasWork && (
        <>
          <TopOpportunities opportunities={opportunities} myId={myId} onNavigate={onNavigate} />
          <NobodysWork actions={actions} />
          <PeopleFilter />
          <Appointments listings={theirListings} today={today} actions={actions} />
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <LatestValuations valuations={valuations.filter(({ id }) => isShown("valuation", id))} hasAny={valuations.length > 0} leftOut={opportunities.valuationIds} clients={clients} today={today} isSample={isSample} actions={actions} />
            <TodayList rows={clientRows(theirClients, records, today)} clients={clients} listings={theirListings} valuations={valuations} recordOf={recordOf} typicalOf={typicalOf} staleAfterDays={staleAfterDays} today={today} isSample={isSample} actions={actions} />
          </div>
          <ListingPipeline listings={theirListings} hasAny={listings.length > 0} isSample={isSample} onOpenListings={actions.openListings} />
          {isOwner && <MonthSummary listings={listings} valuations={valuations} today={today} isSample={isSample} onOpenProfit={() => onNavigate("profit")} actions={actions} onOpenPerformance={() => onNavigate("performance")} />}
        </>
      )}
      <SourceNote><KeptWhere shared="Clients, listings, valuations and follow-ups are kept with your agency, and shared with your team." apart={(scope) => <>Clients, listings, valuations and follow-ups are kept with your agency. {WHO_SEES[scope]}</>} here="Clients, listings, valuations and follow-ups are kept in this browser only: not backed up, and not visible on another device or to a colleague." />{canSetUpAgency && " Set up your agency's workspace in Settings to keep them there and share them with your team."}</SourceNote>
    </>
  );
}

export default function TodayView({ onNavigate }: PanelProps) {
  const { isReady, marketRecords, marketChoice, setMarketChoice } = useAgency();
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

  const market = now === null || !isReady ? null : shownMarket(marketRecords, marketChoice, localDay(now));

  return (
    <div className="flex flex-col gap-5">
      <AgencyHeader now={now} choice={market && { areas: areasOf(marketRecords), area: market.area, onChoose: (area) => setMarketChoice({ ...marketChoice, area }) }} onNewValuation={newValuation} />
      {/* Only while the property just added is the one open: opening another leaves it behind. */}
      {addedId !== null && addedId === propertyId && <AddedHome isQuiet onClosed={setNotice} />}
      <p ref={noticeRef} role="status" tabIndex={-1} className={notice === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{notice}</p>
      <AccountNotice onExploreSample={exploreSample} />
      {now === null || !isReady ? <WaitingForAccount /> : <TodayContent today={localDay(now)} onNavigate={onNavigate} />}
    </div>
  );
}
