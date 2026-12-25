"use client";

/**
 * components/dashboard/home/FollowUps.tsx
 *
 * The user's own reminders, each with an optional due date and property.
 * Kept in this browser; nothing is sent, and the screen says so. With none
 * yet, one line and a button that opens the form.
 */

import { useState, type FormEvent } from "react";
import { MAX_FOLLOW_UPS, MAX_FOLLOW_UP_LENGTH, addFollowUp, dueState, localDay, removeFollowUp, sortFollowUps, toggleFollowUp, type DueState } from "../../../lib/followUps";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";
import { Icon } from "../workspace/icons";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useFollowUps } from "./useFollowUps";

const DUE_COLOR: Record<DueState["tone"], string> = { overdue: COLORS.clay, today: COLORS.ochre, later: COLORS.inkMuted };
const FIELD = { ...INPUT_STYLE, ...TYPE.body };
const FIELD_CLASS = "ws-input h-11 px-3 border";

export default function FollowUps({ onOpenProperty }: { onOpenProperty: (id: string) => void }) {
  const { records } = useWorkspace();
  const { items, update, isKept } = useFollowUps();
  const [text, setText] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const today = localDay(new Date());
  const isFull = items.length >= MAX_FOLLOW_UPS;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() === "" || isFull) return;
    const id = `follow-${Date.now().toString(36)}`;
    update((list) => addFollowUp(list, { text, dueOn: dueOn || null, propertyId: propertyId || null }, id));
    setText("");
    setDueOn("");
  };

  if (items.length === 0 && !isOpen && isKept) {
    return (
      <Card titleId="follow-ups-title" title="What you said you would do" action={<SecondaryButton size="md" className="no-print" onClick={() => setIsOpen(true)}>Add<span className="sr-only"> a follow-up</span></SecondaryButton>}>
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing yet. Calls to make and quotes to chase are kept in this browser. No reminder is sent.</p>
      </Card>
    );
  }

  return (
    <Card titleId="follow-ups-title" title="What you said you would do">
      <form onSubmit={submit} className="no-print flex flex-wrap items-center gap-2 mb-3">
        <input aria-label="Follow-up" autoFocus={isOpen} placeholder="Call the lender, chase a quote…" value={text} maxLength={MAX_FOLLOW_UP_LENGTH} onChange={(event) => setText(event.target.value)} className={`${FIELD_CLASS} flex-1 min-w-[200px]`} style={FIELD} />
        <input type="date" aria-label="Due date (optional)" value={dueOn} onChange={(event) => setDueOn(event.target.value)} className={FIELD_CLASS} style={{ ...FIELD, colorScheme: "dark" }} />
        {records.length > 0 && (
          <select aria-label="Property (optional)" value={propertyId} onChange={(event) => setPropertyId(event.target.value)} className={`${FIELD_CLASS} max-w-[200px]`} style={FIELD}>
            <option value="">No property</option>
            {records.map((record) => <option key={record.id} value={record.id}>{record.title}</option>)}
          </select>
        )}
        <SecondaryButton type="submit" size="md" disabled={text.trim() === "" || isFull}>Add</SecondaryButton>
      </form>
      <ul>
        {sortFollowUps(items).map((item) => {
          const due = dueState(item, today);
          const record = records.find((entry) => entry.id === item.propertyId);
          return (
            <li key={item.id} className="flex items-start gap-3 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <input id={item.id} type="checkbox" checked={item.isDone} onChange={() => update((list) => toggleFollowUp(list, item.id))} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
              <span className="flex-1 min-w-0">
                <label htmlFor={item.id} className="block break-words" style={{ ...TYPE.body, color: item.isDone ? COLORS.inkFaint : COLORS.ink, textDecoration: item.isDone ? "line-through" : undefined }}>{item.text}</label>
                {record && <button type="button" onClick={() => onOpenProperty(record.id)} className="ws-link text-left" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.title}</button>}
              </span>
              {due && <span className="shrink-0 mt-0.5" style={{ ...TYPE.body, color: DUE_COLOR[due.tone] }}>{due.label}</span>}
              <button type="button" aria-label={`Remove: ${item.text}`} onClick={() => update((list) => removeFollowUp(list, item.id))} className="ws-icon-button -my-1.5"><Icon name="close" size={13} /></button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2" style={{ ...TYPE.body, color: isKept ? COLORS.inkMuted : COLORS.clay }}>
        {!isKept ? "This browser is blocking storage, so these will be gone when you leave." : isFull ? `You can keep up to ${MAX_FOLLOW_UPS}. Remove one to add another.` : "Kept in this browser. No reminder is sent."}
      </p>
    </Card>
  );
}
