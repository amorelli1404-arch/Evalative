"use client";

/**
 * components/dashboard/personal/agency/TeamsPart.tsx
 *
 * The agency's teams or offices. An owner adds, renames and deletes them;
 * who is in which is set beside each person (PersonRow.tsx). Everybody else
 * sees which there are. By themselves teams hide nothing (PrivacyPart.tsx).
 */

import { useEffect, useRef, useState } from "react";
import type { AgencyPerson, AgencyState, AgencyTeam } from "../../../../lib/api/agency";
import { nameToPick, sharedNames } from "../../../../lib/agency/teamNames";
import { SecondaryButton } from "../../cards";
import { TextAction } from "../../ui";
import { TextField } from "../fields";
import Part from "../Part";
import ConfirmStep from "./ConfirmStep";
import { BODY, NAME, PROBLEM, ROW, countOf } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

const MAX_NAME = 80;
const NO_NAME = "Enter a name, such as North office.";
type Say = (text: string) => void;

function AddTeam({ onStatus }: { onStatus: Say }) {
  const { act, isBusy, problem } = useAgencyAction();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const add = async () => {
    const wanted = name.trim();
    if (wanted === "") return setError(NO_NAME);
    setError(undefined);
    if (await act((api) => api.addTeam(wanted))) {
      setName("");
      onStatus(`${wanted} was added. Choose who is in it beside each person.`);
    }
  };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void add(); }}>
      <div className="max-w-md">
        <TextField label="New team or office" hint="Then choose its people and its manager in the list under Team." error={error ?? problem ?? undefined} isErrorAlert value={name} onChange={setName} maxLength={MAX_NAME} />
      </div>
      <div><SecondaryButton size="md" type="submit" isBusy={isBusy}>{isBusy ? "Adding…" : "Add"}</SecondaryButton></div>
    </form>
  );
}

function RenameTeam({ team, onDone, onCancel }: { team: AgencyTeam; onDone: Say; onCancel: () => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const [name, setName] = useState(team.name);
  const [error, setError] = useState<string | undefined>(undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { form.current?.querySelector("input")?.focus(); }, []);
  const rename = async () => {
    const wanted = name.trim();
    if (wanted === "") return setError(NO_NAME);
    if (wanted === team.name) return onCancel();
    setError(undefined);
    if (await act((api) => api.renameTeam(team.id, wanted))) onDone(`${team.name} is called ${wanted} now.`);
  };
  return (
    <form ref={form} noValidate className="basis-full flex max-w-md flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void rename(); }}>
      <TextField label={`New name for ${team.name}`} error={error ?? problem ?? undefined} isErrorAlert value={name} onChange={setName} maxLength={MAX_NAME} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" type="submit" isBusy={isBusy}>{isBusy ? "Saving…" : "Save"}</SecondaryButton>
        {!isBusy && <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>}
      </div>
    </form>
  );
}

interface TeamRowProps {
  team: AgencyTeam;
  people: readonly AgencyPerson[];
  managers: string;
  isOwner: boolean;
  isPrivate: boolean;
  onStatus: Say;
  /** Said when its row is gone. */
  onGone: Say;
}

function TeamRow({ team, people, managers, isOwner, isPrivate, onStatus, onGone }: TeamRowProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const [isRenaming, setIsRenaming] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const close = () => {
    setIsRenaming(false);
    row.current?.focus();
  };
  const remove = async () => {
    if (await act((api) => api.deleteTeam(team.id))) onGone(`${team.name} was deleted.`);
  };
  return (
    <li ref={row} tabIndex={-1} className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" style={ROW}>
      <div className="min-w-0">
        <p className="break-words" style={NAME}>{team.name}</p>
        <p className="break-words" style={BODY}>{countOf(people.length, "person", "people")} · {managers === "" ? "No manager" : `Managed by ${managers}`}</p>
      </div>
      {isOwner && !isRenaming && (
        <div className="max-w-full flex flex-wrap items-center gap-x-4 gap-y-2">
          <TextAction onClick={() => setIsRenaming(true)}>Rename<span className="sr-only"> {team.name}</span></TextAction>
          <ConfirmStep
            trigger={(ask) => <TextAction onClick={ask}>Delete<span className="sr-only"> {team.name}</span></TextAction>}
            question={`Delete ${team.name}?`}
            confirm={`Delete ${team.name}`}
            cancel="Cancel"
            isBusy={isBusy}
            onConfirm={() => void remove()}
          >
            Its people stay in the agency, without a team, and keep their clients and work.{isPrivate && " Its manager then sees only their own."}
          </ConfirmStep>
        </div>
      )}
      {isRenaming && <RenameTeam team={team} onCancel={close} onDone={(text) => { close(); onStatus(text); }} />}
      {problem && <p role="alert" className="basis-full" style={PROBLEM}>{problem}</p>}
    </li>
  );
}

export default function TeamsPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: Say }) {
  const list = useRef<HTMLUListElement>(null);
  const { team: people, teams, is_private: isPrivate } = state;
  const isOwner = state.role === "owner";
  if (!isOwner && teams.length === 0) return null;
  const shared = sharedNames(people);
  const say = (text: string) => { onStatus(text); list.current?.focus(); };
  return (
    <Part title="Teams and offices" description="A person is in one team at most." saved={saved}>
      <p style={BODY}>{isPrivate ? "A manager sees and changes their own work and the work of everybody in their team." : "Teams hide nothing yet. Everybody still sees everything."}</p>
      {isOwner && <AddTeam onStatus={onStatus} />}
      <ul ref={list} tabIndex={-1} aria-label="Teams and offices">
        {teams.map((team) => {
          const members = people.filter(({ team_id: teamId }) => teamId === team.id);
          const managers = members.filter(({ is_manager: isManager }) => isManager).map((person) => (person.is_you ? "you" : nameToPick(person, shared))).join(", ");
          return <TeamRow key={team.id} team={team} people={members} managers={managers} isOwner={isOwner} isPrivate={isPrivate} onStatus={onStatus} onGone={say} />;
        })}
      </ul>
    </Part>
  );
}
