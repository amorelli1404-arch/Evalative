"use client";

/**
 * components/dashboard/personal/leads/KeyFold.tsx
 *
 * The key with which another system hands leads over. The service keeps no
 * copy of it, so it is on screen once, right after it is made.
 */

import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "../../../../lib/api/config";
import { createLeadKey, deleteLeadKey, type LeadSettings } from "../../../../lib/api/leads";
import { formatMoment } from "../../../../lib/sourceMeta";
import { Notice, SecondaryButton } from "../../cards";
import Fold from "../../Fold";
import { TextAction } from "../../ui";
import ConfirmStep from "../agency/ConfirmStep";
import { BODY, CopyText, Problem } from "./controls";
import { curlExample } from "./leadSettingsText";
import { useLeadAction } from "./useLeadAction";

export default function KeyFold({ settings, onStatus }: { settings: LeadSettings; onStatus: (text: string | null) => void }) {
  const { act, isBusy, problem } = useLeadAction();
  const [newKey, setNewKey] = useState<string | null>(null);
  /** Counts the changes made here. After each the pressed button is gone, so the keyboard goes to the outcome. */
  const [changes, setChanges] = useState(0);
  const outcome = useRef<HTMLDivElement>(null);
  useEffect(() => { if (changes > 0) outcome.current?.focus(); }, [changes]);
  const { api_key_hint: hint, api_key_made_at: madeAt } = settings;

  const make = async () => {
    let made: string | null = null;
    const isMade = await act(async (getToken, agencyId) => {
      const answer = await createLeadKey(getToken, agencyId);
      made = answer.api_key;
      return answer.settings;
    });
    if (!isMade) return;
    setNewKey(made);
    setChanges((count) => count + 1);
    onStatus("New key made. Copy it now.");
  };
  const remove = async () => {
    if (!(await act(deleteLeadKey))) return;
    setNewKey(null);
    setChanges((count) => count + 1);
    onStatus("Key deleted.");
  };

  const made = formatMoment(madeAt);
  return (
    <Fold headingLevel={3} title="Connect another system" detail={hint === null ? "No key yet" : `Key ending in ${hint}`}>
      <p style={BODY}>A key lets another website or system send its leads here. Whoever has it can send leads in your agency&apos;s name, so never put it in a web page.</p>
      <div ref={outcome} tabIndex={-1} className="flex flex-col gap-4 outline-none">
        {newKey !== null && (
          <Notice tone="warning" title="Copy this key now. It cannot be shown again.">
            <div className="mt-3"><CopyText label="Your new key" text={newKey} /></div>
          </Notice>
        )}
        <p style={BODY}>{hint === null ? "There is no key, so no other system can send leads." : `The key in use ends in ${hint}${made === null ? "" : `, made ${made}`}.`}</p>
      </div>
      {hint === null ? (
        <div><SecondaryButton size="md" isBusy={isBusy} onClick={() => void make()}>{isBusy ? "Making…" : "Make a key"}</SecondaryButton></div>
      ) : (
        // Fresh after each change, so no answered question stays open.
        <div key={changes} className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <ConfirmStep trigger={(ask) => <SecondaryButton size="md" onClick={ask}>Replace the key</SecondaryButton>} question="Replace the key?" confirm="Replace the key" cancel="Cancel" isBusy={isBusy} onConfirm={() => void make()}>
            The key you use now stops working right away. Leads arrive again once the other system has the new one.
          </ConfirmStep>
          <ConfirmStep trigger={(ask) => <TextAction onClick={ask} className="min-h-[44px]">Delete the key</TextAction>} question="Delete the key?" confirm="Delete the key" cancel="Cancel" isBusy={isBusy} onConfirm={() => void remove()}>
            Systems that use it can no longer send leads. The website form keeps working.
          </ConfirmStep>
        </div>
      )}
      <Problem>{problem}</Problem>
      {API_BASE_URL && <CopyText label="Example for whoever connects it" text={curlExample(API_BASE_URL)} />}
      <p style={BODY}>A name and an email or phone number are needed. A phone number goes in &quot;phone&quot;, a home&apos;s address in &quot;property_address&quot;.</p>
    </Fold>
  );
}
