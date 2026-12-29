"use client";

/**
 * components/dashboard/leads/OwnerSummary.tsx
 *
 * What an owner sees beyond their own leads: every lead that nobody has
 * answered, and how fast the agency, each team and each agent answer. A manager
 * sees the times of their own team. A middle value of one or two answers says
 * nothing about a person, so it is not shown.
 */

import type { Lead, LeadSummary, ResponseTimes } from "../../../lib/api/leads";
import { useLeadSummary } from "../../../lib/api/hooks";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { byUrgency, durationText, heldBefore, isUnanswered, memberName, outcomeText } from "../../../lib/leads";
import { Card, StatGrid, StatTile } from "../cards";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { DataTable, type DataTableColumn } from "../ui";
import { LeadName, RecordButton, TakeButton, TimeLeftText } from "./LeadRow";

/** With fewer answers than this, no middle value is given. */
const MIN_ANSWERS = 3;

interface UnansweredTableProps {
  leads: readonly Lead[];
  now: number;
  myId: string | null;
  busyId: string | null;
  onOpen: (leadId: string) => void;
  onRecord: (leadId: string) => void;
  onTake: (lead: Lead) => void;
}

function hadBefore(lead: Lead, myId: string | null): string {
  const names = heldBefore(lead).map((holding) => {
    const reason = outcomeText(holding.outcome);
    return `${memberName(holding, myId)}${reason === "" ? "" : ` (${reason})`}`;
  });
  return names.length === 0 ? "Nobody" : names.join(", ");
}

export function UnansweredTable({ leads, now, myId, busyId, onOpen, onRecord, onTake }: UnansweredTableProps) {
  const columns: DataTableColumn<Lead>[] = [
    { key: "who", label: "Lead", isRowHeader: true, minWidth: 180, cell: (lead) => <LeadName lead={lead} onOpen={onOpen} /> },
    { key: "waiting", label: "Waiting", minWidth: 100, cell: (lead) => (lead.waiting_seconds === null ? "Not recorded" : durationText(lead.waiting_seconds)) },
    {
      key: "with", label: "With now", minWidth: 150,
      cell: (lead) => <span className="flex flex-col">{lead.holder === null ? "Nobody" : memberName(lead.holder, myId)}<TimeLeftText dueAt={lead.due_at} now={now} /></span>,
    },
    { key: "before", label: "Had it before", minWidth: 160, color: COLORS.inkMuted, cell: (lead) => hadBefore(lead, myId) },
    {
      key: "do", label: "Next step", minWidth: 200,
      cell: (lead) => (
        <span className="flex flex-wrap gap-2">
          <RecordButton lead={lead} onRecord={onRecord} />
          {lead.can_take && <TakeButton lead={lead} isBusy={busyId === lead.id} onTake={onTake} />}
        </span>
      ),
    },
  ];
  const open = byUrgency(leads.filter(isUnanswered));
  return (
    <Card headingLevel={3} titleId="leads-unanswered" title="Unanswered" description="The time waiting counts office hours only.">
      {open.length === 0
        ? <EmptyState title="Every lead is answered">A new one appears here as soon as somebody writes to your agency.</EmptyState>
        : <DataTable caption="Leads nobody has answered yet" columns={columns} rows={open} rowKey={(lead) => lead.id} mobile="stack" />}
    </Card>
  );
}

type AgentTimes = LeadSummary["agents"][number];
type TeamTimes = NonNullable<LeadSummary["teams"]>[number];

const countText = (count: number): string => count.toLocaleString("en-US");
/** Null where there are too few answers for a middle value. */
const typicalSeconds = ({ median_seconds: median, answered }: ResponseTimes): number | null => (answered < MIN_ANSWERS ? null : median);
function typicalText(times: ResponseTimes): string {
  const seconds = typicalSeconds(times);
  return seconds === null ? "Too few answers yet" : durationText(seconds);
}

/** The same figures for a person and for a team. Who waits is left out where the service does not say. */
function figureColumns<T extends ResponseTimes>(rows: readonly T[]): DataTableColumn<T>[] {
  const isWaitingKnown = rows.every(({ waiting }) => waiting != null);
  return [
    { key: "time", label: "Typical response time", cell: typicalText, sortValue: typicalSeconds },
    { key: "answered", label: "Answered", isNumeric: true, cell: ({ answered }) => countText(answered), sortValue: ({ answered }) => answered, sortFirstDirection: "descending" },
    { key: "missed", label: "Not answered in time", isNumeric: true, cell: ({ missed }) => countText(missed), sortValue: ({ missed }) => missed, sortFirstDirection: "descending" },
    ...(isWaitingKnown ? [{ key: "waiting", label: "Waiting now", isNumeric: true, cell: ({ waiting }: T) => countText(waiting ?? 0), sortValue: ({ waiting }: T) => waiting, sortFirstDirection: "descending" } as const] : []),
  ];
}

