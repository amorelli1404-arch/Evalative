"use client";

/**
 * components/dashboard/valuations/AdjustmentForm.tsx
 *
 * One dollar adjustment: added to the price or taken off it, how much and
 * why. The form suggests no amount. Leaving a home out asks for a reason too.
 */

import { useState } from "react";
import { MAX_REASON_LENGTH, type Adjustment } from "../../../lib/valuations";
import { PRICE_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { formatCurrency } from "../ui";

const ADJUSTMENT_RULE: AmountRule = { ...PRICE_RULE, message: "Enter an amount in dollars, such as 5,000." };
const DIRECTIONS = [{ value: "add", label: "Add to the price" }, { value: "subtract", label: "Take off the price" }];

interface AdjustmentFormProps {
  /** The one being changed; null for a new one. */
  adjustment: Adjustment | null;
  /** The price with every other adjustment. */
  priceWithoutIt: number;
  onSave: (adjustment: Omit<Adjustment, "id">) => string | null;
  onClose: () => void;
}

export default function AdjustmentForm({ adjustment, priceWithoutIt, onSave, onClose }: AdjustmentFormProps) {
  const [direction, setDirection] = useState(adjustment === null ? "" : adjustment.amount > 0 ? "add" : "subtract");
  const [amount, setAmount] = useState(() => amountText(adjustment === null ? null : Math.abs(adjustment.amount)));
  const [reason, setReason] = useState(adjustment?.reason ?? "");
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const read = readRuled(amount, ADJUSTMENT_RULE);
  const size = "error" in read ? null : read.value;
  const signed = size === null ? null : direction === "subtract" ? -size : size;
  const amountError = size === null ? ADJUSTMENT_RULE.message : priceWithoutIt + (signed ?? 0) <= 0 ? `That is more than the price of ${formatCurrency(priceWithoutIt)}.` : undefined;
  const directionError = direction === "" ? "Choose one." : undefined;
  const reasonError = reason.trim() === "" ? "Enter the reason." : undefined;
  const save = (): boolean => {
    setHasTried(true);
    const wrong = amountError || directionError || reasonError || signed === null ? FIX_FIELDS : onSave({ amount: signed, reason: reason.trim() });
    setProblem(wrong);
    return wrong === null;
  };
  return (
    <StepForm isFocusedOnOpen submitLabel={adjustment ? "Save changes" : "Add adjustment"} skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={onClose} onBack={null} problem={problem}>
      <div className="grid md:grid-cols-3 gap-x-6 gap-y-5">
        <TextField label="Reason" value={reason} onChange={setReason} error={hasTried ? reasonError : undefined} maxLength={MAX_REASON_LENGTH} hint="Such as “No garage”. Your client sees it." />
        <SelectField label="Direction" value={direction} onChange={setDirection} error={hasTried ? directionError : undefined} options={DIRECTIONS} emptyLabel="Choose one" hint="Add where this home lacks something the property has." />
        <TextField label="Amount ($)" value={amount} onChange={setAmount} error={hasTried ? amountError : undefined} inputMode="decimal" />
      </div>
    </StepForm>
  );
}

export function LeaveOutForm({ onSave, onClose }: { onSave: (reason: string) => string | null; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isMissing = reason.trim() === "";
  const save = (): boolean => {
    setHasTried(true);
    const wrong = isMissing ? FIX_FIELDS : onSave(reason.trim());
    setProblem(wrong);
    return wrong === null;
  };
  return (
    <StepForm isFocusedOnOpen submitLabel="Leave it out" skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={onClose} onBack={null} problem={problem}>
      <div className="max-w-xl"><TextField label="Why is it left out?" value={reason} onChange={setReason} error={hasTried && isMissing ? "Enter the reason." : undefined} maxLength={MAX_REASON_LENGTH} hint="For your own records. It is not printed." /></div>
    </StepForm>
  );
}
