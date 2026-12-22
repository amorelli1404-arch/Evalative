"use client";

/**
 * components/dashboard/projects/fields.tsx
 *
 * The inputs of a renovation project. Dollar and date fields save each
 * usable value as it is typed and say why when one is not usable; the last
 * good value is then kept.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatAmountDraft, readAmount, readDay, type FieldReading } from "../../../lib/renovationProjects";
import { COLORS, FONT_FAMILY, TYPE } from "../theme";
import { INPUT_STYLE, TextAction } from "../ui";

const INPUT_CLASS = "ws-input w-full px-2.5 py-2 text-sm border";
const LABEL_STYLE = { ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted } as const;

interface ShellProps {
  label: string;
  htmlFor: string;
  problem?: string | null;
  children: ReactNode;
}

function FieldShell({ label, htmlFor, problem, children }: ShellProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block mb-1.5" style={LABEL_STYLE}>{label}</label>
      {children}
      {problem && <p id={`${htmlFor}-problem`} role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}

const problemProps = (id: string, problem: string | null | undefined) => (problem ? { "aria-invalid": true, "aria-describedby": `${id}-problem` } : {});
const fieldStyle = (hasProblem: boolean, font: string = FONT_FAMILY.body) => ({ ...INPUT_STYLE, fontFamily: font, borderColor: hasProblem ? COLORS.clay : INPUT_STYLE.borderColor });

interface TextFieldProps {
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  placeholder?: string;
  /** For a field that appears because the user just asked for it. */
  autoFocus?: boolean;
  problem?: string | null;
}

export function TextField({ label, value, maxLength, onChange, placeholder, autoFocus, problem }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell label={label} htmlFor={id} problem={problem}>
      <input id={id} type="text" value={value} maxLength={maxLength} placeholder={placeholder} autoFocus={autoFocus} autoComplete="off" onChange={(event) => onChange(event.target.value)} className={INPUT_CLASS} style={fieldStyle(Boolean(problem))} {...problemProps(id, problem)} />
    </FieldShell>
  );
}

