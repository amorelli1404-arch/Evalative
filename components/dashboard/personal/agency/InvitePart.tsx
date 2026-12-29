"use client";

/**
 * components/dashboard/personal/agency/InvitePart.tsx
 *
 * Inviting people: one by their address, or many from a list, which opens
 * below. The words say who sends the email, Evalative or the owner. A server
 * from before invitations were emailed is offered neither a team nor a list.
 */

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { isEmail } from "../../../../lib/agency/inviteText";
import type { AgencyState } from "../../../../lib/api/agency";
import { BOOK_DEMO } from "../../../../lib/plan";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";
import { SecondaryButton } from "../../cards";
import { COLORS } from "../../theme";
import { TextAction } from "../../ui";
import { SelectField, TextField } from "../fields";
import InviteMany from "./InviteMany";
import { emailsInvitations, emailsText, invitationsOf } from "./inviteWords";
import { BODY } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

type Say = (text: string) => void;

interface InviteFormProps {
  state: AgencyState;
  agencyName: string;
  /** Beside the button. */
  children: ReactNode;
  onStatus: Say;
}

function InviteForm({ state, agencyName, children, onStatus }: InviteFormProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const { retry: readAgain } = useAgencyAccount();
  const [email, setEmail] = useState("");
  const [wantedTeam, setTeamId] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const { teams } = state;
  const isEmailed = emailsInvitations(state);
  // A team that was deleted since is none.
  const teamId = teams.some(({ id }) => id === wantedTeam) ? wantedTeam : "";
  const invite = async () => {
    const address = email.trim();
    if (!isEmail(address)) return setError("Enter an email address like name@example.com.");
    setError(undefined);
    const after = await act((api) => api.invite(address, teamId || null));
    // Refused: the teams or seats may have changed since this page was opened.
    if (after === null) return readAgain();
    setEmail("");
    onStatus(`${address} is invited. ${emailsText(invitationsOf(after, [address]), emailsInvitations(after))}`);
  };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void invite(); }}>
      <div className="max-w-md flex flex-col gap-4">
        <TextField
          label="Invite an agent by email"
          hint={`${isEmailed ? `Evalative emails them an invitation in ${agencyName}'s name.` : "Evalative does not send the email: tell them yourself."} They sign up with exactly this address, and the invitation is waiting in their Settings.`}
          error={error ?? problem ?? undefined}
          isErrorAlert
          inputMode="email"
          value={email}
          onChange={setEmail}
          maxLength={200}
        />
        {state.sends_invitations !== undefined && teams.length > 0 && <SelectField label="Team (optional)" value={teamId} onChange={setTeamId} emptyLabel="No team" options={teams.map(({ id, name }) => ({ value: id, label: name }))} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <SecondaryButton size="md" type="submit" isBusy={isBusy}>{isBusy ? "Inviting…" : "Invite"}</SecondaryButton>
        {children}
      </div>
    </form>
  );
}

function AllSeatsTaken({ limit }: { limit: number }) {
  return <p style={BODY}>All {limit} seats are taken. Remove someone or withdraw an invitation to invite another person. For more seats, <Link href={BOOK_DEMO.href} className="underline underline-offset-4" style={{ color: COLORS.ink }}>ask us for custom pricing</Link>.</p>;
}

interface InvitePartProps {
  state: AgencyState;
  agency: NonNullable<AgencyState["agency"]>;
  onStatus: Say;
  /** Said when a whole list was invited, which moves the keyboard to the invitations. */
  onInvited: Say;
}

export default function InvitePart({ state, agency, onStatus, onInvited }: InvitePartProps) {
  const [isAddingMany, setIsAddingMany] = useState(false);
  const opener = useRef<HTMLSpanElement>(null);
  const { seat_limit: limit, seats_used: used } = state;
  const isFull = limit !== null && used >= limit;
  const cancel = () => {
    setIsAddingMany(false);
    window.requestAnimationFrame(() => opener.current?.querySelector("button")?.focus());
  };
  return (
    <>
      {state.sends_invitations && !emailsInvitations(state) && <p style={BODY}>Evalative emails no invitations while the agency is waiting to be deleted.</p>}
      {isFull ? <AllSeatsTaken limit={limit} /> : (
        <InviteForm state={state} agencyName={agency.agency_name} onStatus={onStatus}>
          {state.sends_invitations !== undefined && !isAddingMany && <span ref={opener}><TextAction className="min-h-[44px]" onClick={() => setIsAddingMany(true)}>Add many people</TextAction></span>}
        </InviteForm>
      )}
      {isAddingMany && <InviteMany state={state} agency={agency} onDone={(text) => { setIsAddingMany(false); onInvited(text); }} onCancel={cancel} />}
    </>
  );
}
