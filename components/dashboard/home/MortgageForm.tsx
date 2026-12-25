"use client";

/** The two mortgage figures the dashboard needs, asked for where they are missing and saved to the account. */

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAccountService } from "../../../lib/api/accountService";
import { describeRequestError, updateMortgageInfo } from "../../../lib/api/client";
import { readMortgageDraft, type MortgageDraft, type MortgageErrors } from "../../../lib/homeStatement";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, TextAction } from "../ui";

const FIELDS = [
  { key: "balance", label: "Balance owed ($)", placeholder: "210,000" },
  { key: "rate", label: "Interest rate (% a year)", placeholder: "6.5" },
] as const;

interface MortgageFormProps {
  propertyId: string;
  /** The form stays in its saving state until this settles. */
  onSaved: () => Promise<void>;
  onSavingChange: (isSaving: boolean) => void;
  /** The save failed after the form had gone from the page, so somebody else has to say it. Null when a new save starts. */
  onLateFailure: (message: string | null) => void;
  onCancel: () => void;
}

export default function MortgageForm({ propertyId, onSaved, onSavingChange, onLateFailure, onCancel }: MortgageFormProps) {
  const { getToken } = useAccountService();
  const id = useId();
  const firstRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<MortgageDraft>({ balance: "", rate: "" });
  const [errors, setErrors] = useState<MortgageErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isShown = useRef(false);
  useEffect(() => {
    isShown.current = true;
    firstRef.current?.focus({ preventScroll: true });
    return () => { isShown.current = false; };
  }, []);
  const markSaving = (next: boolean) => {
    setIsSaving(next);
    onSavingChange(next);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    const read = readMortgageDraft(draft);
    setProblem(null);
    setErrors("errors" in read ? read.errors : {});
    if ("errors" in read) return;
    onLateFailure(null);
    markSaving(true);
    try {
      await updateMortgageInfo(getToken, propertyId, { estimated_mortgage_balance: read.balance, estimated_mortgage_rate: read.ratePercent });
    } catch (error) {
      const message = describeRequestError(error);
      if (!isShown.current) return onLateFailure(message);
      setProblem(message);
      markSaving(false);
      return;
    }
    await onSaved();
    markSaving(false);
  };

  return (
    <form onSubmit={save} noValidate aria-label="Your mortgage" className="pt-3 pb-4">
      <div className="grid sm:grid-cols-2 gap-4">
        {FIELDS.map(({ key, label, placeholder }, index) => {
          const error = errors[key];
          return (
            <div key={key}>
              <label htmlFor={`${id}-${key}`} className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</label>
              <input
                ref={index === 0 ? firstRef : undefined}
                id={`${id}-${key}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={placeholder}
                value={draft[key]}
                onChange={(event) => { const text = event.target.value; setDraft((current) => ({ ...current, [key]: text })); }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-${key}-error` : undefined}
                className="ws-input w-full min-h-[44px] px-3 border"
                style={{ ...TYPE.body, ...INPUT_STYLE, borderColor: error ? COLORS.clay : INPUT_STYLE.borderColor }}
              />
              {error && <p id={`${id}-${key}-error`} className="mt-1" style={{ ...TYPE.body, color: COLORS.clay }}>{error}</p>}
            </div>
          );
        })}
      </div>
      <p className="mt-3" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>Both are on your latest mortgage statement. They are saved to your account and used for this home&apos;s equity and cash flow.</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <PrimaryButton type="submit" disabled={isSaving}>{isSaving ? "Saving" : "Save"}</PrimaryButton>
        <TextAction onClick={onCancel} disabled={isSaving}>Cancel</TextAction>
      </div>
      <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem && <span className="block mt-3">{problem}</span>}</p>
    </form>
  );
}
