"use client";

/**
 * components/dashboard/agency/WorkPerson.tsx
 *
 * Who looks after a client, listing, valuation, task or home, and giving it
 * to a colleague. Shown only where an agency has more than one person. An
 * owner can give anything; everybody else what is their own, and a manager
 * also their team's. The server decides both (routes/agency_work.py) and what
 * goes along.
 */

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { nameToPick, personOptions, sharedNames } from "../../../lib/agency/teamNames";
import { canGiveAway, peopleToGiveTo, type WorkScope } from "../../../lib/agency/workScope";
import type { AgencyPerson, WorkItem, WorkKind } from "../../../lib/api/agency";
import { useProperties } from "../../../lib/api/hooks";
import { isLocalId } from "../../../lib/localPortfolio";
import { SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useAgencyAccount } from "./AgencyAccountProvider";
import { useGiveWork } from "./useGiveWork";
import { useWorkScope } from "./useWorkScope";

const GOES_ALONG: Record<WorkKind, string> = {
  client: "Their listings, valuations and properties go along.",
  listing: "Its property goes along.",
  valuation: "Its property goes along.",
  task: "",
  property: "Its figures and notes go along.",
  home: "Its figures and notes go along.",
};
/** What giving something away changes for whoever gives it, where work is kept apart. */
const AFTERWARDS: Record<WorkScope, string> = {
  own: "You no longer see it after that. Only they, their manager or an owner can give it back.",
  team: "You see it for as long as it is with you or your team.",
  all: "",
};
/** The key of a home that was looked up is its id. Everything else is a record. */
const itemOf = (kind: WorkKind, id: string): WorkItem => ({ kind, key: kind === "home" ? id : encodeURIComponent(id) });
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const neverChanges = () => () => undefined;
const noPeople = () => 0;

/** Who looks after a record: null for nobody, undefined where that is not known or nobody else works here. */
export function useWorkPeople(): (kind: Exclude<WorkKind, "home">, id: string) => AgencyPerson | null | undefined {
  const { state, session } = useAgencyAccount();
  const version = useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getPeopleVersion ?? noPeople, noPeople);
  return useMemo(() => {
    const team = new Map((state?.agency ? state.team : []).map((person) => [person.id, person]));
    return (kind, id) => {
      if (session === null || team.size < 2) return undefined;
      const personId = session.personOf({ kind, key: encodeURIComponent(id) });
      return personId === undefined ? undefined : team.get(personId ?? "") ?? null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when somebody else looks after something
  }, [state, session, version]);
}

interface GiveFormProps {
  item: WorkItem;
  current: AgencyPerson | null;
  onDone: (message: string) => void;
  onCancel: () => void;
}

function GiveForm({ item, current, onDone, onCancel }: GiveFormProps) {
  const { state } = useAgencyAccount();
  const scope = useWorkScope();
  const giveWork = useGiveWork();
  const [chosenId, setChosenId] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => { formRef.current?.querySelector("select")?.focus(); }, []);
  const team = state?.team ?? [];
  const shared = sharedNames(team);
  const nameOf = (person: AgencyPerson): string => (person.is_you ? "Me" : nameToPick(person, shared));
  const people = peopleToGiveTo(scope, team, current);
  const chosen = people.find((person) => person.id === chosenId);

  const give = async () => {
    if (chosen === undefined) {
      setProblem("Choose a person first.");
      return;
    }
    if (isBusy) return;
    setIsBusy(true);
    setProblem(null);
    const wrong = await giveWork(item, chosen.id);
    if (wrong === null) onDone(chosen.is_you ? "You look after this now." : `${nameOf(chosen)} looks after this now.`);
    else {
      setProblem(wrong);
      setIsBusy(false);
    }
  };

  const afterwards = scope === null ? (state?.role === "owner" ? "" : "Only they or an owner can give it back.") : AFTERWARDS[scope];
  const hint = [GOES_ALONG[item.kind], afterwards].filter(Boolean).join(" ");
  return (
    <div ref={formRef} className="mt-2 flex max-w-md flex-col gap-3">
      <SelectField label="Give to" value={chosenId} onChange={(value) => { setChosenId(value); setProblem(null); }} emptyLabel="Choose a person" hint={hint || undefined} error={problem ?? undefined} isErrorAlert options={personOptions(people, state?.teams ?? [], nameOf)} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" isBusy={isBusy} onClick={() => void give()}>{isBusy ? "Giving" : "Give"}</SecondaryButton>
        {!isBusy && <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>}
      </div>
    </div>
  );
}

interface PersonRowProps {
  item: WorkItem;
  person: AgencyPerson | null;
  /** The client this goes with. Then the client is what is given. */
  clientName?: string | null;
  /** The element that says what this is, where a page has several. */
  subjectId?: string;
}

function PersonRow({ item, person, clientName = null, subjectId = "" }: PersonRowProps) {
  const { state } = useAgencyAccount();
  const scope = useWorkScope();
  const [isGiving, setIsGiving] = useState(false);
  const [message, setMessage] = useState("");
  const rowRef = useRef<HTMLDivElement>(null);
  const textId = useId();
  const canGive = clientName === null && canGiveAway(scope, state?.role === "owner", state?.team ?? [], person);
  const text = person === null ? "Nobody looks after this" : `Looked after by ${person.is_you ? "you" : person.name || person.email}`;
  const close = (said: string) => {
    setMessage(said);
    setIsGiving(false);
    window.requestAnimationFrame(() => rowRef.current?.focus());
  };
  return (
    <div className="no-print">
      <div ref={rowRef} tabIndex={-1} className="flex flex-wrap items-center gap-x-3" style={MUTED}>
        <span id={textId} className="break-words">{text}{clientName !== null && `. This goes with ${clientName}.`}</span>
        {canGive && !isGiving && <TextAction className="min-h-[44px]" describedBy={`${subjectId} ${textId}`.trim()} onClick={() => { setMessage(""); setIsGiving(true); }}>Give to...</TextAction>}
      </div>
      {isGiving && <GiveForm item={item} current={person} onDone={close} onCancel={() => close("")} />}
      <p role="status" className="sr-only">{message}</p>
    </div>
  );
}

interface WorkPersonProps extends Pick<PersonRowProps, "clientName" | "subjectId"> {
  kind: Exclude<WorkKind, "property" | "home">;
  id: string;
}

export default function WorkPerson({ kind, id, ...rest }: WorkPersonProps) {
  const person = useWorkPeople()(kind, id);
  return person === undefined ? null : <PersonRow item={itemOf(kind, id)} person={person} {...rest} />;
}

/** A home without a client, looked up or typed in. Only where work is kept apart: elsewhere it is everybody's. */
export function HomePerson({ propertyId }: { propertyId: string }) {
  const { state } = useAgencyAccount();
  const scope = useWorkScope();
  const { properties } = useProperties();
  const personOf = useWorkPeople();
  const team = state?.team ?? [];
  if (scope === null || team.length < 2) return null;
  if (isLocalId(propertyId)) {
    const person = personOf("property", propertyId);
    return person === undefined ? null : <PersonRow item={itemOf("property", propertyId)} person={person} />;
  }
  const personId = properties?.find((home) => home.id === propertyId)?.assigned_to;
  // An answer without it is from a service that does not say yet.
  if (personId === undefined) return null;
  return <PersonRow item={itemOf("home", propertyId)} person={team.find(({ id }) => id === personId) ?? null} />;
}
