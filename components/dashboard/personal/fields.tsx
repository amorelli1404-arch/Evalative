"use client";

/**
 * components/dashboard/personal/fields.tsx
 *
 * Form controls shared by the setup steps and the profile: a labelled field
 * whose hint and error are read out with it, and the choice of goals.
 */

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { OBJECTIVES, OBJECTIVE_KEYS, type Objective } from "../../../lib/profile";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  /** The error is read out as it appears: for a field whose answer comes back later. */
  isErrorAlert?: boolean;
  value: string;
  onChange: (value: string) => void;
}

function useFieldIds(hint: ReactNode, error: string | undefined) {
  const id = useId();
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return {
    id,
    control: {
      id,
      "aria-describedby": described || undefined,
      "aria-invalid": error ? true : undefined,
      className: "ws-input w-full px-3 h-11 border disabled:opacity-50",
      style: { ...INPUT_STYLE, ...TYPE.body, borderColor: error ? COLORS.clay : INPUT_STYLE.borderColor },
    } as const,
  };
}

function FieldFrame({ id, label, hint, error, isErrorAlert = false, children }: Pick<FieldProps, "label" | "hint" | "error" | "isErrorAlert"> & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{hint}</p>}
      {error && <p id={`${id}-error`} role={isErrorAlert ? "alert" : undefined} className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{error}</p>}
    </div>
  );
}

type InputOptions = Pick<InputHTMLAttributes<HTMLInputElement>, "inputMode" | "maxLength" | "autoComplete" | "placeholder" | "disabled" | "onBlur" | "onKeyDown">;

export function TextField({ label, hint, error, isErrorAlert, value, onChange, ...input }: FieldProps & InputOptions) {
  const { id, control } = useFieldIds(hint, error);
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} isErrorAlert={isErrorAlert}>
      <input autoComplete="off" {...input} {...control} type="text" value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldFrame>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

/** `emptyLabel` is the choice that stands for nothing chosen. */
export function SelectField({ label, hint, error, value, onChange, options, emptyLabel }: FieldProps & { options: readonly SelectOption[]; emptyLabel: string }) {
  const { id, control } = useFieldIds(hint, error);
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <select {...control} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{emptyLabel}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </FieldFrame>
  );
}

/** Any number of goals, kept in the order they were chosen. */
export function ObjectivePicker({ value, onChange }: { value: readonly Objective[]; onChange: (next: Objective[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>What would you like to do? Choose any that apply. The first one you choose leads your dashboard.</legend>
      <div className="grid sm:grid-cols-2 gap-2">
        {OBJECTIVE_KEYS.map((key) => {
          const place = value.indexOf(key);
          const isOn = place >= 0;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isOn}
              onClick={() => onChange(isOn ? value.filter((other) => other !== key) : [...value, key])}
              className="ws-quick flex items-baseline justify-between gap-3 px-3.5 py-3 text-left"
              style={{ ...TYPE.body, color: COLORS.ink, border: `1px solid ${isOn ? COLORS.accent : COLORS.lineStrong}`, backgroundColor: isOn ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}
            >
              {OBJECTIVES[key].label}
              {isOn && <span className="shrink-0" style={{ ...TYPE.caption, color: COLORS.accent }}>{place === 0 ? "Leads" : "Chosen"}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
