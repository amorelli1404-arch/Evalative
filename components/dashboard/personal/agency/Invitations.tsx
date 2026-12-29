"use client";

/**
 * components/dashboard/personal/agency/Invitations.tsx
 *
 * The invitations that are still open. Each says where its email stands;
 * where none was sent, the owner can write one in their own email program.
 */

import { useRef, type Ref } from "react";
import type { AgencyInvitation, AgencyState } from "../../../../lib/api/agency";
import { COLORS, SPACE, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import PeopleList from "../PeopleList";
import { againText, emailsInvitations, invitationText, mailTo } from "./inviteWords";
import { BODY, NAME, PROBLEM, ROW } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

interface InvitationRowProps {
  invitation: AgencyInvitation;
  /** The team they start in, if any. */
  teamName: string | undefined;
  agencyName: string;
  isEmailOn: boolean;
  onStatus: (text: string) => void;
  /** Said when the row is gone, which moves the keyboard to the list. */
  onGone: (text: string) => void;
}

function InvitationRow({ invitation, teamName, agencyName, isEmailOn, onStatus, onGone }: InvitationRowProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const row = useRef<HTMLLIElement>(null);
  const { email, name, email_status: status } = invitation;
  const about = [...(name === null ? [] : [email]), ...(teamName === undefined ? [] : [teamName])].join(" · ");
  const isWritten = !isEmailOn || status === null || status === "failed";
  const withdraw = async () => {
    if (await act((api) => api.withdraw(invitation.id))) onGone("Invitation withdrawn.");
  };
  const sendAgain = async () => {
    const after = await act((api) => api.sendInvitationAgain(invitation.id));
    if (after === null) return;
    onStatus(againText(email, after));
    // The pressed button is gone, so the keyboard goes to the row.
    row.current?.focus();
  };
  return (
    <li ref={row} tabIndex={-1} className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" style={ROW}>
      <div className="min-w-0">
        <p className="break-words" style={NAME}>{name ?? email}</p>
        {about !== "" && <p className="break-words" style={BODY}>{about}</p>}
        <p style={BODY}>{invitationText(invitation, isEmailOn)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {isEmailOn && invitation.can_send_again && <TextAction className="min-h-[44px]" onClick={() => { if (!isBusy) void sendAgain(); }}>Send again<span className="sr-only"> to {email}</span></TextAction>}
        {isWritten && <a href={mailTo(email, agencyName)} className="ws-link inline-flex items-center min-h-[44px]" style={{ ...TYPE.body, color: COLORS.ink }}>Write the email<span className="sr-only"> to {email}</span></a>}
        <TextAction className="min-h-[44px]" onClick={() => { if (!isBusy) void withdraw(); }}>Withdraw<span className="sr-only"> the invitation of {email}</span></TextAction>
      </div>
      {problem && <p role="alert" className="basis-full" style={PROBLEM}>{problem}</p>}
    </li>
  );
}

interface InvitationsProps {
  state: AgencyState;
  agencyName: string;
  listRef: Ref<HTMLUListElement>;
  onStatus: (text: string) => void;
  onGone: (text: string) => void;
}

export default function Invitations({ state, agencyName, listRef, onStatus, onGone }: InvitationsProps) {
  const { invitations, teams } = state;
  if (invitations.length === 0) return null;
  const teamNames = new Map(teams.map(({ id, name }) => [id, name]));
  return (
    <section aria-labelledby="open-invitations-title" className={`mt-2 ${SPACE.stack}`}>
      <h4 id="open-invitations-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Open invitations ({invitations.length.toLocaleString("en-US")})</h4>
      <p style={BODY}>An invitation is open for 30 days.{state.sends_invitations !== undefined && " Add the same list again to invite everybody who has not joined by then."}</p>
      <PeopleList
        label="Open invitations"
        listRef={listRef}
        people={invitations}
        teams={teams}
        row={(invitation) => <InvitationRow key={invitation.id} invitation={invitation} teamName={teamNames.get(invitation.team_id ?? "")} agencyName={agencyName} isEmailOn={emailsInvitations(state)} onStatus={onStatus} onGone={onGone} />}
      />
    </section>
  );
}
