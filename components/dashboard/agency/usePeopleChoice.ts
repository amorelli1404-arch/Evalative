"use client";

/**
 * components/dashboard/agency/usePeopleChoice.ts
 *
 * Whose work the lists show, as chosen with PeopleFilter.tsx. The choice is
 * kept in AgencyProvider and holds on every page; the rule is in
 * lib/agency/workScope.ts. Lists are filtered where they are shown: names,
 * forms and links go on using everything the person can see.
 */

import { useMemo, useSyncExternalStore } from "react";
import type { PersonOption } from "../../../lib/agency/teamNames";
import { EVERYONE, choiceWords, isChosen, isNobodys, isYours, peopleChoices, scopeOf } from "../../../lib/agency/workScope";
import type { WorkKind } from "../../../lib/api/agency";
import { useProperties } from "../../../lib/api/hooks";
import { isLocalId } from "../../../lib/localPortfolio";
import { useAgencyAccount } from "./AgencyAccountProvider";
import { useAgency } from "./AgencyProvider";

type RecordKind = Exclude<WorkKind, "home">;

const neverChanges = () => () => undefined;
const noPeople = () => 0;

export interface PeopleChoice {
  /** Empty where there is nothing to choose. */
  options: readonly PersonOption[];
  choice: string;
  choose: (choice: string) => void;
  /** For above a list or in its title; null while everyone's work is shown. */
  name: string | null;
  /** In place of a list the choice leaves empty; null while everyone's work is shown. */
  nothing: string | null;
  /** What is shown is the reader's own work, so it can be called theirs. */
  isYours: boolean;
  isShown: (kind: RecordKind, id: string) => boolean;
  /** After adding something of one's own: back to everyone where the choice would hide it. */
  showOwn: () => void;
  /** Nobody looks after it, whatever is chosen. */
  isNobodys: (kind: RecordKind, id: string) => boolean;
}

export function usePeopleChoice(): PeopleChoice {
  const { state, session } = useAgencyAccount();
  const { peopleChoice: choice, setPeopleChoice: choose } = useAgency();
  const version = useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getPeopleVersion ?? noPeople, noPeople);
  return useMemo(() => {
    const words = choiceWords(state, choice);
    const personOf = (kind: RecordKind, id: string) => session?.personOf({ kind, key: encodeURIComponent(id) });
    const isTheirs = isChosen(state, choice);
    const hasNobody = isNobodys(state?.team ?? []);
    return {
      options: session === null ? [] : peopleChoices(state),
      choice,
      choose,
      name: words?.name ?? null,
      nothing: words?.nothing ?? null,
      isYours: words === null ? isYours(scopeOf(state)) : words.isMine,
      isShown: (kind: RecordKind, id: string) => isTheirs(personOf(kind, id)),
      showOwn: () => { if (!isTheirs(undefined)) choose(EVERYONE); },
      isNobodys: (kind: RecordKind, id: string) => hasNobody(personOf(kind, id)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when somebody else looks after something
  }, [state, session, choice, choose, version]);
}

/** Whether the choice shows a home. A home counts for the person who looks after the home itself, not for its client's. */
export function useIsHomeShown(): (propertyId: string) => boolean {
  const { state } = useAgencyAccount();
  const { choice, isShown } = usePeopleChoice();
  const { properties } = useProperties();
  return useMemo(() => {
    const people = new Map((properties ?? []).map(({ id, assigned_to }) => [id, assigned_to]));
    const isTheirs = isChosen(state, choice);
    return (propertyId) => (isLocalId(propertyId) ? isShown("property", propertyId) : isTheirs(people.get(propertyId)));
  }, [state, choice, isShown, properties]);
}

/** "Valuations · Ann Lee" */
export const titled = (title: string, name: string | null): string => (name === null ? title : `${title} · ${name}`);
