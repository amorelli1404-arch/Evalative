"use client";

/**
 * components/dashboard/personal/fields.tsx
 *
 * Form controls shared by the client, listing and property forms and the
 * settings: a labelled field whose hint and error are read out with it.
 */

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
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
  /** The heading it stands under. Options of one group follow each other. */
  group?: string;
}

const optionOf = ({ value, label }: SelectOption) => <option key={value} value={value}>{label}</option>;

/** The options in their order, those of a group under its heading. */
function Options({ options }: { options: readonly SelectOption[] }) {
  if (options.every(({ group }) => group === undefined)) return <>{options.map(optionOf)}</>;
  const groups = Array.from(new Set(options.map(({ group }) => group)));
  return (
    <>
      {groups.map((group) => {
        const own = options.filter((option) => option.group === group).map(optionOf);
        return group === undefined ? own : <optgroup key={group} label={group}>{own}</optgroup>;
      })}
    </>
  );
}

/** `emptyLabel` is the choice that stands for nothing chosen; without it something always is. */
export function SelectField({ label, hint, error, isErrorAlert, value, onChange, options, emptyLabel }: FieldProps & { options: readonly SelectOption[]; emptyLabel?: string }) {
  const { id, control } = useFieldIds(hint, error);
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} isErrorAlert={isErrorAlert}>
      <select {...control} value={value} onChange={(event) => onChange(event.target.value)}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        <Options options={options} />
      </select>
    </FieldFrame>
  );
}
