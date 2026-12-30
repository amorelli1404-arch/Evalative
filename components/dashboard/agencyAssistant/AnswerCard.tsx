"use client";

/**
 * components/dashboard/agencyAssistant/AnswerCard.tsx
 *
 * One answer: what it says, each record behind it with a button that opens
 * it, what is missing, and how it was worked out. Estimates carry their mark.
 */

import { useState } from "react";
import { BASIS_LABELS, BASIS_MEANING, sourcesOf, type Answer, type AnswerItem, type AnswerTarget, type Basis, type Fact, type MessageAbout, type ReminderStart } from "../../../lib/agencyAssistant/types";
import { answerText } from "../../../lib/agencyAssistant/drafts";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { Area } from "../personal/leads/controls";
import type { TabKey } from "../PremiumDashboard";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { Disclosure, INPUT_STYLE, TextAction, useShowMore } from "../ui";
import { newDraftKey, useKeptDraft } from "../useKeptDraft";
import { useCopy } from "./useCopy";
import type { Reminders } from "./useAssistant";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const SMALL = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const MAX_TEXT = 20_000;

const OPENS: Record<AnswerTarget["kind"], string> = { listing: "Open the listing", client: "Open the client", market: "Open the market records", competitors: "Compare offices", valuation: "Open the valuation", newValuation: "Start a valuation", lead: "Open the lead", view: "Open the page" };
const PAGES: Partial<Record<TabKey, string>> = { opportunities: "Open Opportunities", valuations: "Open Valuations", listings: "Open Listings", presentation: "Open Presentations", profit: "Open Agent profit", market_records: "Open Market" };
const openText = (target: AnswerTarget): string => (target.kind === "view" ? PAGES[target.view] : undefined) ?? OPENS[target.kind];
const WRITES: Record<MessageAbout["kind"], string> = { seller: "Write a seller update", client: "Write a message", lead: "Write a reply" };

function FactLine({ label, value, basis, source }: Fact) {
  return (
    <div className="min-w-0">
      <dt style={SMALL}>{label}</dt>
      <dd className="mt-0.5 break-words" style={BODY}>
        <span className="mr-2 whitespace-pre-line tabular-nums">{value}</span>
        {basis === "estimate" && <DataTag kind="Estimate" />}
        <span className="block break-words" style={SMALL}>{basis === "estimate" ? source : `${BASIS_LABELS[basis]}: ${source}`}</span>
      </dd>
    </div>
  );
}

/** Asks for the day first. The task is made when it is saved, never before. */
function Reminder({ start, about, reminders }: { start: ReminderStart; about: string; reminders: Reminders }) {
  const [dueOn, setDueOn] = useState<string | null>(null);
  const due = reminders.dueOf(start);
  if (due !== undefined) return <p role="status" className="inline-flex min-h-[44px] items-center" style={MUTED}>In your tasks{due === null ? "" : ` for ${dayText(due)}`}</p>;
  if (dueOn === null) return <TextAction className="min-h-[44px]" onClick={() => setDueOn(start.dueOn)}>Set a reminder<span className="sr-only">: {about}</span></TextAction>;
  return (
    <form className="flex flex-wrap items-center gap-3" aria-label={`Reminder: ${start.text}`} onSubmit={(event) => { event.preventDefault(); if (dueOn !== "") reminders.add({ ...start, dueOn }); setDueOn(null); }}>
      <label className="flex items-center gap-2" style={MUTED}>Remind me on
        <input type="date" required value={dueOn} onChange={(event) => setDueOn(event.target.value)} className="ws-input h-11 border px-3" style={{ ...INPUT_STYLE, ...TYPE.body, colorScheme: "dark" }} />
      </label>
      <SecondaryButton size="md" type="submit">Add to tasks</SecondaryButton>
      <TextAction className="min-h-[44px]" onClick={() => setDueOn(null)}>Cancel</TextAction>
    </form>
  );
}

interface AnswerCardProps {
  answer: Answer;
  isSample: boolean;
  reminders: Reminders;
  onOpen: (target: AnswerTarget) => void;
  onWrite: (about: MessageAbout) => void;
}

