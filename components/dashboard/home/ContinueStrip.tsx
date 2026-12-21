"use client";

/**
 * components/dashboard/home/ContinueStrip.tsx
 *
 * The way back to the home and view the user left last, with a few others.
 * It only offers: nothing opens until it is chosen. Takes no space while
 * there is nothing to go back to.
 */

import { useEffect, useRef, useState } from "react";
import { resolveRecent, type ResolvedVisit } from "../../../lib/recentActivity";
import { viewOf } from "../../../lib/workspaceNav";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useRecentActivity } from "../workspace/useRecentActivity";
import { useWorkspace } from "../workspace/WorkspaceProvider";

const OTHERS_SHOWN = 3;
const CLEARED = "Recent properties cleared.";
const NOT_CLEARED = "This browser did not let the list be cleared.";

export default function ContinueStrip({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { records, isLoading, openRecord } = useWorkspace();
  const { recent, clear } = useRecentActivity();
  const [status, setStatus] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [latest, ...others] = isLoading ? [] : resolveRecent(recent, records);

  // The Clear button goes with the list, so focus moves to what happened.
  useEffect(() => {
    if (status !== "") statusRef.current?.focus();
  }, [status]);

  if (!latest && status === "") return null;

  const resume = ({ visit, record }: ResolvedVisit) => {
    if (!record.isActive) openRecord(record.id);
    onNavigate(visit.view);
  };

  return (
    <div className="no-print">
      {latest && (
        <nav aria-label="Continue where you stopped" className="flex flex-wrap items-baseline gap-x-5 gap-y-3 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}`, borderBottom: `1px solid ${COLORS.hairline}` }}>
          <button type="button" onClick={() => resume(latest)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 550, color: COLORS.ink }}>
            Continue with {latest.record.title}: {viewOf(latest.visit.view)?.label}
          </button>
          {others.length > 0 && (
            <ul aria-label="Other recent properties" className="flex flex-wrap items-baseline gap-x-5 gap-y-3">
              {others.slice(0, OTHERS_SHOWN).map((entry) => (
                <li key={entry.record.id} className="min-w-0">
                  <button type="button" onClick={() => resume(entry)} className="ws-link text-left" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                    {entry.record.title}: {viewOf(entry.visit.view)?.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <span className="lg:ml-auto flex flex-wrap items-baseline gap-x-4 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <span>Kept in this browser. Properties, scenarios and reports are not affected.</span>
            <TextAction onClick={() => setStatus(clear() ? CLEARED : NOT_CLEARED)}>Clear<span className="sr-only"> recent properties</span></TextAction>
          </span>
        </nav>
      )}
      <p ref={statusRef} role="status" tabIndex={-1} className={status === "" ? "sr-only" : "mt-2"} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{status}</p>
    </div>
  );
}
