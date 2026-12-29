"use client";

/**
 * components/dashboard/personal/PeopleList.tsx
 *
 * The people of an agency in a list. A long one is drawn 25 at a time, and
 * somebody is found by their name, email address or team.
 */

import { useState, type ReactNode, type Ref } from "react";
import { NO_TEAM, findPeople } from "../../../lib/agency/teamNames";
import type { AgencyTeam } from "../../../lib/api/agency";
import { COLORS, SPACE, TYPE } from "../theme";
import Pages, { PAGE, firstOnPage } from "./Pages";
import { SelectField, TextField } from "./fields";

const MAX_TEXT = 120;

interface Listed {
  id: string;
  name: string | null;
  email: string;
  team_id?: string | null;
}

function foundText(count: number): string {
  if (count === 0) return "Nobody found.";
  return count === 1 ? "1 person found." : `${count.toLocaleString("en-US")} people found.`;
}

interface PeopleListProps<P extends Listed> {
  label: string;
  people: readonly P[];
  teams: readonly AgencyTeam[];
  /** One person's row, by itself in the list. */
  row: (person: P, index: number) => ReactNode;
  listRef?: Ref<HTMLUListElement>;
}

export default function PeopleList<P extends Listed>({ label, people, teams, row, listRef }: PeopleListProps<P>) {
  const [text, setText] = useState("");
  const [wantedTeam, setTeamId] = useState("");
  const [wantedFirst, setFirst] = useState(0);
  const isLong = people.length > PAGE;
  // A team that was deleted since leaves nothing to choose by.
  const teamId = wantedTeam === NO_TEAM || teams.some(({ id }) => id === wantedTeam) ? wantedTeam : "";
  const found = isLong ? findPeople(people, text, teamId) : people;
  const first = firstOnPage(wantedFirst, found.length);
  const isFiltered = isLong && (text.trim() !== "" || teamId !== "");
  return (
    <div className={SPACE.block}>
      {isLong && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Find by name or email" value={text} onChange={(next) => { setText(next); setFirst(0); }} maxLength={MAX_TEXT} />
          {teams.length > 0 && <SelectField label="Team" value={teamId} onChange={(next) => { setTeamId(next); setFirst(0); }} emptyLabel="All teams" options={[...teams.map(({ id, name }) => ({ value: id, label: name })), { value: NO_TEAM, label: "No team" }]} />}
        </div>
      )}
      {isLong && <p role="status" className={isFiltered ? "" : "sr-only"} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{isFiltered ? foundText(found.length) : ""}</p>}
      <ul ref={listRef} tabIndex={-1} aria-label={label}>
        {found.slice(first, first + PAGE).map(row)}
      </ul>
      <Pages first={first} count={found.length} onFirst={setFirst} />
    </div>
  );
}
