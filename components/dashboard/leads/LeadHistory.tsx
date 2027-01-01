"use client";

/** components/dashboard/leads/LeadHistory.tsx: the leads that need nothing now, folded away: the answered ones, and for an owner those held as spam. */

import { describeSyncError } from "../../../lib/agency/sharedSession";
import { useLeads } from "../../../lib/api/hooks";
import type { Lead } from "../../../lib/api/leads";
import { CONTACT_LABELS, memberName, momentText } from "../../../lib/leads";
import Fold from "../Fold";
import { EmptyState, ErrorState, LoadingState } from "../states";
import LeadRow from "./LeadRow";

const LISTS = {
  answered: { title: "Answered", detail: "Leads somebody has contacted", empty: "None yet", emptyDetail: "A lead moves here once its first contact is recorded.", failed: "Answered leads could not be loaded." },
  spam: { title: "Held as spam", detail: "Messages that look automated, messages that came when your form got very many at once, and leads somebody marked as spam. They are deleted after 30 days.", empty: "Nothing held", emptyDetail: "Messages that look automated are held here, so you can check them.", failed: "Held messages could not be loaded." },
} as const;

function answeredText(lead: Lead, myId: string | null): string {
  if (lead.answered_at === null) return "Answered";
  const how = lead.answered_how === null ? "Answered" : CONTACT_LABELS[lead.answered_how].done;
  const who = lead.answered_by === null ? "" : ` by ${memberName(lead.answered_by, myId) === "You" ? "you" : memberName(lead.answered_by, myId)}`;
  return `${how}${who}, ${momentText(lead.answered_at)}`;
}

interface LeadHistoryProps {
  agencyId: string;
  status: keyof typeof LISTS;
  myId: string | null;
  /** Says nothing while it is empty, for an agency that takes no leads. */
  isQuiet: boolean;
  onOpen: (leadId: string) => void;
}

export default function LeadHistory({ agencyId, status, myId, isQuiet, onOpen }: LeadHistoryProps) {
  const { list, error, isLoading, refresh } = useLeads(agencyId, status);
  const words = LISTS[status];
  if (isQuiet && (list === undefined || list.leads.length === 0)) return null;
  return (
    <Fold title={list ? `${words.title} (${list.leads.length})` : words.title} detail={words.detail} headingLevel={3}>
      <div className="px-4 pb-2">
        {list === undefined && isLoading && <LoadingState label={`Loading: ${words.title.toLowerCase()}`} lines={3} />}
        {list === undefined && error !== undefined && <ErrorState message={words.failed} onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>}
        {list?.leads.length === 0 && <EmptyState title={words.empty}>{words.emptyDetail}</EmptyState>}
        {list && list.leads.length > 0 && (
          <ul>
            {list.leads.map((lead) => <LeadRow key={lead.id} lead={lead} onOpen={onOpen}>{status === "spam" ? lead.spam_reason ?? "Marked as spam" : answeredText(lead, myId)}</LeadRow>)}
          </ul>
        )}
      </div>
    </Fold>
  );
}
