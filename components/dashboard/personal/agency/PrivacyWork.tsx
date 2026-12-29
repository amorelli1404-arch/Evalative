"use client";

/**
 * components/dashboard/personal/agency/PrivacyWork.tsx
 *
 * Every client and other record with the person proposed for it. The owner
 * ticks what is not right and gives it to somebody, one or many at a time.
 * One page is drawn at a time, so thousands of clients stay workable.
 */

import { useMemo, useState } from "react";
import type { AgencyPerson, PlannedWork, WorkItem } from "../../../../lib/api/agency";
import { findWork, type AssignedWork, type WorkFilter } from "../../../../lib/agency/privacyPlan";
import { SecondaryButton } from "../../cards";
import { COLORS, SPACE, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import { SelectField, TextField } from "../fields";
import { BODY, NAME, ROW, countOf } from "./rows";

const PAGE = 25;
const NOBODY = "nobody";
const PERSON = "person:";
const KIND_LABEL: Record<PlannedWork["kind"], string> = { client: "Client", listing: "Listing", valuation: "Valuation", task: "Task", property: "Property", home: "Property" };
const REASON: Record<PlannedWork["reason"], string> = {
  now: "Looks after it now",
  listing: "Named on an open listing",
  lead: "Answered their lead",
  added: "Added it",
  nobody: "No one could be proposed",
};

type Give = (items: readonly WorkItem[], personId: string | null) => void;

const toValue = (filter: WorkFilter): string => (typeof filter === "string" ? filter : `${PERSON}${filter.personId}`);
function toFilter(value: string): WorkFilter {
  if (value.startsWith(PERSON)) return { personId: value.slice(PERSON.length) };
  return value === "check" || value === "nobody" ? value : "all";
}

/** "Client · Ann Poe · Added it" */
function describe(item: AssignedWork, names: ReadonlyMap<string, string>): string {
  const person = item.person_id === null ? "Nobody, only owners will see it" : names.get(item.person_id) ?? "";
  // A proposal for somebody who left since is nobody's by now.
  const reason = item.isChosen ? "Checked by you" : REASON[item.person_id === null ? "nobody" : item.reason];
  return `${KIND_LABEL[item.kind]} · ${person} · ${reason}`;
}

interface RowProps {
  item: AssignedWork;
  names: ReadonlyMap<string, string>;
  isTicked: boolean;
  onTick: (isTicked: boolean) => void;
  onConfirm: () => void;
}

function WorkRow({ item, names, isTicked, onTick, onConfirm }: RowProps) {
  return (
    <li className="py-2 flex flex-wrap items-center justify-between gap-x-4" style={ROW}>
      <label className="flex min-h-[44px] min-w-0 flex-1 basis-64 cursor-pointer items-start gap-3 py-1">
        <input type="checkbox" checked={isTicked} onChange={(event) => onTick(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
        <span className="min-w-0">
          <span className="block break-words" style={NAME}>{item.title || "Without a name"}</span>
          <span className="block break-words" style={BODY}>{describe(item, names)}</span>
          {item.isNameOnly && <span className="block" style={{ ...TYPE.body, color: COLORS.ochre }}>Name only, please check</span>}
        </span>
      </label>
      {item.isNameOnly && <TextAction className="min-h-[44px]" onClick={onConfirm}>This is right<span className="sr-only">: {item.title}</span></TextAction>}
    </li>
  );
}

function Pages({ first, count, onFirst }: { first: number; count: number; onFirst: (first: number) => void }) {
  if (count <= PAGE) return null;
  // Not disabled at the ends, which would lose the keyboard's place; a busy button takes no press either.
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SecondaryButton size="md" isBusy={first === 0} onClick={() => onFirst(first - PAGE)}>Previous</SecondaryButton>
      <SecondaryButton size="md" isBusy={first + PAGE >= count} onClick={() => onFirst(first + PAGE)}>Next</SecondaryButton>
      <span role="status" style={BODY}>{(first + 1).toLocaleString("en-US")} to {Math.min(first + PAGE, count).toLocaleString("en-US")} of {count.toLocaleString("en-US")}</span>
    </div>
  );
}

/** Gives what is ticked to one person, or says that the proposals are right. */
function GiveTicked({ ticked, people, onGive, onConfirm }: { ticked: readonly AssignedWork[]; people: readonly { value: string; label: string }[]; onGive: (value: string) => void; onConfirm: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const give = () => {
    if (ticked.length === 0) return setError("Tick what you want to give first.");
    if (value === "") return setError("Choose a person first.");
    setError(undefined);
    onGive(value);
  };
  return (
    <div className="flex max-w-md flex-col gap-3">
      <SelectField label={ticked.length === 0 ? "Give what is ticked to" : `Give the ${ticked.length.toLocaleString("en-US")} ticked to`} emptyLabel="Choose a person" error={error} isErrorAlert value={value} onChange={(next) => { setValue(next); setError(undefined); }} options={[{ value: NOBODY, label: "Nobody, only owners see it" }, ...people]} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" onClick={give}>Give</SecondaryButton>
        {ticked.some(({ isNameOnly }) => isNameOnly) && <TextAction className="min-h-[44px]" onClick={onConfirm}>The ticked proposals are right</TextAction>}
      </div>
    </div>
  );
}

interface FiltersProps {
  toCheck: number;
  people: readonly { value: string; label: string }[];
  filter: WorkFilter;
  onFilter: (filter: WorkFilter) => void;
  text: string;
  onText: (text: string) => void;
}

function Filters({ toCheck, people, filter, onFilter, text, onText }: FiltersProps) {
  return (
    <>
      {toCheck > 0 && (
        <p style={BODY}>
          {toCheck === 1 ? "1 proposal rests" : `${toCheck.toLocaleString("en-US")} proposals rest`} only on a name typed on a listing. {toCheck === 1 ? "Please check it." : "Please check them."}{" "}
          {filter !== "check" && <TextAction className="min-h-[44px]" onClick={() => onFilter("check")}>Show {toCheck === 1 ? "it" : "them"}</TextAction>}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Show" value={toValue(filter)} onChange={(value) => onFilter(toFilter(value))} options={[{ value: "all", label: "Everything" }, { value: "check", label: "Name only, please check" }, { value: "nobody", label: "What nobody has" }, ...people.map(({ value, label }) => ({ value: `${PERSON}${value}`, label }))]} />
        <TextField label="Find by name or address" value={text} onChange={onText} maxLength={120} />
      </div>
    </>
  );
}

interface PrivacyWorkProps {
  work: readonly AssignedWork[];
  team: readonly AgencyPerson[];
  /** What to call each person, by id. */
  names: ReadonlyMap<string, string>;
  filter: WorkFilter;
  onFilter: (filter: WorkFilter) => void;
  onGive: Give;
}

export default function PrivacyWork({ work, team, names, filter, onFilter, onGive }: PrivacyWorkProps) {
  const [text, setText] = useState("");
  const [wantedFirst, setFirst] = useState(0);
  const [tickedIds, setTickedIds] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState("");
  const found = useMemo(() => findWork(work, filter, text), [work, filter, text]);
  // Only what the list shows can be given: something ticked and then filtered away is left alone.
  const ticked = useMemo(() => found.filter(({ id }) => tickedIds.has(id)), [found, tickedIds]);
  const toCheck = useMemo(() => work.filter(({ isNameOnly }) => isNameOnly).length, [work]);
  // What was given away may have emptied the last page.
  const first = Math.min(wantedFirst, Math.max(0, Math.ceil(found.length / PAGE) - 1) * PAGE);
  const people = team.map(({ id }) => ({ value: id, label: names.get(id) ?? "" }));
  const areAllTicked = found.length > 0 && ticked.length === found.length;

  const filterBy = (next: WorkFilter) => { onFilter(next); setFirst(0); };
  const tick = (id: string, isTicked: boolean) => setTickedIds((current) => new Set(isTicked ? [...current, id] : [...current].filter((other) => other !== id)));
  const give = (value: string) => {
    onGive(ticked, value === NOBODY ? null : value);
    setMessage(`${countOf(ticked.length, "record", "records")} given to ${value === NOBODY ? "nobody" : names.get(value) ?? ""}.`);
    setTickedIds(new Set());
  };
  /** Each stays with whoever was proposed. */
  const confirm = (items: readonly AssignedWork[]) => {
    for (const personId of new Set(items.map((item) => item.person_id))) onGive(items.filter((item) => item.person_id === personId), personId);
    setMessage(`${countOf(items.length, "proposal", "proposals")} confirmed.`);
    setTickedIds(new Set());
  };

  return (
    <section aria-label="Who will look after what" className={SPACE.block}>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Who will look after what</h4>
      <Filters toCheck={toCheck} people={people} filter={filter} onFilter={filterBy} text={text} onText={(next) => { setText(next); setFirst(0); }} />
      {found.length === 0 ? <p style={BODY}>{work.length === 0 ? "There are no clients or other work yet." : "Nothing here."}</p> : (
        <>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3" style={{ ...TYPE.body, color: COLORS.ink }}>
            <input type="checkbox" checked={areAllTicked} onChange={() => setTickedIds(areAllTicked ? new Set() : new Set(found.map(({ id }) => id)))} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
            <span>Tick all {found.length.toLocaleString("en-US")}{found.length > PAGE && ", also on the other pages"}</span>
          </label>
          <ul aria-label="Clients and other work">
            {found.slice(first, first + PAGE).map((item) => <WorkRow key={item.id} item={item} names={names} isTicked={tickedIds.has(item.id)} onTick={(isTicked) => tick(item.id, isTicked)} onConfirm={() => confirm([item])} />)}
          </ul>
          <Pages first={first} count={found.length} onFirst={setFirst} />
          <GiveTicked ticked={ticked} people={people} onGive={give} onConfirm={() => confirm(ticked)} />
        </>
      )}
      <p role="status" style={BODY}>{message}</p>
    </section>
  );
}
