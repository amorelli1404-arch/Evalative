"use client";

/**
 * components/dashboard/leads/TellMeByEmail.tsx
 *
 * A lead has to be answered within minutes, and the list and the bell only
 * help somebody who has the dashboard open. So whoever gets no email about
 * new leads is offered it here, with one press. It is never switched on for
 * them: email is something each person chooses.
 */

import { useState } from "react";
import { describeRequestError } from "../../../lib/api/client";
import { useNotificationSettings } from "../../../lib/api/hooks";
import { Notice, SecondaryButton } from "../cards";

const NEW_LEAD = "lead_assigned";
const NOBODY_ANSWERED = "lead_unanswered";

export default function TellMeByEmail({ isOwner, onDone }: { isOwner: boolean; onDone: (text: string) => void }) {
  const { settings, change } = useNotificationSettings();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const kinds = isOwner ? [NEW_LEAD, NOBODY_ANSWERED] : [NEW_LEAD];
  const missing = settings?.settings.filter((setting) => kinds.includes(setting.kind) && !setting.email && !setting.push) ?? [];
  if (!settings?.email_available || missing.length === 0) return null;

  const turnOn = async () => {
    setIsBusy(true);
    setProblem(null);
    try {
      // One after another: each answer holds all of the settings.
      for (const { kind } of missing) await change(kind, "email", true);
      onDone("You get an email about new leads. You can change this in Settings.");
    } catch (err) {
      setProblem(`That was not saved. ${describeRequestError(err)}`);
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <Notice
      tone="warning"
      title="You only hear about new leads while the dashboard is open."
      actions={<SecondaryButton size="md" isBusy={isBusy} onClick={() => void turnOn()}>{isBusy ? "Saving…" : "Email me about new leads"}</SecondaryButton>}
    >
      <span className="text-[16px]">{problem ? <span role="alert">{problem}</span> : "The timer runs either way. The email says there is a lead, and never who wrote."}</span>
    </Notice>
  );
}
