"use client";

import type { AgencyPerson } from "../../../../lib/api/agency";
import { TextAction } from "../../ui";
import ConfirmStep from "./ConfirmStep";

const OWNER_WORK = "invite and remove people, set up teams, change the agency's details, see Agent profit and billing, and ask for the agency to be deleted";

interface RoleStepProps {
  person: AgencyPerson;
  /** Agents see only their own clients and work. */
  isPrivate: boolean;
  isBusy: boolean;
  onConfirm: () => void;
}

/** Makes somebody an owner, or an agent again. */
export default function RoleStep({ person, isPrivate, isBusy, onConfirm }: RoleStepProps) {
  const name = person.name ?? person.email;
  const isOwner = person.role === "owner";
  const seesLess = person.is_manager ? "only their own clients and work and their team's" : "only their own clients and work";
  const words = person.is_you
    ? { action: "Become an agent", question: "Become an agent?", confirm: "Become an agent", text: `You can then no longer ${OWNER_WORK}.${isPrivate ? ` You will see only your own clients and work${person.is_manager ? " and your team's" : ""}.` : ""} Another owner can make you an owner again.` }
    : isOwner
      ? { action: "Make agent", question: `Make ${name} an agent?`, confirm: `Make ${name} an agent`, text: `${name} can then no longer ${OWNER_WORK}.${isPrivate ? ` They will see ${seesLess}.` : ""} Their clients and listings stay as they are.` }
      : { action: "Make owner", question: `Make ${name} an owner?`, confirm: `Make ${name} an owner`, text: `${name} can then do all that you can: ${OWNER_WORK}.${isPrivate ? " They will also see everybody's clients and work." : ""} An owner can also remove other owners, you included.` };
  return (
    <ConfirmStep
      trigger={(ask) => <TextAction onClick={ask}>{words.action}{!person.is_you && <span className="sr-only"> ({name})</span>}</TextAction>}
      question={words.question}
      confirm={words.confirm}
      cancel="Cancel"
      isBusy={isBusy}
      onConfirm={onConfirm}
    >
      {words.text}
    </ConfirmStep>
  );
}
