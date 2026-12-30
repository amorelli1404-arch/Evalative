/**
 * components/dashboard/personal/agency/InvitedElsewhere.tsx
 *
 * For somebody who works in one agency and is invited by another. Nobody can
 * be in two, so there is no button to join: it says what has to happen first.
 */

import type { AgencyState } from "../../../../lib/api/agency";
import { Notice } from "../../cards";

/** What is really open to them: an agency keeps an owner, so its only one cannot just leave (PersonRow, DeleteAgencyPart). */
function whatToDo({ role, team }: AgencyState, current: string, inviting: string): string {
  const isOnlyOwner = role === "owner" && team.filter((person) => person.role === "owner").length === 1;
  if (!isOnlyOwner) return `You work in ${current} now, and a person can be in one workspace only. Leave it first, then come back here to join.`;
  const start = `You are the only owner of ${current}, and a person can be in one workspace only.`;
  return team.length > 1
    ? `${start} Make somebody else an owner under Team, then leave it and come back here to join.`
    : `${start} Nobody else works there, so it has to be deleted before you can join. “Delete the agency” further down on this page says how. If you delete your own account for this, ask ${inviting} to invite you again.`;
}

export default function InvitedElsewhere({ state }: { state: AgencyState }) {
  const { agency, invitations_for_you: invitations } = state;
  if (agency === null) return null;
  return invitations.map(({ id, agency_name: name }) => (
    <Notice key={id} title={`${name} invited you to its workspace.`}>{whatToDo(state, agency.agency_name, name)}</Notice>
  ));
}