function Item({ item, reminders, onOpen, onWrite }: { item: AnswerItem } & Omit<AnswerCardProps, "answer" | "isSample">) {
  const { title, detail, facts, missing, target, reminder, message } = item;
  const about = <span className="sr-only">: {title}</span>;
  return (
    <li className="py-4 last:pb-0" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <h4 className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</h4>
      {detail !== "" && <p className="break-words" style={MUTED}>{detail}</p>}
      {facts.length > 0 && <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">{facts.map((fact, index) => <FactLine key={`${fact.label}-${index}`} {...fact} />)}</dl>}
      {missing.length > 0 && <p className="mt-3 break-words" style={{ ...TYPE.body, color: COLORS.ochre }}>Missing: {missing.join("; ")}</p>}
      {(target !== null || reminder !== undefined || message !== undefined) && (
        <div className="no-print mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {target !== null && <SecondaryButton size="md" onClick={() => onOpen(target)}>{openText(target)}{about}</SecondaryButton>}
          {message !== undefined && <SecondaryButton size="md" onClick={() => onWrite(message)}>{WRITES[message.kind]}{about}</SecondaryButton>}
          {reminder !== undefined && <Reminder start={reminder} about={title} reminders={reminders} />}
        </div>
      )}
    </li>
  );
}

/** The answer as text, for the agent to change and use. It stays inside the agency until they take it somewhere. */
function AsText({ answer, onClose }: { answer: Answer; onClose: () => void }) {
  const { opened, draft, setDraft, forget } = useKeptDraft(newDraftKey(`assistant-${answer.topic}`, { clientId: null, propertyId: `${answer.title} ${answer.asOf}` }), () => answerText(answer).slice(0, MAX_TEXT));
  const { said, copy, say } = useCopy();
  return (
    <div className="mt-4 flex flex-col gap-3">
      <Area label={answer.title} hint="Change it as you like. It is for you and your agency, and can hold private notes." value={draft} rows={18} maxLength={MAX_TEXT} onChange={setDraft} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" onClick={() => void copy(draft)}>Copy the text</SecondaryButton>
        {draft !== opened && <TextAction className="min-h-[44px]" onClick={() => { setDraft(opened); forget(); say("The text is as it was at first."); }}>Start again</TextAction>}
        <TextAction className="min-h-[44px]" onClick={onClose}>Close the text</TextAction>
        <span role="status" style={MUTED}>{said}</span>
      </div>
    </div>
  );
}

const Lines = ({ lines }: { lines: readonly string[] }) => <ul className="flex list-disc flex-col gap-1 pl-5">{lines.map((line) => <li key={line} className="break-words">{line}</li>)}</ul>;

export default function AnswerCard({ answer, isSample, reminders, onOpen, onWrite }: AnswerCardProps) {
  const { title, summary, asOf, items, missing, notes } = answer;
  const [isText, setIsText] = useState(false);
  const { shown, more } = useShowMore(items);
  const sources = sourcesOf(answer);
  const kinds = (Object.keys(BASIS_LABELS) as Basis[]).filter((kind) => items.some(({ facts }) => facts.some(({ basis }) => basis === kind)));
  return (
    <Card title={title} titleId="assistant-answer-title" tag={isSample ? "Sample data" : undefined} description={`As of ${dayText(asOf)}, from the records you can see.`} action={isText ? undefined : <div className="no-print"><SecondaryButton size="md" onClick={() => setIsText(true)}>Edit as text</SecondaryButton></div>}>
      <p className="max-w-3xl break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{summary}</p>
      {missing.length > 0 && <div className="mt-3" style={{ ...TYPE.body, color: COLORS.ochre }}><p>Missing</p><Lines lines={missing} /></div>}
      {isText && <AsText answer={answer} onClose={() => setIsText(false)} />}
      {!isText && items.length > 0 && <ul className="mt-5">{shown.map((item) => <Item key={item.id} item={item} reminders={reminders} onOpen={onOpen} onWrite={onWrite} />)}</ul>}
      {!isText && more}
      {!reminders.isKept && <p role="alert" className="mt-3" style={{ ...TYPE.body, color: COLORS.clay }}>This browser refused to keep the reminder. Its storage may be full or blocked.</p>}
      <div className="mt-3">
        <Disclosure summary="How this was worked out">
          <div className="flex flex-col gap-3">
            {notes.length > 0 && <Lines lines={notes} />}
            {kinds.length > 0 && <Lines lines={kinds.map((kind) => `${BASIS_LABELS[kind]}: ${BASIS_MEANING[kind]}`)} />}
            {sources.length > 0 && <p className="break-words">Sources: {sources.join("; ")}</p>}
          </div>
        </Disclosure>
      </div>
    </Card>
  );
}
