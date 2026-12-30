"use client";

/**
 * components/dashboard/leads/LeadsView.tsx
 *
 * Leads: the people who wrote to the agency and wait for an answer. An agent
 * sees their own and those open to anyone; an owner sees all of them, who has
 * been slow, and what was held as spam. Where work is kept apart, an agent
 * also sees the leads of their clients, and a manager those of their team. The
 * service hands them out and passes them on (lib/api/leads.ts); this page only
 * asks and shows.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { useAccountService } from "../../../lib/api/accountService";
import { ApiError } from "../../../lib/api/client";
import { useLeads, type TimedLeadList } from "../../../lib/api/hooks";
import type { Lead } from "../../../lib/api/leads";
import { agentLeads, isUnanswered, momentText, timeLeft } from "../../../lib/leads";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card, Notice, SecondaryButton } from "../cards";
import DownloadCsv from "../DownloadCsv";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, EmptyState, ErrorState, LoadingState, UnavailableState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader } from "../ui";
import LeadDetail from "./LeadDetail";
import LeadHistory from "./LeadHistory";
import LeadRow, { RecordButton, TakeButton, TimeLeftText, leadButtonId } from "./LeadRow";
import TellMeByEmail from "./TellMeByEmail";
import OwnerSummary, { UnansweredTable } from "./OwnerSummary";
import { useLeadAccount, useLeadChange, useServiceNow, type LeadAccount, type RunLeadChange } from "./useLeadDesk";

const NOT_FOUND = 404;

function Header({ action }: { action?: ReactNode }) {
  return <SectionHeader level="view" className="" title="Leads" action={action} description="People who wrote to your agency. Each one goes to one agent, and to the next if nobody answers in time." />;
}

function LeadsOff({ isOwner, onSetUp }: { isOwner: boolean; onSetUp: () => void }) {
  return (
    <Card>
      {isOwner
        ? <EmptyState title="Leads are switched off" action={<PrimaryButton onClick={onSetUp}>Set up leads</PrimaryButton>}>Put a form on your website, choose who gets each lead, and set how long they have to answer.</EmptyState>
        : <EmptyState title="Leads are switched off">An owner of your agency can switch them on in Settings.</EmptyState>}
    </Card>
  );
}

interface ListProps {
  leads: readonly Lead[];
  now: number;
  busyId: string | null;
  onOpen: (leadId: string) => void;
  onRecord: (leadId: string) => void;
  onTake: (lead: Lead) => void;
}

/** The leads with somebody else that this person never had, where work is kept apart. */
const WITH_OTHERS = {
  team: { title: "Your team", description: "These are with your team, or from your team's clients." },
  own: { title: "From your clients", description: "Your clients wrote these, and a colleague has them now." },
} as const;

function AgentLists({ leads, now, busyId, onOpen, onRecord, onTake, account }: ListProps & { account: LeadAccount }) {
  const { yours, forAnyone, passedOn: withOthers } = agentLeads(leads);
  const hadIt = (lead: Lead) => !account.isApart || lead.held_by.some(({ id }) => id === account.myId);
  const passedOn = withOthers.filter(hadIt);
  const neverMine = withOthers.filter((lead) => !hadIt(lead));
  const words = WITH_OTHERS[account.managedTeam === undefined ? "own" : "team"];
  const withWhom = (lead: Lead) => (lead.holder?.name ? `With ${lead.holder.name}` : lead.holder === null && account.isApart ? "Nobody has it yet" : "With a colleague");
  return (
    <>
      <Card headingLevel={3} titleId="leads-yours" title="Yours">
        {yours.length === 0
          ? <EmptyState title="No lead is waiting for you">A new one appears here, and the bell tells you.</EmptyState>
          : <ul>{yours.map((lead) => <LeadRow key={lead.id} lead={lead} onOpen={onOpen} action={<RecordButton lead={lead} onRecord={onRecord} />}><TimeLeftText dueAt={lead.due_at} now={now} /></LeadRow>)}</ul>}
      </Card>
      {forAnyone.length > 0 && (
        <Card headingLevel={3} titleId="leads-anyone" title="Waiting for anyone" description="Nobody has these. The first to take one gets it.">
          <ul>{forAnyone.map((lead) => <LeadRow key={lead.id} lead={lead} onOpen={onOpen} action={<TakeButton lead={lead} isBusy={busyId === lead.id} onTake={onTake} />}>Since {momentText(lead.created_at)}</LeadRow>)}</ul>
        </Card>
      )}
      {passedOn.length > 0 && (
        <Card headingLevel={3} titleId="leads-passed" title="Passed on" description="You had these, and they are with a colleague now.">
          <ul>{passedOn.map((lead) => <LeadRow key={lead.id} lead={lead} onOpen={onOpen}>{withWhom(lead)}</LeadRow>)}</ul>
        </Card>
      )}
      {neverMine.length > 0 && (
        <Card headingLevel={3} titleId="leads-others" title={words.title} description={words.description}>
          <ul>{neverMine.map((lead) => <LeadRow key={lead.id} lead={lead} onOpen={onOpen}>{withWhom(lead)} <TimeLeftText dueAt={lead.due_at} now={now} /></LeadRow>)}</ul>
        </Card>
      )}
    </>
  );
}

