"use client";

/**
 * components/dashboard/personal/agency/DeleteAgencyPart.tsx
 *
 * An owner's request to have the agency deleted. It only records the request:
 * nothing is deleted by it, and nobody is told by itself, so the owner writes
 * to us to have it carried out. The rest of the team sees that it is open.
 */

import { useRef, type ReactNode } from "react";
import type { AgencyState } from "../../../../lib/api/agency";
import { COMPANY_EMAIL } from "../../../../lib/inquiry";
import { formatMoment } from "../../../../lib/sourceMeta";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import Part from "../Part";
import ConfirmStep from "./ConfirmStep";
import { useAgencyAction } from "./useAgencyAction";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const TITLE = "Delete the agency";
/** Nothing more is charged in these, so there is nothing to cancel. */
const UNPAID_STATES: readonly string[] = ["none", "ending", "ended"];

/** Opens the owner's own email program with the message written; nothing is sent from here. */
function mailTo(agencyName: string): string {
  const text = `Please delete ${agencyName}'s workspace on Evalative. I am an owner of the agency and have asked for this in Settings.`;
  return `mailto:${COMPANY_EMAIL}?subject=${encodeURIComponent(`Delete ${agencyName}`)}&body=${encodeURIComponent(text)}`;
}

function WriteToUs({ agencyName }: { agencyName: string }) {
  return <a href={mailTo(agencyName)} className="ws-link" style={{ color: COLORS.ink }}>{COMPANY_EMAIL}</a>;
}

interface AskProps {
  state: AgencyState;
  agencyName: string;
  isBusy: boolean;
  onAsk: () => void;
}

function Ask({ state, agencyName, isBusy, onAsk }: AskProps) {
  const isPaying = state.billing ? !UNPAID_STATES.includes(state.billing.state) : false;
  return (
    <>
      <p style={BODY}>Ask here if you want {agencyName} deleted for everyone, with its clients, listings, valuations, market records, properties and reports. Asking deletes nothing. To have it carried out, also write to <WriteToUs agencyName={agencyName} />.</p>
      <p style={BODY}>Download your data first. You can withdraw the request here until it is carried out.</p>
      {isPaying && <p style={BODY}>Asking does not cancel your subscription. Do that under Plan.</p>}
      {state.team.length === 1 && <p style={BODY}>You are the only person here. If you delete your own Evalative account, the agency is deleted with it right away.{isPaying && " Cancel your subscription under Plan first. Deleting your account does not cancel it."}</p>}
      <ConfirmStep
        trigger={(ask) => <SecondaryButton size="md" onClick={ask}>Ask to delete the agency</SecondaryButton>}
        question={`Ask for ${agencyName} to be deleted?`}
        confirm="Ask for deletion"
        cancel="Keep the agency"
        isBusy={isBusy}
        onConfirm={onAsk}
      >
        This records your request, and your team sees it in Settings. Nothing is deleted now, and everyone can keep working.
      </ConfirmStep>
    </>
  );
}

/** Who asked is not said: another owner may have. */
const openSince = (agencyName: string, requestedAt: string): string => {
  const day = formatMoment(requestedAt);
  return `An owner asked for ${agencyName} to be deleted${day === null ? "" : ` on ${day}`}. Nothing has been deleted.`;
};

export default function DeleteAgencyPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: (text: string | null) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const content = useRef<HTMLDivElement>(null);
  const { agency, role, deletion_requested_at: requestedAt } = state;
  // A service that does not say whether there is a request cannot take one either.
  if (agency === null || requestedAt === undefined) return null;
  const { id, agency_name: name } = agency;
  if (role !== "owner") return requestedAt === null ? null : <Part title={TITLE}><p style={BODY}>{openSince(name, requestedAt)}</p></Part>;

  // The pressed button is gone afterwards, so the keyboard goes to what took its place.
  const done = (text: string) => { onStatus(text); content.current?.focus(); };
  const ask = async () => {
    if (await act((api) => api.requestDeletion(id))) done("Your request is recorded. Nothing was deleted.");
  };
  const withdraw = async () => {
    if (await act((api) => api.withdrawDeletion(id))) done("The request is withdrawn.");
  };
  const body: ReactNode = requestedAt === null
    ? <Ask state={state} agencyName={name} isBusy={isBusy} onAsk={() => void ask()} />
    : (
      <>
        <p style={BODY}>{openSince(name, requestedAt)} To have it carried out, write to <WriteToUs agencyName={name} />. Download your data first.</p>
        <div><SecondaryButton size="md" isBusy={isBusy} onClick={() => void withdraw()}>Withdraw the request</SecondaryButton></div>
      </>
    );
  return (
    <Part title={TITLE} saved={saved}>
      <div ref={content} tabIndex={-1} role="group" aria-label={TITLE} className="flex flex-col gap-4">{body}</div>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Part>
  );
}
