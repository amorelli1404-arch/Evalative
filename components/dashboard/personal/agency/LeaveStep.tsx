"use client";

/**
 * components/dashboard/personal/agency/LeaveStep.tsx
 *
 * An owner removes somebody and says who takes over their work, or somebody
 * leaves by themselves. Then the server chooses who gets it.
 */

import { useState } from "react";
import type { AgencyPerson, AgencyTeam } from "../../../../lib/api/agency";
import { whoTakesOver } from "../../../../lib/agency/privacyPlan";
import { nameToPick, personOptions, sharedNames } from "../../../../lib/agency/teamNames";
import { TextAction } from "../../ui";
import { SelectField } from "../fields";
import ConfirmStep from "./ConfirmStep";

interface LeaveStepProps {
  person: AgencyPerson;
  team: readonly AgencyPerson[];
  teams: readonly AgencyTeam[];
  agencyName: string;
  /** Agents see only their own clients and work. */
  isPrivate: boolean;
  isBusy: boolean;
  /** Whoever takes over their work. Undefined when somebody leaves by themselves. */
  onConfirm: (heir?: AgencyPerson) => void;
}

function LeaveMyself({ person, agencyName, isPrivate, isBusy, onConfirm }: LeaveStepProps) {
  const kept = isPrivate
    ? `Your clients and other work go to ${person.team_id ? "your team's manager, or else to an owner" : "an owner"}.`
    : "What you added stays with the agency.";
  return (
    <ConfirmStep
      trigger={(ask) => <TextAction onClick={ask}>Leave the agency</TextAction>}
      question={`Leave ${agencyName}?`}
      confirm="Leave the agency"
      cancel="Cancel"
      isBusy={isBusy}
      onConfirm={() => onConfirm()}
    >
      You lose access to {agencyName}&apos;s clients, listings and reports right away. {kept} To come back you need a new invitation.
    </ConfirmStep>
  );
}

function RemoveSomebody({ person, team, teams, isPrivate, isBusy, onConfirm }: LeaveStepProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const name = person.name ?? person.email;
  const others = team.filter((other) => other.id !== person.id);
  // Until the owner chooses, and again when whom they chose is gone.
  const heir = others.find((other) => other.id === chosenId) ?? whoTakesOver(team, person);
  const shared = sharedNames(team);
  return (
    <ConfirmStep
      trigger={(ask) => <TextAction onClick={ask}>Remove<span className="sr-only"> {name}</span></TextAction>}
      question={`Remove ${name}?`}
      field={(
        <div className="max-w-md">
          <SelectField
            label="Who takes over their work?"
            hint={isPrivate ? "They see this work from now on, with the properties that go with it." : "Everybody still sees and can change this work. This only sets who looks after it."}
            value={heir?.id ?? ""}
            onChange={setChosenId}
            options={personOptions(others, teams, (other) => `${nameToPick(other, shared)}${other.is_you ? " (you)" : ""}`)}
          />
        </div>
      )}
      confirm={`Remove ${name}`}
      cancel="Cancel"
      isBusy={isBusy}
      onConfirm={() => onConfirm(heir)}
    >
      {name} loses access right away. Their clients, listings, valuations and reports stay with the agency.
    </ConfirmStep>
  );
}

export default function LeaveStep(props: LeaveStepProps) {
  return props.person.is_you ? <LeaveMyself {...props} /> : <RemoveSomebody {...props} />;
}
