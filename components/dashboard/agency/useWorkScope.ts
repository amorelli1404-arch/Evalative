"use client";

/**
 * components/dashboard/agency/useWorkScope.ts
 *
 * Whose work the person signed in sees, where their agency keeps work apart
 * (lib/agency/workScope.ts), and who looks after a client there. Everywhere
 * else the scope is null and every client counts as the person's own.
 */

import { useMemo, useSyncExternalStore } from "react";
import { nameToPick, sharedNames } from "../../../lib/agency/teamNames";
import { WHOSE_WORK, canBeWithColleague, scopeOf, type WorkScope } from "../../../lib/agency/workScope";
import type { AgencyPerson } from "../../../lib/api/agency";
import type { Client, IsSamePerson } from "../../../lib/clients";
import { useAgencyAccount } from "./AgencyAccountProvider";

const neverChanges = () => () => undefined;
const noPeople = () => 0;

export const useWorkScope = (): WorkScope | null => scopeOf(useAgencyAccount().state);

/** For above the title of a page: whose work it shows. Nothing where everybody in the agency sees everything. */
export function useWhoseWork(): string | undefined {
  const scope = useWorkScope();
  return scope === null ? undefined : WHOSE_WORK[scope];
}

/** Whether what is missing from the lists here can be with a colleague. */
export const useCanBeElsewhere = (): boolean => canBeWithColleague(useWorkScope());

export interface ClientPeople {
  scope: WorkScope | null;
  /** The person's own id among the agency's people. */
  myId: string | null;
  /** Everybody to choose from by name, with their email address where two share one. */
  nameOf: (person: AgencyPerson) => string;
  /** Who looks after a client: null for nobody. One that was only just added is one's own. */
  personIdOf: (clientId: string) => string | null;
  /** The name of the colleague who looks after a client; null for one's own, and wherever work is not kept apart. */
  agentOf: (client: Pick<Client, "id">) => string | null;
  /** A client to pick from a list, with the agent beside a colleague's. */
  labelOf: (client: Pick<Client, "id" | "name">) => string;
  /** For the check of names: two people can each have a client of one name. Every client counts where work is not kept apart. */
  clientsOf: (personId: string | null) => IsSamePerson;
}

export function useClientPeople(): ClientPeople {
  const { state, session } = useAgencyAccount();
  const version = useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getPeopleVersion ?? noPeople, noPeople);
  return useMemo(() => {
    const scope = scopeOf(state);
    const team = state?.agency ? state.team : [];
    const people = new Map(team.map((person) => [person.id, person]));
    const shared = sharedNames(team);
    const nameOf = (person: AgencyPerson) => nameToPick(person, shared);
    const myId = team.find((person) => person.is_you)?.id ?? null;
    const personIdOf = (clientId: string): string | null => {
      const known = session?.personOf({ kind: "client", key: encodeURIComponent(clientId) });
      return known === undefined ? myId : known;
    };
    const agentOf = ({ id }: Pick<Client, "id">): string | null => {
      if (scope === null || scope === "own") return null;
      const person = people.get(personIdOf(id) ?? "");
      return person === undefined || person.is_you ? null : nameOf(person);
    };
    const labelOf = (client: Pick<Client, "id" | "name">): string => {
      const agent = agentOf(client);
      return agent === null ? client.name : `${client.name} (${agent})`;
    };
    const clientsOf = (personId: string | null): IsSamePerson => ({ id }) => scope === null || personIdOf(id) === personId;
    return { scope, myId, nameOf, personIdOf, agentOf, labelOf, clientsOf };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when somebody else looks after something
  }, [state, session, version]);
}
