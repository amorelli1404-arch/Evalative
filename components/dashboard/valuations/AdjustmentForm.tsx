"use client";

/**
 * components/dashboard/valuations/AdjustmentForm.tsx
 *
 * One dollar adjustment: added to the price or taken off it, how much and
 * why. The form suggests no amount. Another amount than the agent's own rate,
 * and leaving a home out, ask for a reason too.
 */

import { useState } from "react";
import { MAX_REASON_LENGTH, type Adjustment } from "../../../lib/valuations";
import { PRICE_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { formatCurrency, formatSignedCurrency } from "../ui";
import { FairHousingNote } from "./ClientText";

const ADJUSTMENT_RULE: AmountRule = { ...PRICE_RULE, message: "Enter an amount in dollars, such as 5,000." };
const EXCEPTION_RULE: AmountRule = { ...PRICE_RULE, min: 0, message: "Enter an amount in dollars, or 0." };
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
      <FairHousingNote />
    </StepForm>
  );
}

/** Another amount than the rate at one sale, with why. It can be zero: no adjustment at all. */
export function ExceptionForm({ adjustment, due, priceWithoutIt, onSave, onClose }: Omit<AdjustmentFormProps, "adjustment" | "onSave"> & { adjustment: Adjustment; due: number | null; onSave: (change: Pick<Adjustment, "amount" | "exception">) => string | null }) {
  const [direction, setDirection] = useState((adjustment.amount || due || 0) >= 0 ? "add" : "subtract");
  const [amount, setAmount] = useState(() => amountText(Math.abs(adjustment.amount)));
  const [exception, setException] = useState(adjustment.exception ?? "");
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const read = readRuled(amount, EXCEPTION_RULE);
  const size = "error" in read ? null : read.value;
  const signed = size === null ? null : direction === "subtract" && size !== 0 ? -size : size;
  const amountError = signed === null ? EXCEPTION_RULE.message : priceWithoutIt + signed <= 0 ? `That is more than the price of ${formatCurrency(priceWithoutIt)}.` : undefined;
  const reasonError = exception.trim() === "" ? "Enter why this sale is different." : undefined;
  const save = (): boolean => {
    setHasTried(true);
    const wrong = amountError || reasonError || signed === null ? FIX_FIELDS : onSave({ amount: signed, exception: exception.trim() });
    setProblem(wrong);
    return wrong === null;
  };
  return (
    <StepForm isFocusedOnOpen submitLabel="Use this amount" skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={onClose} onBack={null} problem={problem}>
      <p style={{ ...TYPE.body, color: COLORS.ink }}>{adjustment.reason}.{due !== null && ` Your rate gives ${formatSignedCurrency(due)}.`}</p>
      <div className="grid md:grid-cols-3 gap-x-6 gap-y-5">
        <TextField label="Why is this sale different?" value={exception} onChange={setException} error={hasTried ? reasonError : undefined} maxLength={MAX_REASON_LENGTH} hint="Your client sees it beside the amount." />
        <SelectField label="Direction" value={direction} onChange={(next) => setDirection(next || direction)} options={DIRECTIONS} />
        <TextField label="Amount ($)" value={amount} onChange={setAmount} error={hasTried ? amountError : undefined} inputMode="decimal" hint="Enter 0 for no adjustment." />
      </div>
      <FairHousingNote />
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
