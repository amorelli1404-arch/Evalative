"use client";

/** components/dashboard/opportunities/OpportunityRow.tsx: one opportunity with its evidence, its next step and what can be decided about it. */

import { OPPORTUNITY_RULES, type DecidedOpportunity, type OpportunityTarget } from "../../../lib/agencyOpportunities";
import type { Assignee, DecisionChange } from "../../../lib/opportunityDecisions";
import { useWorkScope } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import HomeInUseNotice from "./HomeInUseNotice";
import ReminderDetail from "./ReminderDetail";
import { useHomeInUse } from "./useHomeInUse";

export type AssigneeOption = Assignee & { isYou: boolean };

export const assigneeKey = ({ id, name }: Assignee): string => (id === null ? `name:${name}` : `id:${id}`);

const OPENS: Record<OpportunityTarget["kind"], string> = { listing: "Open the listing", valuation: "Open the valuation", newValuation: "Start a valuation", client: "Open the client", market: "See sales in this area" };

/** A listing is opened here to go over its price. */
const openText = ({ kind, target }: Pick<DecidedOpportunity, "kind" | "target">): string => (kind === "price" ? "Review price" : OPENS[target.kind]);

interface OpportunityRowProps {
  item: DecidedOpportunity;
  assignees: readonly AssigneeOption[];
  onOpen: () => void;
  onDecide: (change: DecisionChange) => void;
  /** Marks the past client it is about as contacted today. */
  onContacted: () => void;
  onOpenClient: (id: string) => void;
}

function AssignField({ item, assignees, onDecide }: Omit<OpportunityRowProps, "onOpen" | "onContacted" | "onOpenClient">) {
  // Somebody who has left the team keeps their name on it until it is given to someone else.
  const { assignee } = item;
  const options = assignee === null || assignees.some((person) => assigneeKey(person) === assigneeKey(assignee)) ? assignees : [...assignees, { ...assignee, isYou: false }];
  const assign = (key: string) => {
    const person = options.find((option) => assigneeKey(option) === key);
    onDecide({ assignee: person === undefined ? null : { id: person.id, name: person.name } });
  };
  return (
    <SelectField
      label="Assigned to" value={assignee === null ? "" : assigneeKey(assignee)} onChange={assign} emptyLabel="Nobody yet"
      options={options.map((person) => ({ value: assigneeKey(person), label: person.isYou ? `${person.name} (you)` : person.name }))}
    />
  );
}

export default function OpportunityRow({ item, assignees, onOpen, onDecide, onContacted, onOpenClient }: OpportunityRowProps) {
  const { kind, property, client, reason, evidence, source, asOf, nextStep, target, isSaved, isDismissed, evidenceKey, reminder } = item;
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
  const about = <span className="sr-only">: {title}</span>;
  return (
    <li className="ws-panel grid gap-x-8 gap-y-4 p-4 md:p-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div className="min-w-0">
        <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.accent }}>{OPPORTUNITY_RULES[kind].label}</p>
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
        {assignees.length > 0 && !isDismissed && (!isApart || kind === "ended") && <AssignField item={item} assignees={assignees} onDecide={onDecide} />}
        <div className="grid grid-cols-2 gap-2">
          {!isDismissed && <SecondaryButton size="md" onClick={() => onDecide({ isSaved: !isSaved })}>{isSaved ? "Unsave" : "Save"}{about}</SecondaryButton>}
          <SecondaryButton size="md" className={isDismissed ? "col-span-2" : ""} onClick={() => onDecide({ dismissedKey: isDismissed ? null : evidenceKey })}>{isDismissed ? "Bring back" : "Dismiss"}{about}</SecondaryButton>
        </div>
      </div>
    </li>
  );
}
