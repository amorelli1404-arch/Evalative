"use client";

/**
 * components/dashboard/leads/OwnerSummary.tsx
 *
 * What an owner sees beyond their own leads: every lead that nobody has
 * answered, and how fast each agent answers. A manager sees the times of their
 * own team. A middle value of one or two answers says nothing about a person, so it is not shown.
 */

import type { Lead, LeadSummary } from "../../../lib/api/leads";
import { useLeadSummary } from "../../../lib/api/hooks";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { byUrgency, durationText, heldBefore, isUnanswered, memberName, outcomeText } from "../../../lib/leads";
import { Card } from "../cards";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { COLORS } from "../theme";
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

const countText = (count: number): string => count.toLocaleString("en-US");

function timesColumns(myId: string | null): DataTableColumn<AgentTimes>[] {
  return [
    { key: "agent", label: "Agent", isRowHeader: true, cell: (agent) => memberName(agent, myId) },
    { key: "time", label: "Typical response time", cell: (agent) => (agent.median_seconds === null || agent.answered < MIN_ANSWERS ? "Too few answers yet" : durationText(agent.median_seconds)) },
    { key: "answered", label: "Answered", isNumeric: true, cell: (agent) => countText(agent.answered) },
    { key: "missed", label: "Not answered in time", isNumeric: true, cell: (agent) => countText(agent.missed) },
  ];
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
  const hasTimes = summary?.agents.some((agent) => agent.answered > 0 || agent.missed > 0) ?? false;
  if (isQuiet && !hasTimes) return null;
  return (
    <Card headingLevel={3} titleId="leads-times" title={isTeam ? "Your team's response times" : "Response times"} description={`From getting a lead to the first recorded contact, in office hours. The middle value${summary ? ` of the last ${summary.days} days` : ""}.`}>
      {summary === undefined && isLoading && <LoadingState label="Loading response times" lines={3} />}
      {summary === undefined && error !== undefined && <ErrorState message="Response times could not be loaded." onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>}
      {summary && !hasTimes && <EmptyState title="No response times yet">They appear once your agents record their first contacts.</EmptyState>}
      {summary && hasTimes && <DataTable caption="Response time of each agent" columns={timesColumns(myId)} rows={[...summary.agents]} rowKey={(agent) => agent.id} mobile="stack" />}
    </Card>
  );
}
