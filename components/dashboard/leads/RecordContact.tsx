"use client";

/**
 * components/dashboard/leads/RecordContact.tsx
 *
 * Records that somebody really got in touch. The first one answers the lead
 * and stops its timer, so how it was made is never filled in for the agent.
 */

import { useEffect, useId, useRef, useState } from "react";
import { CONTACT_KINDS, type ContactKind, type Lead } from "../../../lib/api/leads";
import { CONTACT_LABELS, isUnanswered } from "../../../lib/leads";
import KeptWhere from "../agency/KeptWhere";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton } from "../ui";
import type { RunLeadChange } from "./useLeadDesk";

const MAX_NOTE_LENGTH = 1000;
const OPTIONS = CONTACT_KINDS.map((key) => ({ key, label: CONTACT_LABELS[key].choice }));
const EACH_FOR_TEAM = "Add each call, email or meeting, so your team knows where things stand.";
const EACH_APART = "Add each call, email or meeting, so whoever looks after this client knows where things stand.";
/** No choice is made yet: none of the tabs is this one. */
const NOT_CHOSEN = "" as ContactKind;

interface RecordContactProps {
  lead: Lead;
  run: RunLeadChange;
  /** Opened from the button of a row: the choice is where the reader wants to be. */
  isFocusedOnOpen: boolean;
  onDone: (text: string) => void;
}

export default function RecordContact({ lead, run, isFocusedOnOpen, onDone }: RecordContactProps) {
  const isFirst = isUnanswered(lead);
  const [kind, setKind] = useState<ContactKind>(NOT_CHOSEN);
  const [note, setNote] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const noteId = useId();
  useEffect(() => {
    if (!isFocusedOnOpen) return;
    formRef.current?.scrollIntoView({ block: "center" });
    formRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [isFocusedOnOpen]);

  const save = async () => {
    if (kind === NOT_CHOSEN) return setProblem("Choose how you got in touch.");
    setProblem(null);
    setIsBusy(true);
    const wrong = await run((leads) => leads.contact(lead.id, kind, note.trim()));
    setIsBusy(false);
    if (wrong !== null) return setProblem(wrong);
    setKind(NOT_CHOSEN);
    setNote("");
    return onDone(isFirst ? `The first contact with ${lead.name} is recorded. This lead is answered.` : "The contact is recorded.");
  };

  return (
    <form ref={formRef} noValidate onSubmit={(event) => { event.preventDefault(); if (!isBusy) void save(); }} className="flex flex-col gap-4">
      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        {isFirst ? "Record it once you have called, emailed or met this person yourself. That stops the timer. The automatic reply does not count." : <KeptWhere shared={EACH_FOR_TEAM} apart={() => EACH_APART} here={EACH_FOR_TEAM} />}
      </p>
      <SlidingTabs label="How you got in touch" options={OPTIONS} active={kind} onChange={(next) => { setKind(next); setProblem(null); }} className="max-w-md" />
      <div>
        <label htmlFor={noteId} className="mb-1.5 block" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>Note (optional)</label>
        <textarea id={noteId} value={note} rows={2} maxLength={MAX_NOTE_LENGTH} onChange={(event) => setNote(event.target.value)} aria-describedby={`${noteId}-hint`} className="ws-input w-full border px-3 py-2" style={{ ...INPUT_STYLE, ...TYPE.body }} />
        <p id={`${noteId}-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Only your agency sees it.</p>
      </div>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div><PrimaryButton type="submit" isBusy={isBusy}>{isFirst ? "Record first contact" : "Record contact"}</PrimaryButton></div>
    </form>
  );
}
