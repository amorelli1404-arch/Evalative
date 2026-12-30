"use client";

/**
 * components/dashboard/profit/parts.tsx
 *
 * What the forms and lists of the profit page share: choosing an agent, a
 * form with its save button, and the question before something is deleted.
 */

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AgentRef } from "../../../lib/profit/types";
import { MAX_NAME } from "../../../lib/profit/dealForm";
import { Card, Notice, SecondaryButton } from "../cards";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";

const SOMEBODY_ELSE = "other";
const choiceOf = ({ id, name }: AgentRef): string => (id !== null ? `id:${id}` : `name:${name.trim().toLowerCase()}`);

interface AgentFieldProps {
  label: string;
  value: AgentRef;
  /** The team, and everybody entered before. */
  people: readonly AgentRef[];
  error?: string;
  onChange: (agent: AgentRef) => void;
}

/** Somebody of the agency, or a name for an agent who does not use Evalative. */
export function AgentField({ label, value, people, error, onChange }: AgentFieldProps) {
  const isKnown = people.some((person) => choiceOf(person) === choiceOf(value));
  const [isTyping, setIsTyping] = useState(value.id === null && value.name !== "" && !isKnown);
  // Somebody who has left the agency stays on their deals.
  const everybody = value.id !== null && !isKnown ? [...people, value] : people;
  const options = [...everybody.map((person) => ({ value: choiceOf(person), label: person.name })), { value: SOMEBODY_ELSE, label: "Somebody else" }];
  const choose = (choice: string) => {
    setIsTyping(choice === SOMEBODY_ELSE);
    onChange(everybody.find((person) => choiceOf(person) === choice) ?? { id: null, name: "" });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SelectField label={label} value={isTyping ? SOMEBODY_ELSE : value.name === "" ? "" : choiceOf(value)} options={options} emptyLabel="Choose the agent" error={isTyping ? undefined : error} onChange={choose} />
      {isTyping && <TextField label="Their name" value={value.name} maxLength={MAX_NAME} error={error} onChange={(name) => onChange({ id: null, name })} />}
    </div>
  );
}

/** A figure that opens what is behind it. */
export function FigureButton({ label, onOpen, children }: { label: string; onOpen: () => void; children: ReactNode }) {
  return <button type="button" className="ws-link min-h-[44px] text-left tabular-nums" style={{ color: "inherit", font: "inherit" }} aria-label={label} onClick={onOpen}>{children}</button>;
}

interface ProfitFormProps {
  title: string;
  description?: ReactNode;
  submitLabel: string;
  children: ReactNode;
  /** Saves. Answers what went wrong, "fields" when a field has to be looked at, or null when it is done. */
  onSubmit: () => Promise<string | null>;
  /** A field is still marked, so the line that says so stays. */
  hasErrors: boolean;
  onCancel: () => void;
  /** Below the buttons, for what is not saving. */
  footer?: ReactNode;
}

/** Said after Cancel, so that the focus has somewhere to go. */
export const NOT_SAVED = "Closed without saving.";
export const NOT_DELETED = "Nothing was deleted.";
export const CHECK_FIELDS = "fields";

/** A form in a card of its own. It opens where a button was, so its title takes the focus. */
export function ProfitForm({ title, description, submitLabel, children, onSubmit, hasErrors, onCancel, footer }: ProfitFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setProblem(null);
    setIsBusy(true);
    const wrong = await onSubmit();
    // A saved form is closed by whoever opened it.
    if (wrong === null) return;
    setIsBusy(false);
    setProblem(wrong);
    if (wrong === CHECK_FIELDS) window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  const said = problem !== CHECK_FIELDS ? problem : hasErrors ? FIX_FIELDS : null;
  return (
    <Card headingLevel={3} title={<span ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>{title}</span>} description={description}>
      <form ref={formRef} noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
        {children}
        {said && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{said}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PrimaryButton type="submit" isBusy={isBusy}>{isBusy ? "Saving…" : submitLabel}</PrimaryButton>
          <TextAction className="min-h-[44px]" disabled={isBusy} onClick={onCancel}>Cancel</TextAction>
        </div>
      </form>
      {footer}
    </Card>
  );
}

export function FieldGroup({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 pt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <legend className="sr-only">{title}</legend>
      <p aria-hidden="true" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</p>
      {hint && <p className="mt-1 max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{hint}</p>}
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </fieldset>
  );
}

interface DeleteQuestionProps {
  subject: string;
  children: ReactNode;
  /** Answers what went wrong, or null. */
  onDelete: () => Promise<string | null>;
  onKeep: () => void;
}

export function DeleteQuestion({ subject, children, onDelete, onKeep }: DeleteQuestionProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The last button is the safe choice.
  useEffect(() => { groupRef.current?.querySelector<HTMLElement>("button:last-of-type")?.focus(); }, []);
  const remove = async () => {
    setIsBusy(true);
    const wrong = await onDelete();
    if (wrong === null) return;
    setIsBusy(false);
    setProblem(wrong);
  };
  return (
    <div ref={groupRef} role="group" aria-label={`Delete ${subject}`}>
      <Notice tone="negative" title={`Delete ${subject}?`} actions={<><SecondaryButton size="md" isBusy={isBusy} onClick={() => void remove()}><span style={{ color: COLORS.clay }}>Yes, delete for good</span></SecondaryButton><SecondaryButton size="md" disabled={isBusy} onClick={onKeep}>Keep</SecondaryButton></>}>
        <p>{children} It cannot be brought back.</p>
        {problem && <p role="alert" className="mt-1" style={{ color: COLORS.clay }}>{problem}</p>}
      </Notice>
    </div>
  );
}
