"use client";

/**
 * components/dashboard/listings/fields.tsx
 *
 * The fields a listing needs beside the shared ones: an amount typed as
 * money, saved when the field is left or Enter is pressed, and a date. What
 * was typed stays in the box until it can be read; nothing is filled in.
 */

import { useId, useState, type ReactNode } from "react";
import { readAmount } from "../../../lib/listings";
import { MAX_COMMISSION_PERCENT, MAX_COST } from "../../../lib/netSheet";
import { TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";

export const LABEL_STYLE = { ...TYPE.caption, fontWeight: 500, color: COLORS.ink } as const;

/** What an amount may be, within the limits lib/listings.ts keeps. */
export interface AmountRule {
  min: number;
  max: number;
  isWhole?: boolean;
  /** The sign that may be typed with the amount. */
  sign?: "$" | "%";
  message: string;
}

export const PRICE_RULE: AmountRule = { min: 1, max: 1_000_000_000, sign: "$", message: "Enter a price in dollars, such as 450,000." };
export const COST_RULE: AmountRule = { min: 0, max: MAX_COST, sign: "$", message: "Enter an amount in dollars, such as 6,500. Enter 0 if there is none." };
export const PERCENT_RULE: AmountRule = { min: 0, max: MAX_COMMISSION_PERCENT, sign: "%", message: "Enter a percentage from 0 to 100." };
export const DAYS_RULE: AmountRule = { min: 0, max: 10_000, isWhole: true, message: "Enter a whole number of days." };
export const SQFT_RULE: AmountRule = { min: 1, max: 1_000_000, message: "Enter the size in square feet, such as 1,850." };

/** An amount as it stands in a field: "450,000". Blank while nothing is entered. */
export const amountText = (value: number | null): string => (value === null ? "" : value.toLocaleString("en-US", { maximumFractionDigits: 3 }));

/** The typed amount, or what is wrong with it. Blank is null, never zero. */
export function readRuled(text: string, rule: AmountRule): { value: number | null } | { error: string } {
  const value = readAmount(text, rule.sign ?? null);
  if (value === null) return { value };
  if (value === undefined || value < rule.min || value > rule.max || (rule.isWhole && !Number.isInteger(value))) return { error: rule.message };
  return { value };
}

interface AmountFieldProps {
  label: string;
  value: number | null;
  rule: AmountRule;
  hint?: ReactNode;
  /** What applies when the field is cleared, shown in it again. */
  emptyValue?: number;
  /** Saves the amount. Returns what went wrong, or null. */
  onCommit: (value: number | null) => string | null;
}

export function AmountField({ label, value, rule, hint, emptyValue, onCommit }: AmountFieldProps) {
  const [text, setText] = useState(() => amountText(value));
  const [shownValue, setShownValue] = useState(value);
  const [error, setError] = useState<string | undefined>(undefined);

  // The amount was changed somewhere else: another tab, or a button beside the field.
  if (!Object.is(value, shownValue)) {
    setShownValue(value);
    setText(amountText(value));
    setError(undefined);
  }

  const commit = () => {
    // Only looked at: a value with more decimals than are shown must not be rounded by leaving its field.
    if (text === amountText(value)) {
      setError(undefined);
      return;
    }
    const read = readRuled(text, rule);
    if ("error" in read) {
      setError(read.error);
      return;
    }
    const applied = read.value ?? emptyValue ?? null;
    setText(amountText(applied));
    setError(applied === value ? undefined : onCommit(read.value) ?? undefined);
  };

  return (
    <TextField
      label={label}
      hint={hint}
      error={error}
      isErrorAlert
      value={text}
      inputMode="decimal"
      onChange={(next) => { setText(next); setError(undefined); }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        commit();
      }}
    />
  );
}

interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD, or null while no day is chosen. */
  value: string | null;
  onChange: (value: string | null) => void;
  hint?: string;
  error?: string;
  max?: string;
}

export function DateField({ label, value, onChange, hint, error, max }: DateFieldProps) {
  const id = useId();
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5" style={LABEL_STYLE}>{label}</label>
      <input
        id={id}
        type="date"
        value={value ?? ""}
        max={max}
        aria-describedby={described || undefined}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value || null)}
        className="ws-input w-full px-3 h-11 border"
        style={{ ...INPUT_STYLE, ...TYPE.body, colorScheme: "dark", borderColor: error ? COLORS.clay : INPUT_STYLE.borderColor }}
      />
      {hint && <p id={`${id}-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{error}</p>}
    </div>
  );
}
