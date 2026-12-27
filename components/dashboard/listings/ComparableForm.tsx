"use client";

/**
 * components/dashboard/listings/ComparableForm.tsx
 *
 * One comparable typed in by the agent, for example from the MLS. Whether
 * its price was asked or paid has to be chosen: it is never assumed.
 */

import { useState } from "react";
import { MAX_COMPARABLE_ADDRESS_LENGTH, type EnteredComparable } from "../../../lib/listings";
import { SelectField, TextField } from "../personal/fields";
import ReturnedNote from "../clients/ReturnedNote";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { useKeptDraft } from "../useKeptDraft";
import { DAYS_RULE, PRICE_RULE, SQFT_RULE, readRuled } from "./fields";

export const COMPARABLE_KINDS: Record<EnteredComparable["kind"], string> = { sold: "Sold", asking: "Asking" };
const KIND_OPTIONS = [
  { value: "sold", label: "What it sold for" },
  { value: "asking", label: "What it is asking" },
];

interface Draft {
  address: string;
  price: string;
  kind: string;
  sqft: string;
  days: string;
}

const EMPTY_DRAFT: Draft = { address: "", price: "", kind: "", sqft: "", days: "" };

type DraftErrors = Partial<Record<keyof Draft, string>>;
type Checked = { comparable: Omit<EnteredComparable, "id"> } | { errors: DraftErrors };

function checkDraft(draft: Draft): Checked {
  const address = draft.address.trim();
  const price = readRuled(draft.price, PRICE_RULE);
  const sqft = readRuled(draft.sqft, SQFT_RULE);
  const days = readRuled(draft.days, DAYS_RULE);
  const kind = draft.kind === "sold" || draft.kind === "asking" ? draft.kind : null;
  if (address !== "" && kind !== null && "value" in price && price.value !== null && "value" in sqft && "value" in days) {
    return { comparable: { address, price: price.value, kind, sqft: sqft.value, daysOnMarket: days.value } };
  }
  return {
    errors: {
      ...(address === "" && { address: "Enter the address." }),
      ...(("error" in price || price.value === null) && { price: PRICE_RULE.message }),
      ...(kind === null && { kind: "Choose whether it sold or is asking." }),
      ...("error" in sqft && { sqft: sqft.error }),
      ...("error" in days && { days: days.error }),
    },
  };
}

interface ComparableFormProps {
  /** What is typed is kept under this name until it is saved (useKeptDraft). */
  draftName: string;
  /** Returns what went wrong, in words for the user, or null. */
  onAdd: (comparable: EnteredComparable) => string | null;
  onCancel: () => void;
}

export default function ComparableForm({ draftName, onAdd, onCancel }: ComparableFormProps) {
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<Draft>(draftName, () => EMPTY_DRAFT);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const checked = checkDraft(draft);
  const errors: DraftErrors = hasTried && "errors" in checked ? checked.errors : {};
  const set = (key: keyof Draft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const save = (): boolean => {
    setHasTried(true);
    const wrong = "errors" in checked ? FIX_FIELDS : onAdd({ ...checked.comparable, id: crypto.randomUUID() });
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onCancel();
  };
  return (
    <StepForm isFocusedOnOpen={isFresh} submitLabel="Add comparable" skipLabel="Cancel" onSubmit={save} onSaved={() => undefined} onNext={cancel} onBack={null} problem={problem}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-5">
        <TextField label="Address" value={draft.address} onChange={set("address")} error={errors.address} maxLength={MAX_COMPARABLE_ADDRESS_LENGTH} />
        <TextField label="Price ($)" value={draft.price} onChange={set("price")} error={errors.price} inputMode="decimal" />
        <SelectField label="This price is" value={draft.kind} onChange={set("kind")} error={errors.kind} options={KIND_OPTIONS} emptyLabel="Choose one" />
        <TextField label="Square feet (optional)" value={draft.sqft} onChange={set("sqft")} error={errors.sqft} inputMode="decimal" />
        <TextField label="Days on market (optional)" value={draft.days} onChange={set("days")} error={errors.days} inputMode="numeric" />
      </div>
    </StepForm>
  );
}
