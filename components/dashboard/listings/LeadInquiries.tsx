"use client";

/**
 * components/dashboard/listings/LeadInquiries.tsx
 *
 * Website leads about this home that are not on its record yet. Each is added
 * only when the agent says so. An agent sees the leads they are given, so the
 * list says whose it is; somebody without leads sees nothing here.
 */

import { ApiError } from "../../../lib/api/client";
import { useLeads } from "../../../lib/api/hooks";
import { MAX_ACTIVITY } from "../../../lib/buyerActivity";
import type { Client } from "../../../lib/clients";
import { clientOfLead } from "../../../lib/leads";
import type { Listing } from "../../../lib/listings";
import type { PropertyAddress } from "../../../lib/marketRecords";
import { leadInquiries, type LeadInquiry } from "../../../lib/recordedActivity";
import { SecondaryButton } from "../cards";
import { useLeadAccount } from "../leads/useLeadDesk";
import { COLORS, TYPE } from "../theme";
import { TextAction, useShowMore } from "../ui";
import { withActivity } from "./activityChange";
import { dayText } from "./listingText";
import type { PatchListing } from "./useListingDesk";

const NOT_FOUND = 404;
const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

interface LeadInquiriesProps {
  listing: Listing;
  home: PropertyAddress;
  clients: readonly Client[];
  onPatch: PatchListing;
  onProblem: (problem: string | null) => void;
  /** The button goes with its row, so the focus needs another place. */
  onAdded: () => void;
}

export default function LeadInquiries({ listing, home, clients, onPatch, onProblem, onAdded }: LeadInquiriesProps) {
  const { agencyId } = useLeadAccount();
  const { list, error, refresh } = useLeads(agencyId, "all", false);
  const found = list === undefined ? [] : leadInquiries(list.leads, listing, home);
  const { shown, more } = useShowMore(found);
  if (agencyId === null || (error instanceof ApiError && error.status === NOT_FOUND)) return null;
  if (list === undefined) {
    if (error === undefined) return null;
    return <p role="status" className="flex flex-wrap items-center gap-x-4" style={BODY}>Your website leads could not be checked for this home.<TextAction className="min-h-[44px] text-[16px]" onClick={() => void refresh()}>Try again</TextAction></p>;
  }
  if (found.length === 0) return null;

  const isFull = (listing.activity ?? []).length >= MAX_ACTIVITY;
  const add = ({ leadId, name, on, clientKey }: LeadInquiry) => {
    const client = clientOfLead(clients, clientKey);
    const entry = { id: `activity-${crypto.randomUUID()}`, kind: "inquiry", on, recordedAt: new Date().toISOString(), note: "", leadId, ...(client !== null && { clientId: client.id }) } as const;
    const problem = onPatch((current) => withActivity(current, entry), `The inquiry from ${name} was added.`);
    onProblem(problem);
    if (problem === null) onAdded();
  };
  return (
    <div className="min-w-0 px-4 py-3" style={{ border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>From your website leads</h4>
      <p className="mt-1" style={MUTED}>{found.length === 1 ? "This lead" : "These leads"} named this address since the home was listed. Add the ones who asked about buying it. Only leads you can see are here.</p>
      <ul className="mt-2">
        {shown.map((inquiry) => (
          <li key={inquiry.leadId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <p className="min-w-0 break-words" style={BODY}>{inquiry.name}, {dayText(inquiry.on)}</p>
            <SecondaryButton size="md" disabled={isFull} ariaLabel={`Add the inquiry from ${inquiry.name}`} onClick={() => add(inquiry)}>Add as an inquiry</SecondaryButton>
          </li>
        ))}
      </ul>
      {more}
      {isFull && <p className="mt-2" style={BODY}>This listing has {MAX_ACTIVITY} entries, the most it keeps. Remove one to add another.</p>}
    </div>
  );
}