/** Read out when it changes, which is once a minute at most, and only for a lead of one's own that is nearly passed on. */
function UrgentNote({ leads, now }: { leads: readonly Lead[]; now: number }) {
  const urgent = leads.filter((lead) => lead.is_yours && isUnanswered(lead)).flatMap((lead) => {
    const left = timeLeft(lead.due_at, now);
    return left?.isUrgent ? [`${lead.name}: ${left.text}.`] : [];
  });
  return <p role="status" className="sr-only">{urgent.join(" ")}</p>;
}

type Navigate = Pick<PanelProps, "onNavigate">;

interface ChosenLeadProps extends Navigate {
  leadId: string;
  list: TimedLeadList;
  now: number;
  account: LeadAccount;
  agencyId: string;
  run: RunLeadChange;
  isRecording: boolean;
  busyId: string | null;
  onTake: (lead: Lead) => void;
  say: (text: string) => void;
  onBack: () => void;
  onDeleted: (text: string) => void;
}

function ChosenLead({ leadId, list, now, account, agencyId, run, isRecording, busyId, onTake, say, onBack, onDeleted, onNavigate }: ChosenLeadProps) {
  const { setChosenId, setChosenListingId } = useAgency();
  // A lead that was answered or passed on is not among the open ones, and a notification can lead to it.
  const every = useLeads(agencyId, "all");
  // Each list ends at a number of leads, so an older one is looked for in the list its row stands in.
  const answered = useLeads(agencyId, "answered");
  const spam = useLeads(account.isOwner ? agencyId : null, "spam");
  const isOpen = list.leads.some(({ id }) => id === leadId);
  const { refresh } = every;
  // It left the open ones while it was on the screen: somebody answered it or has it now.
  useEffect(() => {
    if (!isOpen) void refresh();
  }, [isOpen, refresh]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lead = [...list.leads, ...[every, answered, spam].flatMap((one) => one.list?.leads ?? [])].find(({ id }) => id === leadId) ?? null;
  const isHere = lead !== null;
  // The form takes the focus itself when it is what was asked for.
  const isFormFirst = useRef(isRecording);
  useEffect(() => {
    if (isHere && !isFormFirst.current) headingRef.current?.focus();
  }, [isHere]);

  if (lead !== null) {
    return (
      <LeadDetail
        lead={lead} now={now} account={account} run={run} headingRef={headingRef} isRecording={isRecording} isTaking={busyId === lead.id}
        onTake={onTake} onDone={say} onBack={onBack} onDeleted={onDeleted}
        onOpenClient={(id) => { setChosenId(id); onNavigate("clients"); }}
        onOpenListing={(id) => { setChosenListingId(id); onNavigate("listings"); }}
      />
    );
  }
  if (every.isLoading || answered.isLoading || spam.isLoading) return <LoadingState label="Loading the lead" />;
  const allLeads = <SecondaryButton size="md" onClick={onBack}>All leads</SecondaryButton>;
  if (every.list === undefined && every.error !== undefined) return <ErrorState message="The lead could not be loaded." onRetry={() => void every.refresh()} actions={allLeads}>{describeSyncError(every.error)}</ErrorState>;
  return <Card><EmptyState title="This lead is not here" action={allLeads}>It is older than the leads this page lists, it was deleted, or it is with a colleague now.</EmptyState></Card>;
}

interface Said {
  text: string;
  isError: boolean;
}

function LeadsDesk({ account, agencyId, list, onNavigate }: Navigate & { account: LeadAccount; agencyId: string; list: TimedLeadList }) {
  const { chosenLeadId, setChosenLeadId, isSample } = useAgency();
  const now = useServiceNow(list.clockAheadMs);
  const run = useLeadChange(agencyId);
  // The lists that are folded away below (LeadHistory.tsx): the file has their leads too.
  const answered = useLeads(agencyId, "answered");
  const spam = useLeads(account.isOwner ? agencyId : null, "spam");
  const hasLeads = [list, answered.list, spam.list].some((one) => one !== undefined && one.leads.length > 0);
  const [isRecording, setIsRecording] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  const say = (text: string, isError = false) => {
    setSaid({ text, isError });
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const open = (leadId: string, isForContact = false) => {
    setSaid(null);
    setIsRecording(isForContact);
    setChosenLeadId(leadId);
  };
  const back = () => {
    const last = chosenLeadId;
    setSaid(null);
    setChosenLeadId(null);
    window.requestAnimationFrame(() => { if (last !== null) document.getElementById(leadButtonId(last))?.querySelector("button")?.focus(); });
  };
  const take = async (lead: Lead) => {
    setBusyId(lead.id);
    const problem = await run((leads) => leads.take(lead.id));
    setBusyId(null);
    say(problem ?? `The lead from ${lead.name} is yours.`, problem !== null);
  };
  const status = <p ref={statusRef} role="status" tabIndex={-1} className={said ? "" : "sr-only"} style={{ ...TYPE.body, color: said?.isError ? COLORS.clay : COLORS.ink }}>{said?.text ?? ""}</p>;

  const sampleNote = isSample && <DemoNotice>These people and their messages are made up. Changes to them last for this visit.</DemoNotice>;
  if (chosenLeadId !== null) {
    return (
      <>
        {sampleNote}
        {status}
        <UrgentNote leads={list.leads} now={now} />
        <ChosenLead
          key={chosenLeadId} leadId={chosenLeadId} list={list} now={now} account={account} agencyId={agencyId} run={run} isRecording={isRecording} busyId={busyId}
          onTake={(lead) => void take(lead)} say={say} onBack={back} onDeleted={(text) => { setChosenLeadId(null); say(text); }} onNavigate={onNavigate}
        />
      </>
    );
  }

  const isQuiet = !list.is_on;
  const lists: ListProps = { leads: list.leads, now, busyId, onOpen: open, onRecord: (id) => open(id, true), onTake: (lead) => void take(lead) };
  return (
    <>
      <Header action={<DownloadCsv page="leads" hasRows={hasLeads} onSaid={(text, isError) => setSaid({ text, isError })} />} />
      {sampleNote}
      {status}
      <UrgentNote leads={list.leads} now={now} />
      {!isQuiet && <TellMeByEmail isOwner={account.isOwner} onDone={say} />}
      {isQuiet && <LeadsOff isOwner={account.isOwner} onSetUp={() => onNavigate("leads_settings")} />}
      {(!isQuiet || list.leads.length > 0) && (account.isOwner ? <UnansweredTable {...lists} myId={account.myId} /> : <AgentLists {...lists} account={account} />)}
      {(account.isOwner || account.managedTeam !== undefined) && <OwnerSummary agencyId={agencyId} myId={account.myId} isQuiet={isQuiet} isTeam={!account.isOwner} />}
      {account.isOwner && <LeadHistory agencyId={agencyId} status="spam" myId={account.myId} isQuiet={isQuiet} onOpen={open} />}
      <LeadHistory agencyId={agencyId} status="answered" myId={account.myId} isQuiet={isQuiet} onOpen={open} />
    </>
  );
}

/** Why there are no leads to show here, for somebody who works in no agency. */
function NoAgency({ onNavigate }: Navigate) {
  const { isOn } = useAccountService();
  const { isReady } = useAgency();
  const { state, problem, retry } = useAgencyAccount();
  // The sample's leads are there once its other records are.
  if (!isOn && !isReady) return <WaitingForAccount what="leads" isKeptHere={false} />;
  if (!isOn) {
    return (
      <Card>
        <EmptyState title="Leads need your agency's workspace">
          In your own dashboard, people who write to your agency appear here. Each goes to one agent, with a time to answer. If nobody answers, it goes to the next.
        </EmptyState>
      </Card>
    );
  }
  if (state === null) return problem === null ? <LoadingState label="Loading your leads" /> : <ErrorState message="Your leads could not be loaded." onRetry={retry}>{problem}</ErrorState>;
  return (
    <Card>
      <EmptyState title="Leads need an agency workspace" action={<PrimaryButton onClick={() => onNavigate("profile")}>Open Settings</PrimaryButton>}>
        Set up your agency in Settings, or join one there. Then new leads go to one agent at a time.
      </EmptyState>
    </Card>
  );
}

export default function LeadsView({ onNavigate }: PanelProps) {
  const account = useLeadAccount();
  const { list, error, refresh } = useLeads(account.agencyId);
  if (account.agencyId !== null && list) {
    return (
      <div className="flex flex-col gap-5">
        {error !== undefined && <Notice tone="warning" title="This list may be out of date" actions={<SecondaryButton size="md" onClick={() => void refresh()}>Try again</SecondaryButton>}>{describeSyncError(error)}</Notice>}
        <LeadsDesk account={account} agencyId={account.agencyId} list={list} onNavigate={onNavigate} />
      </div>
    );
  }
  const isMissing = error instanceof ApiError && error.status === NOT_FOUND;
  return (
    <div className="flex flex-col gap-5">
      <Header />
      {account.agencyId === null && <NoAgency onNavigate={onNavigate} />}
      {account.agencyId !== null && error === undefined && <LoadingState label="Loading your leads" />}
      {account.agencyId !== null && error !== undefined && (isMissing
        ? <UnavailableState what="Leads">Your agency&apos;s workspace has no leads to show. Your clients and listings are under Pipeline.</UnavailableState>
        : <ErrorState message="Your leads could not be loaded." onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>)}
    </div>
  );
}
