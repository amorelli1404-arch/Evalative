"use client";

/**
 * components/dashboard/agency/WorkPerson.tsx
 *
 * Who looks after a client, listing, valuation or task, and giving it to a
 * colleague. Shown only where an agency has more than one person. An owner
 * can give anything; everybody else what is their own. The server decides
 * both (routes/agency_work.py) and what goes along.
 */

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import type { RecordKind } from "../../../lib/agency/sharedKeys";
import { nameToPick, sharedNames } from "../../../lib/agency/teamNames";
import type { AgencyPerson } from "../../../lib/api/agency";
import { SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useAgencyAccount } from "./AgencyAccountProvider";

type WorkKind = Extract<RecordKind, "client" | "listing" | "valuation" | "task">;

const GOES_ALONG: Record<WorkKind, string> = {
  client: "Their listings, valuations and properties go along.",
  listing: "Its property goes along.",
  valuation: "Its property goes along.",
  task: "",
};
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const neverChanges = () => () => undefined;
const noPeople = () => 0;

/** Who looks after a record: null for nobody, undefined where that is not known or nobody else works here. */
export function useWorkPeople(): (kind: WorkKind, id: string) => AgencyPerson | null | undefined {
  const { state, session } = useAgencyAccount();
  useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getPeopleVersion ?? noPeople, noPeople);
  const team = state?.agency ? state.team : [];
  return (kind, id) => {
    if (session === null || team.length < 2) return undefined;
    const personId = session.personOf({ kind, key: encodeURIComponent(id) });
    return personId === undefined ? undefined : team.find((person) => person.id === personId) ?? null;
  };
}

interface GiveFormProps {
  kind: WorkKind;
  id: string;
  current: AgencyPerson | null;
  onDone: (message: string) => void;
  onCancel: () => void;
}

function GiveForm({ kind, id, current, onDone, onCancel }: GiveFormProps) {
  const { state, session, api } = useAgencyAccount();
  const [chosenId, setChosenId] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => { formRef.current?.querySelector("select")?.focus(); }, []);
  const team = state?.team ?? [];
  const shared = sharedNames(team);
  const nameOf = (person: AgencyPerson): string => (person.is_you ? "Me" : nameToPick(person, shared));
  const chosen = team.find((person) => person.id === chosenId);

  const give = async () => {
    if (chosen === undefined) {
      setProblem("Choose a person first.");
      return;
    }
    if (session === null || api === null || !state?.agency || isBusy) return;
    setIsBusy(true);
    setProblem(null);
    try {
      // What was just typed goes first, so the colleague gets it as it is here.
      await session.sync();
      await api.moveWork(state.agency.id, chosen.id, [{ kind, key: encodeURIComponent(id) }]);
      onDone(chosen.is_you ? "You look after this now." : `${nameOf(chosen)} looks after this now.`);
      // Twice: the first may be one that was already under way.
      await session.sync();
      await session.sync();
    } catch (err) {
      setProblem(describeSyncError(err));
      setIsBusy(false);
    }
  };

  const hint = [GOES_ALONG[kind], state?.role === "owner" ? "" : "Only they or an owner can give it back."].filter(Boolean).join(" ");
  return (
    <div ref={formRef} className="mt-2 flex max-w-md flex-col gap-3">
      <SelectField label="Give to" value={chosenId} onChange={(value) => { setChosenId(value); setProblem(null); }} emptyLabel="Choose a person" hint={hint || undefined} error={problem ?? undefined} isErrorAlert options={team.filter((person) => person.id !== current?.id).map((person) => ({ value: person.id, label: nameOf(person) }))} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" isBusy={isBusy} onClick={() => void give()}>{isBusy ? "Giving" : "Give"}</SecondaryButton>
        {!isBusy && <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>}
      </div>
    </div>
  );
}

interface WorkPersonProps {
  kind: WorkKind;
  id: string;
  /** The client this goes with. Then the client is what is given. */
  clientName?: string | null;
  /** The element that says what this is, where a page has several. */
  subjectId?: string;
}

export default function WorkPerson({ kind, id, clientName = null, subjectId = "" }: WorkPersonProps) {
  const { state } = useAgencyAccount();
  const person = useWorkPeople()(kind, id);
  const [isGiving, setIsGiving] = useState(false);
  const [message, setMessage] = useState("");
  const rowRef = useRef<HTMLDivElement>(null);
  const textId = useId();
  if (person === undefined) return null;
  const canGive = clientName === null && (state?.role === "owner" || person?.is_you === true);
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
      {isGiving && <GiveForm kind={kind} id={id} current={person} onDone={close} onCancel={() => close("")} />}
      <p role="status" className="sr-only">{message}</p>
    </div>
  );
}
