"use client";

/**
 * components/dashboard/agencyAssistant/MessageCard.tsx
 *
 * A message to a client, seller or lead: a first version to change, what it
 * rests on, and the agent's approval. Only an approved message can be copied
 * or opened in the agent's own mail program, any change takes the approval
 * back, and nothing is ever sent from here.
 */

import { useState } from "react";
import { MAX_BODY, MAX_SUBJECT, openPlaces, type MessageDraft } from "../../../lib/agencyAssistant/drafts";
import { BASIS_LABELS } from "../../../lib/agencyAssistant/types";
import { REWRITE_STYLES, describeAiRefusal, type RewriteStyle } from "../../../lib/api/assistant";
import { describeRequestError } from "../../../lib/api/client";
import { mailDraft } from "../../../lib/clients";
import { Card, Notice, SecondaryButton } from "../cards";
import { TextField } from "../personal/fields";
import { Area } from "../personal/leads/controls";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import { newDraftKey, useKeptDraft } from "../useKeptDraft";
import { useCopy } from "./useCopy";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

interface MessageCardProps {
  message: MessageDraft;
  isSample: boolean;
  /** Null where no AI is connected. Rejects with what to tell the agent. */
  onRewrite: ((text: string, style: RewriteStyle) => Promise<string>) | null;
  /** Null when there is no client to mark. Returns whether it was kept. */
  onContacted: (() => boolean) | null;
  onOpenRecord: () => void;
  onClose: () => void;
}

const textOf = ({ subject, body }: { subject: string; body: string }): string => `${subject}\n\n${body}`;

export default function MessageCard({ message, isSample, onRewrite, onContacted, onOpenRecord, onClose }: MessageCardProps) {
  const { title, to, basis, blocked } = message;
  const { opened, draft, setDraft, forget } = useKeptDraft(newDraftKey("assistant-message", { clientId: message.ownerId, propertyId: null }), () => ({ subject: message.subject, body: message.body }));
  /** The very words that were approved; other words are not. */
  const [approved, setApproved] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const { said, say, copy } = useCopy();
  const places = openPlaces(textOf(draft));
  const isEmpty = draft.subject.trim() === "" || draft.body.trim() === "";
  const isApproved = approved === textOf(draft);
  const wasApproved = approved !== null && !isApproved;
  const isChanged = textOf(draft) !== textOf(opened);

  const rewrite = async (style: RewriteStyle) => {
    if (onRewrite === null) return;
    const before = draft.body;
    setIsBusy(true);
    say("");
    try {
      const body = (await onRewrite(before, style)).slice(0, MAX_BODY);
      // Whatever was typed meanwhile is newer than what was sent.
      setDraft((now) => (now.body === before ? { ...now, body } : now));
      say("Rewritten. Read it before you approve it.");
    } catch (error) {
      say(describeAiRefusal(error, "rewrite") ?? describeRequestError(error));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card title={title} titleId="assistant-message-title" tag={isSample ? "Sample data" : undefined} description="A first version for you to change. Nothing is sent from here." action={<div className="no-print flex flex-wrap items-center gap-x-4"><TextAction className="min-h-[44px]" onClick={onOpenRecord}>Open the record</TextAction><TextAction className="min-h-[44px]" onClick={onClose}>Close</TextAction></div>}>
      {blocked !== null ? <Notice tone="warning" title="No message was written">{blocked}</Notice> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-4">
            <p className="break-words" style={BODY}>To: {[to.name || "no client chosen", to.email || "no email address on record"].join(", ")}</p>
            <TextField label="Subject" value={draft.subject} onChange={(subject) => setDraft((now) => ({ ...now, subject }))} maxLength={MAX_SUBJECT} />
            <Area label="Message" hint={places.length === 0 ? "Read it through before you approve it." : `Fill in what stands in brackets: ${places.join(", ")}`} value={draft.body} rows={13} maxLength={MAX_BODY} onChange={(body) => setDraft((now) => ({ ...now, body }))} />
            {onRewrite !== null && (
              <div className="flex flex-wrap items-center gap-2">
                {(Object.keys(REWRITE_STYLES) as RewriteStyle[]).map((style) => <SecondaryButton key={style} disabled={isBusy || isEmpty} onClick={() => void rewrite(style)}>{REWRITE_STYLES[style]}</SecondaryButton>)}
                <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>These send the message text to Claude, an AI made by Anthropic.</span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {!isApproved && <PrimaryButton disabled={places.length > 0 || isEmpty || isBusy} onClick={() => { setApproved(textOf(draft)); say("Approved. You can send it yourself now."); }}>Approve this message</PrimaryButton>}
              {isApproved && to.email !== "" && <a href={mailDraft(to.email, draft.subject, draft.body)} className="ws-link inline-flex min-h-[44px] items-center" style={BODY}>Open in your email</a>}
              {isApproved && <SecondaryButton size="md" onClick={() => void copy(draft.body)}>Copy the message</SecondaryButton>}
              {isApproved && onContacted !== null && <SecondaryButton size="md" onClick={() => say(onContacted() ? "Marked as contacted today." : "This browser refused to keep the change, so nothing was saved.")}>I sent it: mark as contacted</SecondaryButton>}
              {isChanged && <TextAction className="min-h-[44px]" onClick={() => { setDraft(opened); forget(); say("The message is as it was at first."); }}>Start again</TextAction>}
            </div>
            <p role="status" style={MUTED}>{wasApproved ? "You changed it since, so approve it again." : said}</p>
          </div>
          <section aria-label="What the message rests on" className="min-w-0">
            <h4 style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>What is on record</h4>
            {basis.length === 0 ? <p className="mt-1" style={MUTED}>Nothing beyond the name and address.</p> : (
              <dl className="mt-2 flex flex-col gap-3">
                {basis.map(({ label, value, basis: kind, source }, index) => (
                  <div key={`${label}-${index}`} className="min-w-0">
                    <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
                    <dd className="break-words" style={BODY}><span className="mr-2">{value}</span>{kind === "estimate" && <DataTag kind="Estimate" />}<span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{kind === "estimate" ? source : `${BASIS_LABELS[kind]}: ${source}`}</span></dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </div>
      )}
    </Card>
  );
}
