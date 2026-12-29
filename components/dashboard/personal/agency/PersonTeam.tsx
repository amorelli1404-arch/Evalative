"use client";

import { useEffect, useRef, useState } from "react";
import type { AgencyApi, AgencyPerson, AgencyState, AgencyTeam } from "../../../../lib/api/agency";
import { SecondaryButton } from "../../cards";
import { TextAction } from "../../ui";
import { SelectField } from "../fields";
import { Tick } from "../leads/controls";
import { PROBLEM } from "./rows";
import { useAgencyAction } from "./useAgencyAction";

interface PersonTeamProps {
  person: AgencyPerson;
  teams: readonly AgencyTeam[];
  onSaved: (text: string) => void;
  onCancel: () => void;
}

/** Whoever stops managing does so before they change team, so they never manage the new one for a moment. */
async function save(api: AgencyApi, person: AgencyPerson, teamId: string | null, isManager: boolean): Promise<AgencyState> {
  const stopped = person.is_manager && !isManager ? await api.setManager(person.id, false) : null;
  const moved = teamId === (person.team_id ?? null) ? stopped : await api.setTeam(person.id, teamId);
  const manages = moved?.team.find(({ id }) => id === person.id)?.is_manager ?? person.is_manager;
  return moved === null || manages !== isManager ? api.setManager(person.id, isManager) : moved;
}

/** An owner says which team somebody is in, and whether they manage it. */
export default function PersonTeam({ person, teams, onSaved, onCancel }: PersonTeamProps) {
  const { act, isBusy, problem } = useAgencyAction();
  const [teamId, setTeamId] = useState(person.team_id ?? "");
  const [isTicked, setIsTicked] = useState(person.is_manager);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { form.current?.querySelector("select")?.focus(); }, []);
  const name = person.name ?? person.email;
  const team = teams.find(({ id }) => id === teamId);
  const isManager = team !== undefined && isTicked;
  const isSame = (team?.id ?? null) === (person.team_id ?? null) && isManager === person.is_manager;

  const submit = async () => {
    if (isSame) return onCancel();
    if (await act((api) => save(api, person, team?.id ?? null, isManager))) onSaved(team === undefined ? `${name} is in no team now.` : `${name} ${isManager ? "manages" : "is in"} ${team.name} now.`);
  };
  return (
    <form ref={form} noValidate aria-label={`Team of ${name}`} className="basis-full flex max-w-md flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <SelectField label="Team" value={teamId} onChange={setTeamId} emptyLabel="No team" options={teams.map(({ id, name: label }) => ({ value: id, label }))} />
      {team !== undefined && <div><Tick label="Manager of this team" about={name} isOn={isTicked} onChange={setIsTicked} /></div>}
      {problem && <p role="alert" style={PROBLEM}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" type="submit" isBusy={isBusy}>{isBusy ? "Saving…" : "Save"}</SecondaryButton>
        {!isBusy && <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>}
      </div>
    </form>
  );
}
