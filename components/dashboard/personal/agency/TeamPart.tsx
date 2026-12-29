"use client";

/**
 * components/dashboard/personal/agency/TeamPart.tsx
 *
 * Who works in the agency's workspace. An owner invites and removes people and
 * says who else is an owner; an agent sees the team and can leave. No email is sent from here, and the
 * screen says so: the owner tells the person, and the invitation waits for
 * the address it was made for.
 */

import Link from "next/link";
import { useRef, useState } from "react";
import type { AgencyInvitation, AgencyPerson, AgencyState } from "../../../../lib/api/agency";
import { sharedNames } from "../../../../lib/agency/teamNames";
import { BOOK_DEMO } from "../../../../lib/plan";
import { SITE_URL } from "../../../../lib/site";
import { WORKSPACE_ANCHORS } from "../../../../lib/workspaceNav";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import { TextField } from "../fields";
import Part from "../Part";
import ConfirmStep from "./ConfirmStep";
import { useAgencyAction } from "./useAgencyAction";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NAME = { ...TYPE.body, fontWeight: 550, color: COLORS.ink } as const;
const ROW = { borderTop: `1px solid ${COLORS.hairline}` } as const;
const day = (time: string): string => new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "3 of 10 seats used", or only how many there are where the agency has no limit. */
function seatsText(used: number, limit: number | null, hasOpenInvitations: boolean): string {
  const count = limit === null ? `${used} ${used === 1 ? "person" : "people"}` : `${used} of ${limit} seats used`;
  return `${count}${hasOpenInvitations ? ", open invitations included" : ""}.`;
}

/** Opens the owner's own email program with the message written; nothing is sent from here. */
function mailTo(email: string, agencyName: string): string {
  const text = `You are invited to ${agencyName}'s workspace on Evalative.\n\nSign up or sign in at ${SITE_URL} with this email address (${email}), then open Settings and choose Join.`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Join ${agencyName} on Evalative`)}&body=${encodeURIComponent(text)}`;
}

const OWNER_WORK = "invite and remove people, change the agency's details and plan, see Agent profit, and ask for the agency to be deleted";

/** Makes somebody an owner, or an agent again. */
function RoleStep({ person, isBusy, onConfirm }: { person: AgencyPerson; isBusy: boolean; onConfirm: () => void }) {
  const name = person.name ?? person.email;
  const isOwner = person.role === "owner";
  const words = person.is_you
    ? { action: "Become an agent", question: "Become an agent?", confirm: "Become an agent", text: `You can then no longer ${OWNER_WORK}. Another owner can make you an owner again.` }
    : isOwner
      ? { action: "Make agent", question: `Make ${name} an agent?`, confirm: `Make ${name} an agent`, text: `${name} can then no longer ${OWNER_WORK}. Their clients and listings stay as they are.` }
      : { action: "Make owner", question: `Make ${name} an owner?`, confirm: `Make ${name} an owner`, text: `${name} can then do all that you can: ${OWNER_WORK}. An owner can also remove other owners, you included.` };
  return (
    <ConfirmStep
      trigger={(ask) => <TextAction onClick={ask}>{words.action}{!person.is_you && <span className="sr-only"> ({name})</span>}</TextAction>}
      question={words.question}
      confirm={words.confirm}
      cancel="Cancel"
      isBusy={isBusy}
      onConfirm={onConfirm}
    >
      {words.text}
    </ConfirmStep>
  );
}

