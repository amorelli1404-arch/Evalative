"use client";

/**
 * components/dashboard/projects/fields.tsx
 *
 * The inputs shared by the agency's forms. Dollar and date fields save each
 * usable value as it is typed and say why when one is not usable; the last
 * good value is then kept.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatAmountDraft, readAmount, readDay, type FieldReading } from "../../../lib/fieldInput";
import { SecondaryButton } from "../cards";
import { noticeFrame } from "../states";
import { COLORS, FONT_FAMILY, TYPE } from "../theme";
import { INPUT_STYLE, TextAction } from "../ui";

const INPUT_CLASS = "ws-input w-full min-w-0 h-11 px-3 text-[16px] border";
const AREA_CLASS = "ws-input block w-full min-w-0 px-3 py-2.5 text-[16px] border resize-y";
/** Sets something without a label level with the fields beside it, whose labels are above them: one line of label text and its margin. */
export const LEVEL_WITH_FIELDS = "md:mt-[26px]";
const LABEL_STYLE = { ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted } as const;

interface RowLabel {
  /** For a row under another one with the same fields: on wide screens the first row's labels serve as the column headings. */
  isUnderHeading?: boolean;
}

interface ShellProps extends RowLabel {
  label: string;
  htmlFor: string;
  problem?: string | null;
  children: ReactNode;
}

function FieldShell({ label, htmlFor, problem, children, isUnderHeading = false }: ShellProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className={isUnderHeading ? "block mb-1.5 md:sr-only" : "block mb-1.5"} style={LABEL_STYLE}>{label}</label>
      {children}
      {problem && <p id={`${htmlFor}-problem`} role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}

const problemProps = (id: string, problem: string | null | undefined) => (problem ? { "aria-invalid": true, "aria-describedby": `${id}-problem` } : {});
const fieldStyle = (hasProblem: boolean, font: string = FONT_FAMILY.body) => ({ ...INPUT_STYLE, fontFamily: font, borderColor: hasProblem ? COLORS.clay : INPUT_STYLE.borderColor });

interface TextFieldProps extends RowLabel {
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  placeholder?: string;
  /** For a field that appears because the user just asked for it. */
  autoFocus?: boolean;
  problem?: string | null;
}

export function TextField({ label, value, maxLength, onChange, placeholder, autoFocus, problem, isUnderHeading }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell label={label} htmlFor={id} problem={problem} isUnderHeading={isUnderHeading}>
      <input id={id} type="text" value={value} maxLength={maxLength} placeholder={placeholder} autoFocus={autoFocus} autoComplete="off" onChange={(event) => onChange(event.target.value)} className={INPUT_CLASS} style={fieldStyle(Boolean(problem))} {...problemProps(id, problem)} />
    </FieldShell>
  );
}

export function TextArea({ label, value, maxLength, onChange, placeholder, rows = 2 }: Omit<TextFieldProps, "autoFocus" | "problem"> & { rows?: number }) {
  const id = useId();
  return (
    <FieldShell label={label} htmlFor={id}>
      <textarea id={id} value={value} maxLength={maxLength} placeholder={placeholder} rows={rows} onChange={(event) => onChange(event.target.value)} className={AREA_CLASS} style={{ ...fieldStyle(false), lineHeight: 1.6 }} />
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

export function MoneyField({ label, value, onChange, isUnderHeading }: RowLabel & { label: string; value: number | null; onChange: (value: number | null) => void }) {
  const id = useId();
  const { draft, problem, change, settle } = useFieldDraft({ value, read: readAmount, format: formatAmountDraft, onChange });
  return (
    <FieldShell label={`${label} ($)`} htmlFor={id} problem={problem} isUnderHeading={isUnderHeading}>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" value={draft} placeholder="Not entered" onChange={(event) => change(event.target.value)} onBlur={settle} className={`${INPUT_CLASS} tabular-nums`} style={fieldStyle(problem !== null, FONT_FAMILY.mono)} {...problemProps(id, problem)} />
    </FieldShell>
  );
}

const showDay = (value: string | null): string => value ?? "";

export function DateField({ label, value, onChange, isUnderHeading }: RowLabel & { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const id = useId();
  const { draft, problem, change, settle } = useFieldDraft({ value, read: readDay, format: showDay, onChange });
  return (
    <FieldShell label={label} htmlFor={id} problem={problem} isUnderHeading={isUnderHeading}>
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
  /** For the Remove button only: the question has a line of its own. */
  className?: string;
  onRemove: () => void;
}

/** Remove, with a question first. In a row of fields the question takes a line of its own. The keyboard goes to the question and comes back if the answer is no. */
export function RemoveAction({ what, label = "Remove", consequence = "This cannot be undone.", isEmpty = false, className = "", onRemove }: RemoveActionProps) {
  const [isAsking, setIsAsking] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const hasAsked = useRef(false);

  useEffect(() => {
    if (isAsking) hasAsked.current = true;
    if (hasAsked.current) boxRef.current?.querySelector("button")?.focus();
  }, [isAsking]);

  if (!isAsking) {
    return (
      <div ref={boxRef} className={`min-h-[44px] inline-flex items-center justify-self-end ${className}`}>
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
      className="ws-fade col-span-full p-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
      style={noticeFrame(COLORS.clay)}
    >
      <p className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>Remove {what}? {consequence}</p>
      <span className="flex items-center gap-2">
        <SecondaryButton size="md" onClick={() => setIsAsking(false)}>Keep</SecondaryButton>
        <button type="button" onClick={onRemove} className="px-4 min-h-[44px] text-[16px] font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.canvas, backgroundColor: COLORS.clay, borderRadius: "var(--ws-radius)" }}>Yes, remove</button>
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
