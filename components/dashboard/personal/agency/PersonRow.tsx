"use client";

import { useRef, useState } from "react";
import type { AgencyPerson, AgencyState } from "../../../../lib/api/agency";
import { SecondaryButton } from "../../cards";
import { TextAction } from "../../ui";
import LeaveStep from "./LeaveStep";
import PersonTeam from "./PersonTeam";
import RoleStep from "./RoleStep";
import { BODY, NAME, PROBLEM, ROW } from "./rows";
import { useAgencyAction } from "./useAgencyAction";
import { useUnsavedStop } from "./useUnsavedStop";

interface PersonRowProps {
  person: AgencyPerson;
  state: AgencyState;
  agencyName: string;
  onStatus: (text: string) => void;
  /** Said when their row is gone, which moves the keyboard to the list. */
  onGone: (text: string) => void;
}

/** What somebody is here: "Agent · North office, manager · ann@example.com". */
function describe(person: AgencyPerson, state: AgencyState): string {
  const team = state.teams.find(({ id }) => id === person.team_id);
  return [
    person.role === "owner" ? "Owner" : "Agent",
    ...(team === undefined ? [] : [`${team.name}${person.is_manager ? ", manager" : ""}`]),
    ...(person.name ? [person.email] : []),
  ].join(" · ");
}

/** One person of the agency, with what an owner can change about them and what everybody can about themselves. */
export default function PersonRow({ person, state, agencyName, onStatus, onGone }: PersonRowProps) {
  const { act, isBusy, problem, setProblem } = useAgencyAction();
  const [isChoosingTeam, setIsChoosingTeam] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const { held, stopIfUnsaved } = useUnsavedStop(row);
  const name = person.name ?? person.email;
  const { team, teams, is_private: isPrivate } = state;
  const isOwner = state.role === "owner";
  const isLastOwner = person.role === "owner" && team.filter(({ role }) => role === "owner").length === 1;
  const canGo = (isOwner || person.is_you) && !isLastOwner;
  const canChooseTeam = isOwner && teams.length > 0;

  /** The pressed button is gone afterwards, so the keyboard goes to the row. In a list of one team that row can be gone too. */
  const say = (text: string) => {
    onStatus(text);
    window.requestAnimationFrame(() => (row.current === null ? onGone(text) : row.current.focus()));
  };
  const changeRole = async () => {
    const role = person.role === "owner" ? "agent" : "owner";
    if (await act((api) => api.setRole(person.id, role))) say(`${person.is_you ? "You are" : `${name} is`} now an ${role}.`);
  };
  const leave = async () => {
    setProblem(null);
    if (!await stopIfUnsaved()) await go();
  };
  const go = async (heir?: AgencyPerson) => {
    if (!await act((api) => api.removePerson(person.id, heir?.id))) return;
    if (person.is_you) onGone(`You left ${agencyName}.`);
    else onGone(`${name} was removed.${heir === undefined ? "" : ` ${heir.is_you ? "You look" : `${heir.name ?? heir.email} looks`} after their work now.`}`);
  };
  const closeTeam = () => {
    setIsChoosingTeam(false);
    row.current?.focus();
  };
  return (
    <li ref={row} tabIndex={-1} className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" style={ROW}>
      <div className="min-w-0">
        <p className="break-words" style={NAME}>{name}{person.is_you ? " (you)" : ""}</p>
        <p className="break-words" style={BODY}>{describe(person, state)}</p>
      </div>
      {(canGo || canChooseTeam) && !isChoosingTeam && (
        <div className="max-w-full flex flex-wrap items-center gap-x-4 gap-y-2">
          {canChooseTeam && <TextAction onClick={() => setIsChoosingTeam(true)}>{person.team_id ? "Change team" : "Choose a team"}<span className="sr-only"> of {name}</span></TextAction>}
          {/* A new step after the change, so the question closes. */}
          {canGo && isOwner && <RoleStep key={person.role} person={person} isPrivate={isPrivate} isBusy={isBusy} onConfirm={() => void changeRole()} />}
          {canGo && <LeaveStep person={person} team={team} teams={teams} agencyName={agencyName} isPrivate={isPrivate} isBusy={isBusy} onConfirm={(heir) => void (person.is_you ? leave() : go(heir))} />}
        </div>
      )}
      {isChoosingTeam && <PersonTeam person={person} teams={teams} onCancel={closeTeam} onSaved={(text) => { closeTeam(); say(text); }} />}
      {(problem ?? held) && (
        <div data-held="" className="basis-full flex flex-wrap items-center gap-x-4 gap-y-3">
          <p role="alert" className="min-w-0 break-words" style={PROBLEM}>{problem ?? held}</p>
          {held !== null && <SecondaryButton size="md" isBusy={isBusy} onClick={() => void go()}>Leave without saving</SecondaryButton>}
        </div>
      )}
    </li>
  );
}