function PersonRow({ person, isOwner, isOnlyOwner, agencyName, onStatus }: { person: AgencyPerson; isOwner: boolean; isOnlyOwner: boolean; agencyName: string; onStatus: (text: string) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const name = person.name ?? person.email;
  const isLastOwner = isOnlyOwner && person.role === "owner";
  const canGo = (isOwner || person.is_you) && !isLastOwner;
  const changeRole = async () => {
    const role = person.role === "owner" ? "agent" : "owner";
    if (await act((api) => api.setRole(person.id, role))) onStatus(`${person.is_you ? "You are" : `${name} is`} now an ${role}.`);
  };
  const go = async () => {
    if (await act((api) => api.removePerson(person.id))) onStatus(person.is_you ? `You left ${agencyName}.` : `${name} was removed.`);
  };
  return (
    <li className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" style={ROW}>
      <div className="min-w-0">
        <p className="break-words" style={NAME}>{name}{person.is_you ? " (you)" : ""}</p>
        <p className="break-words" style={BODY}>{person.role === "owner" ? "Owner" : "Agent"}{person.name ? ` · ${person.email}` : ""}</p>
      </div>
      {canGo && <div className="max-w-full flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* A new step after the change, so the question closes. */}
        {isOwner && <RoleStep key={person.role} person={person} isBusy={isBusy} onConfirm={() => void changeRole()} />}
        <ConfirmStep
          trigger={(ask) => <TextAction onClick={ask}>{person.is_you ? "Leave the agency" : "Remove"}{!person.is_you && <span className="sr-only"> {name}</span>}</TextAction>}
          question={person.is_you ? `Leave ${agencyName}?` : `Remove ${name}?`}
          confirm={person.is_you ? "Leave the agency" : `Remove ${name}`}
          cancel="Cancel"
          isBusy={isBusy}
          onConfirm={() => void go()}
        >
          {person.is_you
            ? `You lose access to ${agencyName}'s clients, listings and reports right away, and what you added stays with the agency. To come back you need a new invitation.`
            : `${name} loses access right away. Their clients, listings, valuations and reports stay with the agency.`}
        </ConfirmStep>
      </div>}
      {problem && <p role="alert" className="basis-full" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </li>
  );
}

function InvitationRow({ invitation, agencyName, onStatus }: { invitation: AgencyInvitation; agencyName: string; onStatus: (text: string) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const withdraw = async () => {
    if (await act((api) => api.withdraw(invitation.id))) onStatus("Invitation withdrawn.");
  };
  return (
    <li className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" style={ROW}>
      <div className="min-w-0">
        <p className="break-words" style={NAME}>{invitation.email}</p>
        <p style={BODY}>Invited, not joined yet. Open until {day(invitation.expires_at)}.</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <a href={mailTo(invitation.email, agencyName)} className="ws-link inline-flex items-center min-h-[44px]" style={{ ...TYPE.body, color: COLORS.ink }}>Write the email<span className="sr-only"> to {invitation.email}</span></a>
        <TextAction onClick={() => { if (!isBusy) void withdraw(); }}>Withdraw<span className="sr-only"> the invitation of {invitation.email}</span></TextAction>
      </div>
      {problem && <p role="alert" className="basis-full" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </li>
  );
}

function InviteForm({ isFull, seatLimit, onStatus }: { isFull: boolean; seatLimit: number | null; onStatus: (text: string) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  if (isFull) return <p style={BODY}>All {seatLimit} seats are taken. Remove someone or withdraw an invitation to invite another person. For more seats, <Link href={BOOK_DEMO.href} className="underline underline-offset-4" style={{ color: COLORS.ink }}>ask us for custom pricing</Link>.</p>;
  const invite = async () => {
    const address = email.trim();
    if (!EMAIL_SHAPE.test(address)) return setError("Enter an email address like name@example.com.");
    setError(undefined);
    if (await act((api) => api.invite(address))) {
      setEmail("");
      onStatus(`${address} is invited. Let them know.`);
    }
  };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void invite(); }}>
      <div className="max-w-md">
        <TextField
          label="Invite an agent by email"
          hint="Evalative does not send the email: tell them yourself. They sign up with exactly this address, and the invitation is waiting in their Settings."
          error={error ?? problem ?? undefined}
          isErrorAlert
          inputMode="email"
          value={email}
          onChange={setEmail}
          maxLength={200}
        />
      </div>
      <div><SecondaryButton size="md" type="submit" isBusy={isBusy}>{isBusy ? "Inviting…" : "Invite"}</SecondaryButton></div>
    </form>
  );
}

export default function TeamPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: (text: string) => void }) {
  const { agency, team, invitations, role, seats_used: used, seat_limit: limit } = state;
  const list = useRef<HTMLUListElement>(null);
  if (agency === null) return null;
  // The row that held the pressed button is gone, so the keyboard goes to the list.
  const say = (text: string) => { onStatus(text); list.current?.focus(); };
  const isOwner = role === "owner";
  const isOnlyOwner = team.filter((person) => person.role === "owner").length === 1;
  return (
    <Part id={WORKSPACE_ANCHORS.team} title="Team" description={seatsText(used, limit, invitations.length > 0)} saved={saved}>
      {isOwner && <InviteForm isFull={limit !== null && used >= limit} seatLimit={limit} onStatus={onStatus} />}
      {isOwner && sharedNames(team).map((name) => <p key={name} style={BODY}>Two people are called {name}. Ask one of them to add a middle initial to their name under “You on reports”, so leads and deals find the right person.</p>)}
      <ul ref={list} tabIndex={-1} aria-label="People in the workspace">
        {team.map((person) => <PersonRow key={person.id} person={person} isOwner={isOwner} isOnlyOwner={isOnlyOwner} agencyName={agency.agency_name} onStatus={say} />)}
        {invitations.map((invitation) => <InvitationRow key={invitation.id} invitation={invitation} agencyName={agency.agency_name} onStatus={say} />)}
      </ul>
    </Part>
  );
}
