"use client";

/**
 * components/dashboard/clients/ClientFor.tsx
 *
 * Whose a new client is, where an agency keeps work apart: an owner can add
 * one for anybody, a manager for somebody in their team. An agent's own
 * clients are always theirs, so an agent is not asked.
 */

import { useState } from "react";
import { personOptions } from "../../../lib/agency/teamNames";
import { peopleToGiveTo } from "../../../lib/agency/workScope";
import type { AgencyPerson } from "../../../lib/api/agency";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useClientPeople } from "../agency/useWorkScope";
import { SelectField } from "../personal/fields";

/** Null chooses the person signed in, which is what the form starts with. */
export interface ClientForChoice {
  person: AgencyPerson | null;
  people: readonly AgencyPerson[];
  choose: (personId: string) => void;
}

export function useClientFor(): ClientForChoice {
  const { state } = useAgencyAccount();
  const { scope } = useClientPeople();
  const [personId, choose] = useState("");
  const team = state?.team ?? [];
  const people = scope === null || scope === "own" ? [] : peopleToGiveTo(scope, team, null).filter((person) => !person.is_you);
  return { person: people.find(({ id }) => id === personId) ?? null, people, choose };
}

export default function ClientFor({ person, people, choose }: ClientForChoice) {
  const { state } = useAgencyAccount();
  const { nameOf } = useClientPeople();
  if (people.length === 0) return null;
  return <SelectField label="For" value={person?.id ?? ""} onChange={choose} emptyLabel="Me" options={personOptions(people, state?.teams ?? [], nameOf)} hint="Who looks after this client." />;
}
