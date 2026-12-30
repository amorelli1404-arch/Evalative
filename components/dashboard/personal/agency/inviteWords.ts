/** components/dashboard/personal/agency/inviteWords.ts: what is said about invitations, by whether this server emails them. */

import type { AgencyInvitation, AgencyState, InviteManyResult } from "../../../../lib/api/agency";
import { SITE_URL } from "../../../../lib/site";
import { countOf } from "./rows";

const day = (time: string): string => new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const peopleText = (count: number): string => countOf(count, "person", "people");

/** Whether Evalative emails this agency's invitations now. While it waits to be deleted, none go out. */
export const emailsInvitations = ({ sends_invitations: sends, deletion_requested_at: deletion }: Pick<AgencyState, "sends_invitations" | "deletion_requested_at">): boolean => sends === true && !deletion;

/** Why no email arrived, and what the owner can do about it. */
function failedText({ email_problem: problem, can_send_again: canSendAgain }: AgencyInvitation): string {
  if (problem === "too_many") return "This address got several invitations already. Let the person know yourself.";
  if (problem === "refused") return "The email could not be sent. Check the address, or let them know yourself.";
  return `The email could not be sent. ${canSendAgain ? "Send it again, or let" : "Let"} them know yourself.`;
}

/** Where an invitation stands: its email, if one was asked for, and until when it is open. While email is off, one that waits goes nowhere. */
export function invitationText(invitation: AgencyInvitation, isEmailOn: boolean): string {
  const { email_status: status, email_sent_at: sentAt, expires_at: expiresAt } = invitation;
  if (status === "waiting" && isEmailOn) return "Email waiting to go out.";
  if (status === "failed") return failedText(invitation);
  if (status === "sent") return `Email sent${sentAt === null ? "" : ` ${day(sentAt)}`}. Not joined yet. Open until ${day(expiresAt)}.`;
  return `Invited, not joined yet. Open until ${day(expiresAt)}.`;
}

/** The open invitations of these addresses. */
export function invitationsOf({ invitations }: Pick<AgencyState, "invitations">, emails: readonly string[]): AgencyInvitation[] {
  const wanted = new Set(emails.map((email) => email.toLowerCase()));
  return invitations.filter(({ email }) => wanted.has(email.toLowerCase()));
}

/** What became of the emails, counted from the server's answer. */
export function emailsText(invitations: readonly AgencyInvitation[], isEmailOn: boolean): string {
  const emailed = isEmailOn ? invitations.filter(({ email_status: status }) => status !== null) : [];
  if (emailed.length === 0) return "Let them know yourself.";
  const [first] = emailed;
  if (emailed.length === 1) return first.email_status === "failed" ? failedText(first) : first.email_status === "sent" ? "The email was sent." : "The email goes out in the next few days.";
  const parts = ([["sent", "was sent", "were sent"], ["waiting", "goes out over the next few days", "go out over the next few days"], ["failed", "could not be sent", "could not be sent"]] as const)
    .map(([status, one, many]) => ({ count: emailed.filter((invitation) => invitation.email_status === status).length, one, many }))
    .filter(({ count }) => count > 0)
    .map(({ count, one, many }, index) => `${index === 0 ? countOf(count, "email", "emails") : count.toLocaleString("en-US")} ${count === 1 ? one : many}`);
  return `${parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`}.`;
}

/** After "Send again". */
export function againText(email: string, after: AgencyState): string {
  return `Invitation of ${email}: ${emailsText(invitationsOf(after, [email]), emailsInvitations(after))}`;
}

/** What happened to a whole list of addresses, in the server's own numbers. */
export function invitedText({ state, invited, already_here: here, already_invited: before }: InviteManyResult, emails: readonly string[]): string {
  return [
    invited === 0 ? "Nobody new was invited." : `${peopleText(invited)} ${invited === 1 ? "is" : "are"} invited. ${emailsText(invitationsOf(state, emails), emailsInvitations(state))}`,
    ...(here === 0 ? [] : [`${peopleText(here)} already ${here === 1 ? "works" : "work"} here.`]),
    ...(before === 0 ? [] : [`${peopleText(before)} ${before === 1 ? "was" : "were"} invited already.`]),
  ].join(" ");
}

/** Back in Settings afterwards, where the invitation is. Without it a new account lands on the homepage. */
const AFTERWARDS = `redirect_url=${encodeURIComponent("/dashboard?view=profile")}`;

/** Opens the owner's own email program with the message written; nothing is sent from here. */
export function mailTo(email: string, agencyName: string): string {
  const text = [
    `You are invited to ${agencyName}'s workspace on Evalative.`,
    `Create your account here, with exactly this email address (${email}):\n${SITE_URL}/sign-up?${AFTERWARDS}`,
    `Already have an account? Log in here:\n${SITE_URL}/sign-in?${AFTERWARDS}`,
    "Then press Join in Settings.",
  ].join("\n\n");
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Join ${agencyName} on Evalative`)}&body=${encodeURIComponent(text)}`;
}
