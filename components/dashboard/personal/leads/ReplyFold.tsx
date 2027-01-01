"use client";

/**
 * components/dashboard/personal/leads/ReplyFold.tsx
 *
 * The one email a person gets right after writing. Nothing goes out until an
 * owner has read the text and approved it, and changed text is approved again.
 */

import { useRef, useState } from "react";
import { updateLeadSettings, type LeadSettings } from "../../../../lib/api/leads";
import { formatMoment } from "../../../../lib/sourceMeta";
import { Notice, SecondaryButton } from "../../cards";
import Fold from "../../Fold";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import { TextField } from "../fields";
import { Area, BODY, LABEL, Problem } from "./controls";
import { PROMISE_WARNING, filledIn, hasPromise, unknownPlaceholders } from "./leadSettingsText";
import { useLeadAction } from "./useLeadAction";

const MAX_SUBJECT_LENGTH = 150;
const MAX_BODY_LENGTH = 2000;
const OWN_TEXT_WAITS = "Until Evalative has approved your agency, our standard text is sent instead of yours.";
const NOT_FILLED_IN = "Only {agency} and {agent} are filled in.";

interface ReplyFoldProps {
  settings: LeadSettings;
  agencyName: string;
  onStatus: (text: string | null) => void;
}

function stateOf({ reply_approved_at: approvedAt, email_available: canSend }: LeadSettings): string {
  if (!canSend) return "Cannot be sent yet";
  const day = formatMoment(approvedAt);
  return day === null ? "Off until you approve the text" : `On since ${day}`;
}

function errorsIn(subject: string, body: string): { subject?: string; body?: string } {
  const problemOf = (text: string, name: string): string | undefined => {
    if (text.trim() === "") return `Enter the ${name}.`;
    const [unknown] = unknownPlaceholders(text);
    return unknown === undefined ? undefined : `${NOT_FILLED_IN} Take out ${unknown}.`;
  };
  return { subject: problemOf(subject, "subject"), body: problemOf(body, "text") };
}

/** The email as the person would read it, with a name from the team. */
function Preview({ subject, body, agencyName, agentName }: { subject: string; body: string; agencyName: string; agentName: string }) {
  return (
    <div role="group" aria-label="Preview of the reply" className="flex flex-col gap-1.5">
      <p style={LABEL}>Preview</p>
      <div className="px-3 py-3 break-words" style={{ backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
        <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{filledIn(subject, agencyName, agentName)}</p>
        <p className="mt-2" style={{ ...BODY, whiteSpace: "pre-wrap" }}>{filledIn(body, agencyName, agentName)}</p>
      </div>
    </div>
  );
}

export default function ReplyFold({ settings, agencyName, onStatus }: ReplyFoldProps) {
  const { act, isBusy, problem } = useLeadAction();
  const [subject, setSubject] = useState(settings.reply_subject);
  const [body, setBody] = useState(settings.reply_body);
  const [hasTried, setHasTried] = useState(false);
  const outcome = useRef<HTMLParagraphElement>(null);
  const errors = errorsIn(subject, body);
  const isChanged = subject !== settings.reply_subject || body !== settings.reply_body;
  const isOn = settings.reply_approved_at !== null;
  const agentName = settings.members.find((member) => member.takes_leads && member.name !== null)?.name ?? "our team";

  const save = async (isApproved: boolean) => {
    setHasTried(true);
    if (errors.subject || errors.body) return;
    const change = { reply_subject: subject.trim(), reply_body: body.trim(), approve_reply: isApproved };
    if (!(await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, change)))) return;
    setSubject(change.reply_subject);
    setBody(change.reply_body);
    onStatus(isApproved ? "Automatic reply approved." : "Automatic reply saved. It is off until you approve it.");
    // The pressed button is gone, so the keyboard goes to what came of it.
    window.requestAnimationFrame(() => outcome.current?.focus());
  };

  const switchOff = async () => {
    if (!(await act((getToken, agencyId) => updateLeadSettings(getToken, agencyId, { approve_reply: false })))) return;
    onStatus("Automatic reply is off.");
    window.requestAnimationFrame(() => outcome.current?.focus());
  };

  return (
    <Fold headingLevel={3} title="Automatic reply" detail={stateOf(settings)}>
      {!settings.email_available && <Notice tone="warning" title="The automatic reply cannot be sent yet.">Evalative cannot send email at the moment. You can write and approve the text now.</Notice>}
      <p style={BODY}>One email to each new person who leaves an email address, right after they write. It does not count as an answer.</p>
      {/* Not a form: Enter in the subject must not approve an email to strangers. */}
      <div role="group" aria-label="Text of the automatic reply" className="flex flex-col gap-5">
        <TextField label="Subject" value={subject} onChange={setSubject} maxLength={MAX_SUBJECT_LENGTH} error={hasTried ? errors.subject : undefined} isErrorAlert />
        <Area label="Text" hint="{agency} becomes your agency's name, and {agent} the name of whoever has the lead. When the owners have it, it says “our team”." error={hasTried ? errors.body : undefined} value={body} rows={7} maxLength={MAX_BODY_LENGTH} onChange={setBody} />
        {hasPromise(`${subject}\n${body}`) && <Notice tone="warning" role="status" title={PROMISE_WARNING} />}
        {settings.own_reply_waits && <p style={BODY}>{OWN_TEXT_WAITS}</p>}
        <Preview subject={subject} body={body} agencyName={agencyName} agentName={agentName} />
        <Problem>{problem}</Problem>
        {(isChanged || !isOn) && (
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton isBusy={isBusy} onClick={() => void save(true)}>{isBusy ? "Saving…" : "Approve and switch on"}</PrimaryButton>
            {isChanged && <SecondaryButton size="md" isBusy={isBusy} onClick={() => void save(false)}>Save without approving</SecondaryButton>}
          </div>
        )}
        {isOn && !isChanged && <div><SecondaryButton size="md" isBusy={isBusy} onClick={() => void switchOff()}>Switch off the reply</SecondaryButton></div>}
        <p ref={outcome} tabIndex={-1} className="outline-none" style={BODY}>
          {isOn ? "This reply is approved and on." : "Nothing is sent until you approve the text."}
        </p>
      </div>
    </Fold>
  );
}