function agentColumns(agents: readonly AgentTimes[], teams: readonly TeamTimes[], myId: string | null): DataTableColumn<AgentTimes>[] {
  const teamOf = ({ team_id: teamId }: AgentTimes): string | null => teams.find(({ id }) => id === teamId)?.name ?? null;
  return [
    { key: "agent", label: "Agent", isRowHeader: true, cell: (agent) => memberName(agent, myId), sortValue: (agent) => agent.name },
    ...(teams.length > 0 ? [{ key: "team", label: "Team", cell: (agent: AgentTimes) => teamOf(agent) ?? "No team", sortValue: teamOf }] : []),
    ...figureColumns(agents),
  ];
}

const teamColumns = (teams: readonly TeamTimes[]): DataTableColumn<TeamTimes>[] => [{ key: "team", label: "Team", isRowHeader: true, cell: ({ name }) => name, sortValue: ({ name }) => name }, ...figureColumns(teams)];

function Together({ label, times }: { label: string; times: ResponseTimes }) {
  return (
    <StatGrid label={label} isPaired={times.waiting != null}>
      <StatTile label="Typical response time">{typicalText(times)}</StatTile>
      <StatTile label="Answered">{countText(times.answered)}</StatTile>
      <StatTile label="Not answered in time">{countText(times.missed)}</StatTile>
      {times.waiting != null && <StatTile label="Waiting now" detail="With somebody, not answered yet">{countText(times.waiting)}</StatTile>}
    </StatGrid>
  );
}

const PartTitle = ({ children }: { children: string }) => <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{children}</h4>;

/** Everybody together, each team, then each person. The first two only where the service sends them. */
function Times({ summary, myId, isTeam }: { summary: LeadSummary; myId: string | null; isTeam: boolean }) {
  const { agents, teams = [], total } = summary;
  const together = isTeam ? "Your team" : "Whole agency";
  return (
    <div className={SPACE.view}>
      {total != null && <section aria-label={together} className={SPACE.stack}><PartTitle>{together}</PartTitle><Together label={together} times={total} /></section>}
      {teams.length > 0 && <section aria-label="By team" className={SPACE.stack}><PartTitle>By team</PartTitle><DataTable caption="Response time of each team" columns={teamColumns(teams)} rows={[...teams]} rowKey={(team) => team.id} mobile="stack" /></section>}
      <section aria-label="By agent" className={SPACE.stack}>
        {(total != null || teams.length > 0) && <PartTitle>By agent</PartTitle>}
        <DataTable caption="Response time of each agent" columns={agentColumns(agents, teams, myId)} rows={[...agents]} rowKey={(agent) => agent.id} mobile="stack" />
      </section>
    </div>
  );
}

interface OwnerSummaryProps {
  agencyId: string;
  myId: string | null;
  /** Says nothing until there is something to say, for an agency that takes no leads. */
  isQuiet: boolean;
  /** For a manager, who gets the times of their team only. */
  isTeam: boolean;
}

export default function OwnerSummary({ agencyId, myId, isQuiet, isTeam }: OwnerSummaryProps) {
  const { summary, error, isLoading, refresh } = useLeadSummary(agencyId);
  const hasTimes = summary?.agents.some(({ answered, missed, waiting }) => answered > 0 || missed > 0 || (waiting ?? 0) > 0) ?? false;
  if (isQuiet && !hasTimes) return null;
  return (
    <Card headingLevel={3} titleId="leads-times" title={isTeam ? "Your team's response times" : "Response times"} description={`From getting a lead to the first recorded contact, in office hours. The middle value${summary ? ` of the last ${summary.days} days` : ""}.`}>
      {summary === undefined && isLoading && <LoadingState label="Loading response times" lines={3} />}
      {summary === undefined && error !== undefined && <ErrorState message="Response times could not be loaded." onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>}
      {summary && !hasTimes && <EmptyState title="No response times yet">They appear once your agents record their first contacts.</EmptyState>}
      {summary && hasTimes && <Times summary={summary} myId={myId} isTeam={isTeam} />}
    </Card>
  );
}
