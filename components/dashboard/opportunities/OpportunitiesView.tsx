"use client";

/**
 * components/dashboard/opportunities/OpportunitiesView.tsx
 *
 * Opportunities: what the agency could act on, from its own records and
 * imported files, by rules that are written out on the page
 * (lib/agencyOpportunities.ts).
 */

import { useRef, useState, type ReactNode } from "react";
import { OPPORTUNITY_KINDS, OPPORTUNITY_RULES, type DecidedOpportunity } from "../../../lib/agencyOpportunities";
import { WHO_SEES } from "../../../lib/agency/workScope";
import { markContacted } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { settingsOf } from "../../../lib/opportunitySettings";
import { isDecided, isGivenTo, type DecisionChange } from "../../../lib/opportunityDecisions";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import KeptWhere from "../agency/KeptWhere";
import { useWhoseWork } from "../agency/useWorkScope";
import WaitingForAccount from "../agency/WaitingForAccount";
import { SecondaryButton } from "../cards";
import DownloadCsv from "../DownloadCsv";
import { SelectField } from "../personal/fields";
import type { PanelProps } from "../PremiumDashboard";
import SlidingTabs from "../SlidingTabs";
import { DemoNotice, EmptyState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { Disclosure, SectionHeader, SourceNote, TextAction, useShowMore } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import OpportunityRow, { assigneeKey, assigneeOptions } from "./OpportunityRow";
import SettingsFields from "./SettingsFields";
import { useAssignees, useMyId, useOpenOpportunity, useOpportunities } from "./useOpportunities";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const NOBODY = "nobody";

const LISTS = {
  open: { label: "Open", has: (item: DecidedOpportunity) => !item.isDismissed && !item.isDone, empty: "Nothing to act on right now. New imports and changes in your pipeline are checked by themselves." },
  saved: { label: "Saved", has: (item: DecidedOpportunity) => item.isSaved && !item.isDismissed && !item.isDone, empty: "You have saved none. Save the ones you want to come back to." },
  done: { label: "Done", has: (item: DecidedOpportunity) => item.isDone, empty: "Nothing here is marked as done. One leaves this list once its reason is gone, for example when a price was changed." },
  dismissed: { label: "Dismissed", has: (item: DecidedOpportunity) => item.isDismissed, empty: "You have dismissed none." },
} as const;
type ListKey = keyof typeof LISTS;
const LIST_KEYS = Object.keys(LISTS) as ListKey[];

/** The list with only one person's in it is empty, which says nothing about everybody else's. */
function emptyText(person: string, isMe: boolean): string {
  if (person === NOBODY) return "Everything in this list is assigned to someone.";
  return isMe ? "Nothing in this list is assigned to you." : "Nothing in this list is assigned to this person.";
}

/** What a change did, for one that takes the opportunity out of the list on screen. */
function doneText(change: DecisionChange): string {
  if (change.doneKey !== undefined) return change.doneKey === null ? "open again" : "done";
  if (change.dismissedKey !== undefined) return change.dismissedKey === null ? "brought back" : "dismissed";
  if (change.assignee !== undefined) return change.assignee === null ? "assigned to nobody" : `assigned to ${change.assignee.name}`;
  return change.isSaved ? "saved" : "no longer saved";
}

function Rules() {
  return (
    <Disclosure summary="How this list is made">
      <ol className="list-decimal pl-5" style={{ ...TYPE.body, color: COLORS.ink }}>
        {OPPORTUNITY_KINDS.map((kind) => <li key={kind} className="py-0.5"><span style={{ fontWeight: 600 }}>{OPPORTUNITY_RULES[kind].label}.</span> {OPPORTUNITY_RULES[kind].rule}</li>)}
      </ol>
      <p className="mt-2 max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>
        They are listed in this order, and within each rule the one that has waited longest comes first. Nothing here says that an owner wants to sell. A home that is for sale or under contract in your files is left out, unless it is your own listing. One that is dismissed or done comes back only when its evidence changes. Figures from your files are what the files say; medians and shares are worked out from them.
      </p>
      <SettingsFields notKept={NOT_KEPT} />
    </Disclosure>
  );
}

/** A big agency has thousands: they come a part at a time, from the top again with another list. One with a message begun is always there. */
function OpportunityRows({ items, children }: { items: readonly DecidedOpportunity[]; children: (item: DecidedOpportunity) => ReactNode }) {
  const shelf = useDraftShelf();
  const { shown, more } = useShowMore(items);
  const begun = items.slice(shown.length).filter(({ reminder }) => reminder !== undefined && shelf.read(draftKey("message", reminder.clientId)) !== null);
  return (
    <div>
      <ul className="flex flex-col gap-4">{[...shown, ...begun].map(children)}</ul>
      {more}
    </div>
  );
}

const MOST_NAMED = 20;
/** Homes of clients that somebody has for sale. More than a few are folded away, and none is left unsaid. */
function LeftOut({ homes }: { homes: readonly string[] }) {
  if (homes.length === 0) return null;
  const note = <SourceNote>Left out, because your files have a home with this address for sale or under contract: {homes.join("; ")}. Check who has the listing before you contact the owner.</SourceNote>;
  return homes.length <= MOST_NAMED ? note : <Disclosure summary={`${homes.length.toLocaleString("en-US")} homes left out`}>{note}</Disclosure>;
}

/** Who or what an opportunity is called in the list. */
const nameOf = ({ property, reminder }: DecidedOpportunity): string => reminder?.clientName ?? property;

interface Said {
  text: string;
  isError: boolean;
  undo: (() => void) | null;
}

export default function OpportunitiesView({ onNavigate }: PanelProps) {
  const shelf = useDraftShelf();
  const { isReady, isSample, clients, updateClients, decisions, opportunitySettings } = useAgency();
  const today = localDay(new Date());
  const { items, forSaleElsewhere, uncheckedCount, restingCount, isLoading, isPastUnchecked, save } = useOpportunities(today);
  const assignees = useAssignees();
  const teams = useAgencyAccount().state?.teams ?? [];
  const myId = useMyId();
  const whoseWork = useWhoseWork();
  const open = useOpenOpportunity(onNavigate);
  const [list, setList] = useState<ListKey>("open");
  const [person, setPerson] = useState("");
  const [said, setSaid] = useState<Said | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  if (!isReady) return <WaitingForAccount what="opportunities" />;
  const myKey = myId === null ? null : assigneeKey({ id: myId, name: "" });
  const isTheirs = ({ assignee }: Pick<DecidedOpportunity, "assignee">) =>
    person === "" || (person === NOBODY ? assignee === null : assignee !== null && assigneeKey(assignee) === person);
  const mineCount = items.filter(({ assignee, isDismissed, isDone }) => isGivenTo(assignee, myId) && !isDismissed && !isDone).length;
  const theirs = items.filter(isTheirs);
  const shown = theirs.filter(LISTS[list].has);

  /** What was pressed is gone with the change it made, so the focus moves to what happened. */
  const say = (text: string, undo: Said["undo"] = null) => {
    setSaid({ text, isError: false, undo });
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };

  /** The row is gone, and with it the form the message was typed in. What it returns brings the message back, before the row is. */
  const putMessageAside = ({ reminder }: DecidedOpportunity): (() => void) => {
    const key = reminder === undefined ? null : draftKey("message", reminder.clientId);
    const held = key === null ? null : shelf.read(key);
    if (key === null || held === null) return () => undefined;
    shelf.forget(key);
    return () => shelf.keep(key, held);
  };
  const change = (item: DecidedOpportunity, next: DecisionChange) => {
    if (!save(item, next)) return setSaid({ text: NOT_KEPT, isError: true, undo: null });
    const bringBackMessage = next.dismissedKey ? putMessageAside(item) : () => undefined;
    const { assignee = item.assignee, isSaved = item.isSaved, dismissedKey, doneKey } = next;
    const after = { ...item, assignee, isSaved, isDismissed: dismissedKey === undefined ? item.isDismissed : dismissedKey !== null, isDone: doneKey === undefined ? item.isDone : doneKey !== null };
    if (isTheirs(after) && LISTS[list].has(after)) return setSaid(null);
    const before: DecisionChange = {
      ...(next.assignee !== undefined && { assignee: item.assignee }),
      ...(next.isSaved !== undefined && { isSaved: item.isSaved }),
      ...(dismissedKey !== undefined && { dismissedKey: item.isDismissed ? item.evidenceKey : null }),
      ...(doneKey !== undefined && { doneKey: item.isDone ? item.evidenceKey : null }),
    };
    const undo = () => {
      bringBackMessage();
      if (save(item, before)) say("Undone.");
    };
    return say(`${nameOf(item)}: ${doneText(next)}.`, undo);
  };

  const { contactEveryDays } = settingsOf(opportunitySettings);
  const setContacted = (id: string, day: string | null): boolean => updateClients((all) => markContacted(all, id, day));
  const contacted = (item: DecidedOpportunity) => {
    const { reminder } = item;
    if (reminder === undefined) return undefined;
    const before = clients.find(({ id }) => id === reminder.clientId)?.contactedOn ?? null;
    if (!setContacted(reminder.clientId, today)) return setSaid({ text: NOT_KEPT, isError: true, undo: null });
    const bringBackMessage = putMessageAside(item);
    const undo = () => {
      bringBackMessage();
      if (setContacted(reminder.clientId, before)) say("Undone.");
    };
    return say(`${reminder.clientName}: marked as contacted. No reminder for ${contactEveryDays === 1 ? "1 day" : `${contactEveryDays} days`}.`, undo);
  };

  const showOnly = (key: string) => {
    setPerson(key);
    if (key !== "") setList("open");
    say(key === "" ? "Showing everyone's opportunities." : "Showing only the opportunities assigned to you.");
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" eyebrow={whoseWork} title="Opportunities" description="What you could act on today, from your leads, your own records and the files you import." action={<DownloadCsv page="opportunities" hasRows={items.length > 0 || decisions.some(isDecided)} onSaid={(text, isError) => setSaid({ text, isError, undo: null })} />} />
      {isSample && <DemoNotice>These homes, clients and sales are made up. Your own records replace all sample data.</DemoNotice>}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <SlidingTabs label="Show" options={LIST_KEYS.map((key) => ({ key, label: `${LISTS[key].label} (${theirs.filter(LISTS[key].has).length.toLocaleString("en-US")})` }))} active={list} onChange={setList} />
        {assignees.length > 0 && (
          <div className="w-full sm:w-64">
            <SelectField label="Assigned to" value={person} onChange={(key) => { setPerson(key); setSaid(null); }} emptyLabel="Everyone" options={[{ value: NOBODY, label: "Nobody yet" }, ...assigneeOptions(assignees, teams)]} />
          </div>
        )}
      </div>
      {myKey !== null && mineCount > 0 && person !== myKey && (
        <p className="flex flex-wrap items-center gap-x-4" style={{ ...TYPE.body, color: COLORS.ink }}>
          {mineCount === 1 ? "1 opportunity is" : `${mineCount} opportunities are`} assigned to you.
          <TextAction className="min-h-[44px]" onClick={() => showOnly(myKey)}>Show only yours</TextAction>
        </p>
      )}
      <div className={said === null ? "sr-only" : "flex flex-wrap items-center gap-x-4"}>
        <p ref={statusRef} role={said?.isError ? "alert" : "status"} tabIndex={-1} style={{ ...TYPE.body, color: said?.isError ? COLORS.clay : COLORS.ink, outline: "none" }}>{said?.text}</p>
        {said?.undo && <TextAction className="min-h-[44px]" onClick={said.undo}>Undo</TextAction>}
      </div>
      {isLoading && <LoadingState label="Loading your properties" />}
      {shown.length === 0 && !isLoading
        ? <EmptyState title="Nothing here" action={person === "" ? undefined : <SecondaryButton size="md" onClick={() => showOnly("")}>Show everyone&apos;s</SecondaryButton>}>{person === "" ? LISTS[list].empty : emptyText(person, person === myKey)}</EmptyState>
        : <OpportunityRows key={`${list} ${person}`} items={shown}>{(item) => <OpportunityRow key={item.id} item={item} assignees={assignees} teams={teams} onOpen={() => open(item.target)} onDecide={(next) => change(item, next)} onContacted={() => contacted(item)} onOpenClient={(id) => open({ kind: "client", id })} />}</OpportunityRows>}
      <LeftOut homes={forSaleElsewhere} />
      {uncheckedCount > 0 && !isLoading && <SourceNote>{uncheckedCount === 1 ? "1 lead or appointment has" : `${uncheckedCount} leads or appointments have`} no property on file, so nothing could be checked. Add the property in the pipeline.</SourceNote>}
      {restingCount > 0 && <SourceNote>{restingCount === 1 ? "1 past client was" : `${restingCount} past clients were`} contacted in the last {contactEveryDays === 1 ? "day" : `${contactEveryDays} days`}, so no reminder is shown for them.</SourceNote>}
      {isPastUnchecked && !isLoading && <SourceNote>The properties in your account could not be loaded, so past clients could not be checked against your listings and are left out. Reload the page to try again.</SourceNote>}
      <Rules />
      <SourceNote><KeptWhere shared="What you assign, save, dismiss or mark as done is kept with your agency, and shared with your team." apart={(scope) => <>What you assign, save, dismiss or mark as done is kept with your agency. {WHO_SEES[scope]} What is decided about an ended listing, a lead or an area is seen by everyone.</>} here="What you assign, save, dismiss or mark as done is kept in this browser only." /></SourceNote>
    </div>
  );
}
