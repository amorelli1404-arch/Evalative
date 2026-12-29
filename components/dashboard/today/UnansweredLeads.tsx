"use client";

/**
 * components/dashboard/today/UnansweredLeads.tsx
 *
 * For an owner, at the top of the Dashboard: the leads nobody has answered,
 * the most urgent first, with who has each and how long is left. It is the
 * list of the Leads page (useLeads), so both say the same. While there is
 * nothing to answer it is not there at all.
 */

import { ApiError } from "../../../lib/api/client";
import { useLeads } from "../../../lib/api/hooks";
import type { Lead } from "../../../lib/api/leads";
import { byUrgency, isUnanswered, memberName } from "../../../lib/leads";
import { useAgency } from "../agency/AgencyProvider";
import { Card, SecondaryButton } from "../cards";
import LeadRow, { TimeLeftText } from "../leads/LeadRow";
import { useLeadAccount, useServiceNow } from "../leads/useLeadDesk";
import type { PanelProps } from "../PremiumDashboard";
import { Skeleton } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

const SHOWN = 5;
const NOT_FOUND = 404;

const holderText = ({ holder }: Lead, myId: string | null): string => {
  if (holder === null) return "Nobody has it";
  const name = memberName(holder, myId);
  return `With ${name === "You" ? "you" : name}`;
};

function NotLoaded({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-4" style={{ ...TYPE.body, color: COLORS.ink }}>
      {text}
      <TextAction className="min-h-[44px] text-[16px]" onClick={onRetry}>Try again</TextAction>
    </p>
  );
}

export default function UnansweredLeads({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { isSample, setChosenLeadId } = useAgency();
  const { agencyId, isOwner, myId } = useLeadAccount();
  const ownersAgencyId = isOwner ? agencyId : null;
  // The menu asks every minute, for the same list.
  const { list, error, refresh } = useLeads(ownersAgencyId, "open", false);
  const now = useServiceNow(list?.clockAheadMs ?? 0);
  // A service without leads has nothing to say here.
  if (ownersAgencyId === null || (error instanceof ApiError && error.status === NOT_FOUND)) return null;
  const retry = () => void refresh();
  if (list === undefined) {
    // One row high: most of the space the answer takes, and little to close up when there is nothing.
    return error === undefined ? <Skeleton label="Loading unanswered leads" rows={1} /> : <NotLoaded text="Unanswered leads could not be loaded." onRetry={retry} />;
  }
  const waiting = byUrgency(list.leads.filter(isUnanswered));
  if (waiting.length === 0) return error === undefined || !list.is_on ? null : <NotLoaded text="Unanswered leads could not be loaded." onRetry={retry} />;
  // The list ends at a number of leads; the count does not.
  const total = Math.max(list.unanswered_count, waiting.length);
  const open = (leadId: string | null) => {
    setChosenLeadId(leadId);
    onNavigate("leads");
  };
  return (
    <Card
      headingLevel={2} titleId="unanswered-title" title={`Unanswered leads (${total.toLocaleString("en-US")})`} tag={isSample ? "Sample data" : undefined}
      description={total > SHOWN ? `The ${SHOWN} most urgent of ${total.toLocaleString("en-US")}.` : undefined}
      action={<TextAction className="no-print min-h-[44px]" onClick={() => open(null)}>All leads</TextAction>}
    >
      {error !== undefined && <NotLoaded text="This list may be out of date." onRetry={retry} />}
      <ul>
        {waiting.slice(0, SHOWN).map((lead) => (
          <LeadRow key={lead.id} lead={lead} onOpen={open} action={<SecondaryButton size="md" ariaLabel={`Open the lead from ${lead.name}`} onClick={() => open(lead.id)}>Open</SecondaryButton>}>
            <span className="flex flex-col">{holderText(lead, myId)}<TimeLeftText dueAt={lead.due_at} now={now} /></span>
          </LeadRow>
        ))}
      </ul>
    </Card>
  );
}
