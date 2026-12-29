"use client";

/**
 * components/dashboard/personal/agency/Invitations.tsx
 *
 * Inviting somebody, and the invitations that are still open. No email is
 * sent from here, and the screen says so: the owner tells the person, and the
 * invitation waits for the address it was made for.
 */

import Link from "next/link";
import { useState } from "react";
import type { AgencyInvitation } from "../../../../lib/api/agency";
import { BOOK_DEMO } from "../../../../lib/plan";
import { SITE_URL } from "../../../../lib/site";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import { TextField } from "../fields";
import { BODY, NAME, PROBLEM, ROW } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const day = (time: string): string => new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Opens the owner's own email program with the message written; nothing is sent from here. */
function mailTo(email: string, agencyName: string): string {
  const text = `You are invited to ${agencyName}'s workspace on Evalative.\n\nSign up or sign in at ${SITE_URL} with this email address (${email}), then open Settings and choose Join.`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Join ${agencyName} on Evalative`)}&body=${encodeURIComponent(text)}`;
}

export function InvitationRow({ invitation, agencyName, onStatus }: { invitation: AgencyInvitation; agencyName: string; onStatus: (text: string) => void }) {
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
      {problem && <p role="alert" className="basis-full" style={PROBLEM}>{problem}</p>}
    </li>
  );
}

export function InviteForm({ isFull, seatLimit, onStatus }: { isFull: boolean; seatLimit: number | null; onStatus: (text: string) => void }) {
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
