"use client";

/**
 * components/dashboard/clients/ClientForm.tsx
 *
 * Adds a client or changes one. Only the name is needed. A client can also
 * be added for a colleague, where the agency keeps work apart (ClientFor.tsx).
 */

import { useId, useState } from "react";
import {
  CLIENT_GOALS, CLIENT_GOAL_KEYS, CLIENT_STAGES, CLIENT_STAGE_KEYS, EMPTY_CLIENT, MAX_CLIENT_NAME_LENGTH, MAX_CLIENT_NOTES_LENGTH, MAX_CONTACT_LENGTH, MAX_NEXT_STEP_LENGTH,
  clientErrors, withEdits, type Client, type ClientDetails, type ClientGoal, type ClientStage,
} from "../../../lib/clients";
import { useIsShared } from "../agency/AgencyAccountProvider";
import { useClientPeople } from "../agency/useWorkScope";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";
import { draftKey, newDraftKey, useKeptDraft } from "../useKeptDraft";
import BuyerFields from "./BuyerFields";
import ClientFor, { type ClientForChoice } from "./ClientFor";
import ReturnedNote from "./ReturnedNote";

const LABEL = { ...TYPE.caption, fontWeight: 500, color: COLORS.ink } as const;
const FIELD = { ...INPUT_STYLE, ...TYPE.body } as const;
const GOAL_OPTIONS = CLIENT_GOAL_KEYS.filter((key) => key !== "unsure").map((value) => ({ value, label: CLIENT_GOALS[value] }));
const THEIR_NAMESAKE = "They already have a client with this name. Add something to tell them apart.";
const STAGE_OPTIONS = CLIENT_STAGE_KEYS.filter((key) => key !== "new").map((value) => ({ value, label: CLIENT_STAGES[value] }));

interface ClientFormProps {
  clients: readonly Client[];
  /** The client being changed; null for a new one. */
  client: Client | null;
  /** Returns what went wrong, in words for the user, or null. */
  onSave: (details: ClientDetails) => string | null;
  onCancel: () => void;
  /** Whose a new client is. */
  forPerson?: ClientForChoice;
}

export default function ClientForm({ clients, client, onSave, onCancel, forPerson }: ClientFormProps) {
  const { opened, draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<ClientDetails>(client ? draftKey("client", client.id) : newDraftKey("client", null), () => client ?? EMPTY_CLIENT);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();
  const isShared = useIsShared();
  const { myId, personIdOf, clientsOf } = useClientPeople();
  const colleague = client === null ? forPerson?.person ?? null : null;
  const checked = clientErrors(clients, draft, client?.id ?? null, clientsOf(client === null ? colleague?.id ?? myId : personIdOf(client.id)));
  const found = colleague !== null && checked.name !== undefined && draft.name.trim() !== "" ? { ...checked, name: THEIR_NAMESAKE } : checked;
  const errors = hasTried ? found : {};
  const set = <Key extends keyof ClientDetails>(key: Key) => (value: ClientDetails[Key]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = (): boolean => {
    setHasTried(true);
    const wrong = Object.keys(found).length > 0 ? found.list ?? FIX_FIELDS : onSave(client ? withEdits(opened, draft, client) : draft);
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onCancel();
  };

  return (
    // A saved form is closed by whoever opened it.
    <StepForm isFocusedOnOpen={isFresh} submitLabel={client ? "Save changes" : "Add client"} skipLabel="Cancel" onSubmit={save} onSaved={() => undefined} onNext={cancel} onBack={null} problem={problem}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <TextField label="Client name" value={draft.name} onChange={set("name")} error={errors.name} maxLength={MAX_CLIENT_NAME_LENGTH} />
        <SelectField label="What do they want to do?" value={draft.goal === "unsure" ? "" : draft.goal} onChange={(value) => set("goal")((value || "unsure") as ClientGoal)} options={GOAL_OPTIONS} emptyLabel={CLIENT_GOALS.unsure} />
        <TextField label="Email (optional)" value={draft.email} onChange={set("email")} error={errors.email} maxLength={MAX_CONTACT_LENGTH} inputMode="email" />
        <TextField label="Phone (optional)" value={draft.phone} onChange={set("phone")} error={errors.phone} maxLength={MAX_CONTACT_LENGTH} inputMode="tel" />
        <TextField label="Next step (optional)" value={draft.nextStep} onChange={set("nextStep")} maxLength={MAX_NEXT_STEP_LENGTH} hint="For example: send the CMA, call about the list price." />
        <div className="min-w-0">
          <label htmlFor={`${id}-day`} className="block mb-1.5" style={LABEL}>Do it by (optional)</label>
          <input id={`${id}-day`} type="date" value={draft.nextStepOn ?? ""} disabled={draft.nextStep.trim() === ""} onChange={(event) => set("nextStepOn")(event.target.value || null)} className="ws-input w-full px-3 h-11 border disabled:opacity-50" style={{ ...FIELD, colorScheme: "dark" }} />
        </div>
        {client && <SelectField label="Where things stand" value={draft.stage === "new" ? "" : draft.stage} onChange={(value) => set("stage")((value || "new") as ClientStage)} options={STAGE_OPTIONS} emptyLabel={CLIENT_STAGES.new} />}
        {client === null && forPerson && <ClientFor {...forPerson} />}
      </div>
      {(draft.goal === "buy" || draft.goal === "invest") && <BuyerFields search={draft.search ?? null} onChange={set("search")} error={errors.search} />}
      <div>
        <label htmlFor={`${id}-notes`} className="block mb-1.5" style={LABEL}>Private notes (optional)</label>
        <textarea id={`${id}-notes`} value={draft.notes} rows={3} maxLength={MAX_CLIENT_NOTES_LENGTH} aria-describedby={`${id}-notes-hint`} onChange={(event) => set("notes")(event.target.value)} className="ws-input w-full px-3 py-2 border" style={FIELD} />
        <p id={`${id}-notes-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{isShared ? "Colleagues who see this client can read them." : "Only for you."} These never print in a report.</p>
      </div>
    </StepForm>
  );
}
