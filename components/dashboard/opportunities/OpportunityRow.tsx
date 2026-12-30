"use client";

/** components/dashboard/opportunities/OpportunityRow.tsx: one opportunity with its evidence, its next step and what can be decided about it. */

import { useEffect, useRef, useState } from "react";
import { personOptions, type PersonOption } from "../../../lib/agency/teamNames";
import { OPPORTUNITY_RULES, type DecidedOpportunity, type OpportunityTarget } from "../../../lib/agencyOpportunities";
import type { AgencyTeam } from "../../../lib/api/agency";
import type { Assignee, DecisionChange } from "../../../lib/opportunityDecisions";
import { useWorkScope } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import HomeInUseNotice from "./HomeInUseNotice";
import ReminderDetail from "./ReminderDetail";
import { useHomeInUse } from "./useHomeInUse";
import type { AssigneeOption } from "./useOpportunities";

export const assigneeKey = ({ id, name }: Assignee): string => (id === null ? `name:${name}` : `id:${id}`);

const ON_LISTINGS = "Named on listings";

/** The people to choose from: the team under its teams, then the names that are only on listings. */
export function assigneeOptions(assignees: readonly AssigneeOption[], teams: readonly AgencyTeam[]): PersonOption[] {
  const member = assignees.filter(({ id }) => id !== null).map((person) => ({ id: assigneeKey(person), label: person.label, team_id: person.teamId, is_you: person.isYou }));
  const people = personOptions(member, teams, ({ label }) => label);
  const isGrouped = people.some(({ group }) => group !== undefined);
  return [...people, ...assignees.filter(({ id }) => id === null).map((person) => ({ value: assigneeKey(person), label: person.label, ...(isGrouped && { group: ON_LISTINGS }) }))];
}

const OPENS: Record<OpportunityTarget["kind"], string> = { listing: "Open the listing", valuation: "Open the valuation", newValuation: "Start a valuation", client: "Open the client", market: "See sales in this area", competitors: "See the offices here", lead: "Open the lead" };

/** A listing is opened here to go over its price. */
const openText = ({ kind, target }: Pick<DecidedOpportunity, "kind" | "target">): string => (kind === "price" ? "Review price" : OPENS[target.kind]);

interface OpportunityRowProps {
  item: DecidedOpportunity;
  assignees: readonly AssigneeOption[];
  teams: readonly AgencyTeam[];
  onOpen: () => void;
  onDecide: (change: DecisionChange) => void;
  /** Marks the past client it is about as contacted today. */
  onContacted: () => void;
  onOpenClient: (id: string) => void;
}

interface AssignFormProps extends Pick<OpportunityRowProps, "assignees" | "teams"> {
  /** What it is about, for a screen reader. */
  title: string;
  assignee: Assignee | null;
  onAssign: (assignee: Assignee | null) => void;
  onCancel: () => void;
}

function AssignForm({ title, assignee, assignees, teams, onAssign, onCancel }: AssignFormProps) {
  const current = assignee === null ? "" : assigneeKey(assignee);
  const [key, setKey] = useState(current);
  // Somebody else may give it away while this is open. Saving without choosing leaves that alone.
  const [opened] = useState(current);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { formRef.current?.querySelector("select")?.focus(); }, []);
  const options = assigneeOptions(assignees, teams);
  // Somebody who has left the team keeps their name on it until it is given to someone else.
  const gone = assignee === null || options.some(({ value }) => value === current) ? [] : [{ value: current, label: assignee.name }];
  const submit = () => {
    if (key === opened) return onCancel();
    const person = assignees.find((one) => assigneeKey(one) === key);
    return onAssign(person === undefined ? null : { id: person.id, name: person.name });
  };
  return (
    <form ref={formRef} noValidate aria-label={`Who has: ${title}`} className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <SelectField label="Assigned to" value={key} onChange={setKey} emptyLabel="Nobody yet" options={[...gone, ...options]} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" type="submit">Save</SecondaryButton>
        <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>
      </div>
    </form>
  );
}

/** Who has it, by name. The list of people is only drawn once somebody asks for it: an agency can have hundreds. */
function AssignField({ item, assignees, teams, title, onDecide }: Pick<OpportunityRowProps, "item" | "assignees" | "teams" | "onDecide"> & { title: string }) {
  const { assignee } = item;
  const [isOpen, setIsOpen] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const close = () => {
    setIsOpen(false);
    window.requestAnimationFrame(() => textRef.current?.focus());
  };
  if (isOpen) return <AssignForm title={title} assignee={assignee} assignees={assignees} teams={teams} onCancel={close} onAssign={(next) => { onDecide({ assignee: next }); close(); }} />;
  const name = assignee === null ? "nobody yet" : assignees.find((person) => assigneeKey(person) === assigneeKey(assignee))?.label ?? assignee.name;
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <p ref={textRef} tabIndex={-1} className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>Assigned to {name}</p>
      <TextAction className="min-h-[44px]" onClick={() => setIsOpen(true)}>Change<span className="sr-only"> who has: {title}</span></TextAction>
    </div>
  );
}

