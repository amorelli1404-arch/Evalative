"use client";

/**
 * components/dashboard/home/FollowUps.tsx
 *
 * The agent's own reminders, each with an optional due date and property.
 * The ones that are due stand in the list above this (today/Attention.tsx, on Tasks);
 * here are the rest, and the form that adds one. Kept in this browser;
 * nothing is sent, and the screen says so.
 */

import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { WHO_SEES } from "../../../lib/agency/workScope";
import { useIsShared } from "../agency/AgencyAccountProvider";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { useWorkScope } from "../agency/useWorkScope";
import WorkPerson from "../agency/WorkPerson";
import { MAX_FOLLOW_UPS, MAX_FOLLOW_UP_LENGTH, addFollowUp, dueState, removeFollowUp, sortFollowUps, type FollowUp } from "../../../lib/followUps";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { SecondaryButton } from "../cards";
import DueText from "../clients/DueText";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { Disclosure, INPUT_STYLE, TextAction, useShowMore } from "../ui";
import { Icon } from "../workspace/icons";

interface FollowUpCheckProps {
  item: FollowUp;
  /** The property it is about; null when none was chosen or it is gone. */
  record: PropertyRecord | null;
  onToggle: (item: FollowUp) => void;
  onOpenProperty: (id: string) => void;
}

/** The box that finishes a follow-up, with its text and the way to its property. */
export function FollowUpCheck({ item, record, onToggle, onOpenProperty }: FollowUpCheckProps) {
  return (
    <div className="min-w-0">
      <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-2.5">
        <input id={item.id} type="checkbox" checked={item.isDone} onChange={() => onToggle(item)} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
        <span id={`${item.id}-text`} className="min-w-0 break-words" style={{ ...TYPE.body, fontWeight: item.isDone ? 400 : 600, color: item.isDone ? COLORS.inkMuted : COLORS.ink, textDecoration: item.isDone ? "line-through" : undefined }}>{item.text}</span>
      </label>
      {record && <span className="block pl-8"><TextAction className="text-left" onClick={() => onOpenProperty(record.id)}>{record.title}</TextAction></span>}
      {!item.isDone && <div className="pl-8"><WorkPerson kind="task" id={item.id} subjectId={`${item.id}-text`} /></div>}
    </div>
  );
}

interface AddFormProps {
  records: readonly PropertyRecord[];
  onAdd: (input: { text: string; dueOn: string | null; propertyId: string | null }) => void;
  onCancel: () => void;
}

function AddForm({ records, onAdd, onCancel }: AddFormProps) {
  const [text, setText] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [hasTried, setHasTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dayId = useId();
  const isBlank = text.trim() === "";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isBlank) {
      onAdd({ text, dueOn: dueOn || null, propertyId: propertyId || null });
      return;
    }
    setHasTried(true);
    formRef.current?.querySelector<HTMLElement>("input")?.focus();
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="no-print mt-3 flex flex-col gap-4">
      <div className="grid items-start gap-x-5 gap-y-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <TextField label="Follow-up" value={text} onChange={setText} maxLength={MAX_FOLLOW_UP_LENGTH} error={hasTried && isBlank ? "Enter what you need to do." : undefined} hint="For example: call the lender, chase the inspection report." />
        <div className="min-w-0">
          <label htmlFor={dayId} className="block mb-1.5" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>Due date (optional)</label>
          <input id={dayId} type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} className="ws-input w-full px-3 h-11 border" style={{ ...INPUT_STYLE, ...TYPE.body, colorScheme: "dark" }} />
        </div>
        {records.length > 0 && <SelectField label="Property (optional)" value={propertyId} onChange={setPropertyId} options={records.map((record) => ({ value: record.id, label: record.title }))} emptyLabel="No property" />}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <SecondaryButton type="submit" size="md">Save follow-up</SecondaryButton>
        <TextAction onClick={onCancel}>Cancel</TextAction>
      </div>
    </form>
  );
}

