"use client";

/**
 * components/dashboard/personal/agency/InviteCheck.tsx
 *
 * The look at a list before anybody is invited: who will be, who is left out
 * and why, which teams are new, and whether there are seats for everybody.
 */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { INVITE_FIELDS, MAX_INVITES, checkInvites, toSend, type InviteList, type InvitePerson, type LeftOut } from "../../../../lib/agency/inviteList";
import type { AgencyState, InviteManyResult } from "../../../../lib/api/agency";
import { BOOK_DEMO } from "../../../../lib/plan";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";
import { SecondaryButton } from "../../cards";
import { COLORS, SPACE } from "../../theme";
import { PrimaryButton, TextAction } from "../../ui";
import { ColumnMapping } from "../../valuations/csvParts";
import Pages, { PAGE, firstOnPage } from "../Pages";
import PeopleList from "../PeopleList";
import { Tick } from "../leads/controls";
import { emailsInvitations, invitedText, peopleText } from "./inviteWords";
import { BODY, NAME, PROBLEM, ROW } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

/** Above this the emails can take more than a day: the server sends an agency without its own plan only so many. */
const BIG_LIST = 20;
const NO_TEAMS: AgencyState["teams"] = [];

function PersonToInvite({ person, hasTeam }: { person: InvitePerson; hasTeam: boolean }) {
  const about = [...(person.name === null ? [] : [person.email]), ...(hasTeam && person.team !== null ? [person.team] : [])].join(" · ");
  return (
    <li className="py-2.5" style={ROW}>
      <p className="break-words" style={NAME}>{person.name ?? person.email}</p>
      {about !== "" && <p className="break-words" style={BODY}>{about}</p>}
    </li>
  );
}

function LeftOutList({ rows }: { rows: readonly LeftOut[] }) {
  const [wantedFirst, setFirst] = useState(0);
  if (rows.length === 0) return null;
  const first = firstOnPage(wantedFirst, rows.length);
  return (
    <div className={SPACE.stack}>
      <p style={NAME}>{peopleText(rows.length)} left out:</p>
      <ul aria-label="Left out">
        {rows.slice(first, first + PAGE).map(({ line, text, reason }, index) => (
          <li key={first + index} className="py-2.5 break-words" style={{ ...ROW, ...BODY }}><span style={{ color: COLORS.ink }}>Line {line}: {text}</span><br />{reason}</li>
        ))}
      </ul>
      <Pages first={first} count={rows.length} onFirst={setFirst} />
    </div>
  );
}

/** Why the list cannot be invited as it is, or null. */
function Obstacle({ count, free }: { count: number; free: number }) {
  if (count > MAX_INVITES) return <p style={PROBLEM}>Up to {MAX_INVITES} people can be invited at once. Change the list, and invite the others after that.</p>;
  if (count <= free) return null;
  return (
    <p style={PROBLEM}>
      {free === 1 ? "1 seat is" : `${free.toLocaleString("en-US")} seats are`} free, and this list needs {count.toLocaleString("en-US")}. Take some people off the list, or <Link href={BOOK_DEMO.href} className="underline underline-offset-4" style={{ color: COLORS.ink }}>ask us for custom pricing</Link>.
    </p>
  );
}

function BeforeSending({ agencyName, count, isEmailed }: { agencyName: string; count: number; isEmailed: boolean }) {
  if (!isEmailed) return <p style={BODY}>Evalative does not send the email: let them know yourself.</p>;
  return <p style={BODY}>Evalative emails each of them an invitation in {agencyName}&apos;s name.{count > BIG_LIST && " Big lists can take a few days, because only so many emails go out each day."}</p>;
}

interface InviteCheckProps {
  list: InviteList;
  state: AgencyState;
  agency: NonNullable<AgencyState["agency"]>;
  onBack: () => void;
  onDone: (text: string) => void;
  onCancel: () => void;
}

export default function InviteCheck({ list, state, agency, onBack, onDone, onCancel }: InviteCheckProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const { retry: readAgain } = useAgencyAccount();
  const [mapping, setMapping] = useState(list.mapping);
  const [isAddingTeams, setIsAddingTeams] = useState(true);
  const summary = useRef<HTMLParagraphElement>(null);
  useEffect(() => { summary.current?.focus(); }, []);
  const { people, leftOut, newTeams } = useMemo(() => checkInvites({ rows: list.rows, mapping }, state), [list, mapping, state]);
  const count = people.length;
  const free = state.seat_limit === null ? Infinity : Math.max(0, state.seat_limit - state.seats_used);
  const isEmailed = emailsInvitations(state);
  const canInvite = count > 0 && count <= Math.min(MAX_INVITES, free);
  // After a refusal the pressed button can be gone, and the keyboard would start at the top of the page.
  useEffect(() => { if (!canInvite && document.activeElement === document.body) summary.current?.focus(); }, [canInvite]);

  const invite = async () => {
    let answer: InviteManyResult | null = null as InviteManyResult | null;
    const after = await act(async (api) => {
      answer = await api.inviteMany(agency.id, toSend(people, isAddingTeams), isAddingTeams && newTeams.length > 0);
      return answer.state;
    });
    // Refused: with today's teams, seats and people the check above shows what is in the way.
    if (after === null || answer === null) return readAgain();
    onDone(invitedText(answer, people.map(({ email }) => email)));
  };
  return (
    <>
      <p ref={summary} tabIndex={-1} role="status" style={NAME}>{count === 0 ? "There is nobody new to invite." : `${peopleText(count)} ${canInvite ? "will be invited" : `on this list ${count === 1 ? "is" : "are"} new`}.`}</p>
      {list.isUnsure && list.headers !== null && (
        <div className={SPACE.stack}>
          <p style={BODY}>Check which column holds what. A column you do not choose is not used.</p>
          <ColumnMapping fields={INVITE_FIELDS} table={{ headers: list.headers, rows: list.rows }} mapping={mapping} onChange={setMapping} />
        </div>
      )}
      {count > 0 && <PeopleList label="People who will be invited" people={people} teams={NO_TEAMS} row={(person) => <PersonToInvite key={person.id} person={person} hasTeam={isAddingTeams || !person.isNewTeam} />} />}
      {newTeams.length > 0 && (
        <div>
          <p className="break-words" style={BODY}>{isAddingTeams ? "These teams will be added" : "These teams will not be added, and their people start without a team"}: {newTeams.join(", ")}.</p>
          <Tick label="Add these teams" isOn={isAddingTeams} onChange={setIsAddingTeams} />
        </div>
      )}
      <LeftOutList rows={leftOut} />
      <Obstacle count={count} free={free} />
      {canInvite && <BeforeSending agencyName={agency.agency_name} count={count} isEmailed={isEmailed} />}
      {problem && <p role="alert" style={PROBLEM}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {canInvite && <PrimaryButton isBusy={isBusy} onClick={() => void invite()}>{isBusy ? "Inviting…" : `Invite ${peopleText(count)}`}</PrimaryButton>}
        {!isBusy && <SecondaryButton size="md" onClick={onBack}>Change the list</SecondaryButton>}
        {!isBusy && <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>}
      </div>
    </>
  );
}