export default function OpportunityRow({ item, assignees, teams, onOpen, onDecide, onContacted, onOpenClient }: OpportunityRowProps) {
  const { kind, property, client, reason, evidence, source, asOf, nextStep, target, isSaved, isDismissed, isDone, doneOn, evidenceKey, reminder } = item;
  // Who comes first for a past client, and the home for everything else.
  const [title, subtitle] = reminder === undefined ? [property, client] : [reminder.clientName, property];
  const isApart = useWorkScope() !== null;
  // A past client can have several homes. Asked about once, wherever the row is opened first.
  const homes = reminder === undefined ? [property] : Array.from(new Set(reminder.reasons.map(({ home }) => home)));
  const check = useHomeInUse();
  /** The first press asks, and goes on when nobody works on the home. After a warning it opens. */
  const openChecked = async (open: () => void) => {
    if ((kind !== "ended" && reminder === undefined) || !check.isNeeded || check.answer !== null) return open();
    if (check.isAsking) return undefined;
    return (await check.ask(homes)) === "free" ? open() : undefined;
  };
  const isOpen = !isDismissed && !isDone;
  const about = <span className="sr-only">: {title}</span>;
  return (
    <li className="ws-panel grid gap-x-8 gap-y-4 p-4 md:p-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div className="min-w-0">
        <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.accent }}>{OPPORTUNITY_RULES[kind].label}{isDone && doneOn !== null && <span style={{ color: COLORS.moss }}> · Done {dayText(doneOn)}</span>}</p>
        <h3 className="break-words" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h3>
        {subtitle !== null && <p className="break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{subtitle}</p>}
        {reminder === undefined && (
          <>
            <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}>{reason} {evidence}</p>
            <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Source: {source || "not named"}, {dayText(asOf)}</p>
          </>
        )}
        {reminder !== undefined && isDismissed && <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}>{evidence}</p>}
        {reminder === undefined && <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}><span style={{ fontWeight: 600 }}>Next step:</span> {nextStep}</p>}
        {reminder !== undefined && !isDismissed && <ReminderDetail reminder={reminder} nextStep={nextStep} isPhoneHeld={check.isNeeded && check.answer === null} onOpen={() => { if (check.isNeeded) void check.ask(homes); }} />}
        {(kind === "ended" || reminder !== undefined) && check.isNeeded && <HomeInUseNotice said={check.said} />}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {reminder !== undefined && !isDismissed && <SecondaryButton size="md" onClick={onContacted}>Mark as contacted{about}</SecondaryButton>}
        <SecondaryButton size="md" isBusy={check.isAsking} onClick={() => void openChecked(onOpen)}>{openText(item)}{about}</SecondaryButton>
        {reminder !== undefined && item.target.kind !== "client" && <SecondaryButton size="md" onClick={() => void openChecked(() => onOpenClient(reminder.clientId))}>{OPENS.client}{about}</SecondaryButton>}
        {/* Where work is kept apart, what is about a client or listing stays with whoever looks after it. */}
        {kind === "lead" && item.assignee !== null && <p style={{ ...TYPE.body, color: COLORS.ink }}>With {assignees.find(({ id }) => id === item.assignee?.id)?.label ?? item.assignee.name}</p>}
        {assignees.length > 0 && isOpen && kind !== "lead" && (!isApart || kind === "ended" || kind === "share") && <AssignField item={item} assignees={assignees} teams={teams} title={title} onDecide={onDecide} />}
        {/* A past client is done once they are marked as contacted, a lead once somebody answered it. */}
        {isOpen && reminder === undefined && kind !== "lead" && <SecondaryButton size="md" onClick={() => onDecide({ doneKey: evidenceKey })}>Mark as done{about}</SecondaryButton>}
        <div className="grid grid-cols-2 gap-2">
          {isOpen && <SecondaryButton size="md" onClick={() => onDecide({ isSaved: !isSaved })}>{isSaved ? "Unsave" : "Save"}{about}</SecondaryButton>}
          {isDone && <SecondaryButton size="md" className="col-span-2" onClick={() => onDecide({ doneKey: null })}>Not done yet{about}</SecondaryButton>}
          {!isDone && <SecondaryButton size="md" className={isDismissed ? "col-span-2" : ""} onClick={() => onDecide({ dismissedKey: isDismissed ? null : evidenceKey })}>{isDismissed ? "Bring back" : "Dismiss"}{about}</SecondaryButton>}
        </div>
      </div>
    </li>
  );
}