interface FollowUpsProps {
  /** All but the ones that are due, which the list above shows. */
  items: readonly FollowUp[];
  /** Some are due and stand above. */
  hasDue: boolean;
  isFull: boolean;
  /** False when the browser refused to store the last change. */
  isKept: boolean;
  today: string;
  records: readonly PropertyRecord[];
  update: (change: (list: FollowUp[]) => FollowUp[]) => void;
  onToggle: (item: FollowUp) => void;
  onOpenProperty: (id: string) => void;
  /** Says what happened, and takes the focus from a control that is gone. */
  onSay: (message: string) => void;
}

export default function FollowUps({ items, hasDue, isFull, isKept, today, records, update, onToggle, onOpenProperty, onSay }: FollowUpsProps) {
  const isShared = useIsShared();
  const scope = useWorkScope();
  const [isAdding, setIsAdding] = useState(false);
  const addRef = useRef<HTMLDivElement>(null);
  const sorted = sortFollowUps(items);
  const later = sorted.filter((item) => !item.isDone);
  const { isYours: isOnlyMine, showOwn } = usePeopleChoice();
  const finished = sorted.filter((item) => item.isDone);
  const moreLater = useShowMore(later);
  const moreFinished = useShowMore(finished);
  const byId = useMemo(() => new Map(records.map((record) => [record.id, record])), [records]);

  const add: AddFormProps["onAdd"] = (input) => {
    const id = `follow-${Date.now().toString(36)}`;
    update((list) => addFollowUp(list, input, id));
    showOwn();
    setIsAdding(false);
    onSay("Follow-up saved.");
  };
  const open = () => {
    setIsAdding(true);
    window.requestAnimationFrame(() => addRef.current?.querySelector<HTMLElement>("input")?.focus());
  };
  const cancel = () => {
    setIsAdding(false);
    window.requestAnimationFrame(() => addRef.current?.querySelector<HTMLElement>("button")?.focus());
  };
  const remove = (item: FollowUp) => {
    update((list) => removeFollowUp(list, item.id));
    onSay(`Removed: ${item.text}`);
  };
  const renderList = (entries: readonly FollowUp[]) => (
    <ul>
      {entries.map((item) => {
        const due = dueState(item, today);
        return (
          <li key={item.id} className="flex items-start gap-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="min-w-0 flex-1"><FollowUpCheck item={item} record={byId.get(item.propertyId ?? "") ?? null} onToggle={onToggle} onOpenProperty={onOpenProperty} /></div>
            {due && !item.isDone && <div className="shrink-0 py-2.5"><DueText due={due} /></div>}
            <button type="button" aria-label={`Remove: ${item.text}`} onClick={() => remove(item)} className="ws-icon-button no-print" style={{ width: 44, height: 44 }}><Icon name="close" size={14} /></button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section aria-labelledby="follow-ups-title" className="mt-4 pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div ref={addRef}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h3 id="follow-ups-title" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{isOnlyMine ? (hasDue ? "Your other follow-ups" : "Your follow-ups") : hasDue ? "Other follow-ups" : "Follow-ups"}</h3>
          {!isAdding && <SecondaryButton size="md" className="no-print" onClick={open} disabled={isFull}>Add a follow-up</SecondaryButton>}
        </div>
        {isAdding && <AddForm records={records} onAdd={add} onCancel={cancel} />}
      </div>
      {later.length > 0 && <div className="mt-3">{renderList(moreLater.shown)}{moreLater.more}</div>}
      {finished.length > 0 && <Disclosure summary={`Finished (${finished.length.toLocaleString("en-US")})`}>{renderList(moreFinished.shown)}{moreFinished.more}</Disclosure>}
      <p className="mt-2" style={{ ...TYPE.caption, color: isKept ? COLORS.inkMuted : COLORS.clay }}>
        {!isKept ? "This browser is blocking storage, so your follow-ups will be gone when you leave." : isFull ? `You can keep up to ${MAX_FOLLOW_UPS.toLocaleString("en-US")}. Remove one to add another.` : scope !== null ? `${WHO_SEES[scope]} No reminder is sent.` : isShared ? "Shared with your team. No reminder is sent." : "Follow-ups are for you only. No reminder is sent."}
      </p>
    </section>
  );
}
