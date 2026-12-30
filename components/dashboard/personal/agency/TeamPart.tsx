"use client";

/**
 * components/dashboard/personal/agency/TeamPart.tsx
 *
 * Who works in the agency's workspace. An owner invites and removes people
 * and says who else is an owner and who is in which team, and sees how much
 * room the agency uses; an agent sees the team and can leave.
 */

import { useRef } from "react";
import type { AgencyState } from "../../../../lib/api/agency";
import { roomUsedText } from "../../../../lib/agency/room";
import { sharedNames } from "../../../../lib/agency/teamNames";
import { WORKSPACE_ANCHORS } from "../../../../lib/workspaceNav";
import Part from "../Part";
import PeopleList from "../PeopleList";
import Invitations from "./Invitations";
import InvitePart from "./InvitePart";
import PersonRow from "./PersonRow";
import { BODY } from "./rows";

/** "3 of 10 seats used", or only how many there are where the agency has no limit. */
function seatsText(used: number, limit: number | null, hasOpenInvitations: boolean): string {
  const count = limit === null ? `${used} ${used === 1 ? "person" : "people"}` : `${used} of ${limit} seats used`;
  return `${count}${hasOpenInvitations ? ", open invitations included" : ""}.`;
}

export default function TeamPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: (text: string) => void }) {
  const { agency, team, teams, invitations, seats_used: used, seat_limit: limit, room } = state;
  const list = useRef<HTMLUListElement>(null);
  const openInvitations = useRef<HTMLUListElement>(null);
  if (agency === null) return null;
  // The row that held the pressed button is gone, so the keyboard goes to the list.
  const say = (text: string) => { onStatus(text); list.current?.focus(); };
  // The invitations are redrawn first. After the last one is withdrawn there is no list of them.
  const sayByInvitations = (text: string) => {
    onStatus(text);
    window.requestAnimationFrame(() => (openInvitations.current ?? list.current)?.focus());
  };
  const isOwner = state.role === "owner";
  return (
    <Part id={WORKSPACE_ANCHORS.team} title="Team" description={seatsText(used, limit, invitations.length > 0)} saved={saved}>
      {isOwner && room != null && <p style={BODY}>{roomUsedText(room)}</p>}
      {isOwner && <InvitePart state={state} agency={agency} onStatus={onStatus} onInvited={sayByInvitations} />}
      {isOwner && sharedNames(team).map((name) => <p key={name} style={BODY}>Two people are called {name}. Ask one of them to add a middle initial to their name under “You on reports”, so leads and deals find the right person.</p>)}
      <PeopleList label="People in the workspace" listRef={list} people={team} teams={teams} row={(person) => <PersonRow key={person.id} person={person} state={state} agencyName={agency.agency_name} onStatus={onStatus} onGone={say} />} />
      <Invitations state={state} agencyName={agency.agency_name} listRef={openInvitations} onStatus={onStatus} onGone={sayByInvitations} />
    </Part>
  );
}
