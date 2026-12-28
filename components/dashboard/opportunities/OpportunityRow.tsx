"use client";

/** components/dashboard/opportunities/OpportunityRow.tsx: one opportunity with its evidence, its next step and what can be decided about it. */

import { OPPORTUNITY_RULES, type DecidedOpportunity, type OpportunityTarget } from "../../../lib/agencyOpportunities";
import type { Assignee, DecisionChange } from "../../../lib/opportunityDecisions";
import { SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";

export type AssigneeOption = Assignee & { isYou: boolean };

export const assigneeKey = ({ id, name }: Assignee): string => (id === null ? `name:${name}` : `id:${id}`);

const OPENS: Record<OpportunityTarget["kind"], string> = { listing: "Open the listing", valuation: "Open the valuation", newValuation: "Start a valuation", market: "See sales in this area" };

interface OpportunityRowProps {
  item: DecidedOpportunity;
  assignees: readonly AssigneeOption[];
  onOpen: () => void;
  onDecide: (change: DecisionChange) => void;
}

function AssignField({ item, assignees, onDecide }: Omit<OpportunityRowProps, "onOpen">) {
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

export default function OpportunityRow({ item, assignees, onOpen, onDecide }: OpportunityRowProps) {
  const { kind, property, client, reason, evidence, source, asOf, nextStep, target, isSaved, isDismissed, evidenceKey } = item;
  const about = <span className="sr-only">: {property}</span>;
  return (
    <li className="ws-panel grid gap-x-8 gap-y-4 p-4 md:p-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div className="min-w-0">
        <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.accent }}>{OPPORTUNITY_RULES[kind].label}</p>
        <h3 className="break-words" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{property}</h3>
        {client !== null && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{client}</p>}
        <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}>{reason} {evidence}</p>
        <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Source: {source || "not named"}, {dayText(asOf)}</p>
        <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}><span style={{ fontWeight: 600 }}>Next step:</span> {nextStep}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <SecondaryButton size="md" onClick={onOpen}>{OPENS[target.kind]}{about}</SecondaryButton>
        {assignees.length > 0 && !isDismissed && <AssignField item={item} assignees={assignees} onDecide={onDecide} />}
        <div className="grid grid-cols-2 gap-2">
          {!isDismissed && <SecondaryButton size="md" onClick={() => onDecide({ isSaved: !isSaved })}>{isSaved ? "Unsave" : "Save"}{about}</SecondaryButton>}
          <SecondaryButton size="md" className={isDismissed ? "col-span-2" : ""} onClick={() => onDecide({ dismissedKey: isDismissed ? null : evidenceKey })}>{isDismissed ? "Bring back" : "Dismiss"}{about}</SecondaryButton>
        </div>
      </div>
    </li>
  );
}