export function TextArea({ label, value, maxLength, onChange, placeholder, rows = 2 }: Omit<TextFieldProps, "autoFocus" | "problem"> & { rows?: number }) {
  const id = useId();
  return (
    <FieldShell label={label} htmlFor={id}>
      <textarea id={id} value={value} maxLength={maxLength} placeholder={placeholder} rows={rows} onChange={(event) => onChange(event.target.value)} className={`${INPUT_CLASS} resize-y`} style={{ ...fieldStyle(false), lineHeight: 1.6 }} />
    </FieldShell>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  const id = useId();
  const pick = (text: string) => {
    const chosen = options.find((option) => option.value === text);
    if (chosen) onChange(chosen.value);
  };
  return (
    <FieldShell label={label} htmlFor={id}>
      <select id={id} value={value} onChange={(event) => pick(event.target.value)} className={INPUT_CLASS} style={fieldStyle(false)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </FieldShell>
  );
}

interface DraftOptions<T> {
  value: T | null;
  read: (text: string) => FieldReading<T>;
  format: (value: T | null) => string;
  onChange: (value: T | null) => void;
}

/** Keeps the text being typed apart from the value saved. */
function useFieldDraft<T>({ value, read, format, onChange }: DraftOptions<T>) {
  const [draft, setDraft] = useState(() => format(value));
  const [problem, setProblem] = useState<string | null>(null);
  const rules = useRef({ read, format });
  rules.current = { read, format };

  // A change from elsewhere (another tab) replaces the text; the text being typed is kept.
  useEffect(() => {
    setDraft((current) => {
      const reading = rules.current.read(current);
      return reading.ok && reading.value === value ? current : rules.current.format(value);
    });
    setProblem(null);
  }, [value]);

  const change = (text: string) => {
    setDraft(text);
    const reading = read(text);
    if (!reading.ok) return;
    setProblem(null);
    if (reading.value !== value) onChange(reading.value);
  };
  // A half-typed value is not a mistake yet, so it is judged on leaving the field.
  const settle = () => {
    const reading = read(draft);
    if (reading.ok) setDraft(format(reading.value));
    else setProblem(`${reading.problem} Not saved yet.`);
  };
  return { draft, problem, change, settle };
}

export function MoneyField({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  const id = useId();
  const { draft, problem, change, settle } = useFieldDraft({ value, read: readAmount, format: formatAmountDraft, onChange });
  return (
    <FieldShell label={`${label} ($)`} htmlFor={id} problem={problem}>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" value={draft} placeholder="Not entered" onChange={(event) => change(event.target.value)} onBlur={settle} className={`${INPUT_CLASS} tabular-nums`} style={fieldStyle(problem !== null, FONT_FAMILY.mono)} {...problemProps(id, problem)} />
    </FieldShell>
  );
}

const showDay = (value: string | null): string => value ?? "";

export function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const id = useId();
  const { draft, problem, change, settle } = useFieldDraft({ value, read: readDay, format: showDay, onChange });
  return (
    <FieldShell label={label} htmlFor={id} problem={problem}>
      <input id={id} type="date" value={draft} onChange={(event) => change(event.target.value)} onBlur={settle} className={INPUT_CLASS} style={{ ...fieldStyle(problem !== null), colorScheme: "dark" }} {...problemProps(id, problem)} />
    </FieldShell>
  );
}

interface RemoveActionProps {
  /** What goes, for the question and for screen readers, e.g. "the quote from Hill Builders". */
  what: string;
  label?: string;
  /** What is lost, as a sentence. */
  consequence?: string;
  /** Skip the question when there is nothing to lose. */
  isEmpty?: boolean;
  onRemove: () => void;
}

/** Remove, with a question first. The keyboard goes to the question and comes back if the answer is no. */
export function RemoveAction({ what, label = "Remove", consequence = "This cannot be undone.", isEmpty = false, onRemove }: RemoveActionProps) {
  const [isAsking, setIsAsking] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const hasAsked = useRef(false);

  useEffect(() => {
    if (isAsking) hasAsked.current = true;
    if (hasAsked.current) boxRef.current?.querySelector("button")?.focus();
  }, [isAsking]);

  if (!isAsking) {
    return (
      <div ref={boxRef}>
        <TextAction onClick={() => (isEmpty ? onRemove() : setIsAsking(true))}>{label}<span className="sr-only"> {what}</span></TextAction>
      </div>
    );
  }
  return (
    <div
      ref={boxRef}
      role="alertdialog"
      aria-label={`Remove ${what}?`}
      onKeyDown={(event) => { if (event.key === "Escape") setIsAsking(false); }}
      className="ws-fade p-4 flex flex-wrap items-center justify-between gap-4"
      style={{ border: `1px solid ${COLORS.clay}`, backgroundColor: COLORS.claySoft }}
    >
      <p style={{ ...TYPE.body, color: COLORS.ink }}>Remove {what}? {consequence}</p>
      <span className="flex items-center gap-5">
        <TextAction onClick={() => setIsAsking(false)}>Keep</TextAction>
        <button type="button" onClick={onRemove} className="px-4 py-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.canvas, backgroundColor: COLORS.clay }}>Yes, remove</button>
      </span>
    </div>
  );
}

/** Moves the keyboard to a list's add button once an entry, and the button that removed it, are gone. */
export function useFocusAfterRemove() {
  const addRef = useRef<HTMLDivElement>(null);
  const [removedCount, setRemovedCount] = useState(0);
  useEffect(() => {
    if (removedCount > 0) addRef.current?.querySelector("button")?.focus();
  }, [removedCount]);
  return { addRef, focusAdd: () => setRemovedCount((count) => count + 1) };
}

/** A quiet note under a figure or list. */
export function Note({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "caution" | "risk" }) {
  const color = tone === "risk" ? COLORS.clay : tone === "caution" ? COLORS.ochre : COLORS.inkMuted;
  return <p style={{ ...TYPE.caption, color }}>{children}</p>;
}
