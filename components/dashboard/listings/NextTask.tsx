"use client";

/**
 * components/dashboard/listings/NextTask.tsx
 *
 * What the agent does next for a listing and when it is due. Finishing it
 * clears it; a new one is entered with the listing's details.
 */

import { useRef, useState } from "react";
import { dueState } from "../../../lib/followUps";
import type { Listing } from "../../../lib/listings";
import { SecondaryButton } from "../cards";
import DueText from "../clients/DueText";
import { COLORS, TYPE } from "../theme";
import type { PatchListing } from "./useListingDesk";

interface NextTaskProps {
  listing: Listing;
  today: string;
  onPatch: PatchListing;
  onEdit: () => void;
}

export default function NextTask({ listing, today, onPatch, onEdit }: NextTaskProps) {
  const { nextTask, nextTaskOn } = listing;
  const [problem, setProblem] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const due = dueState({ dueOn: nextTaskOn, isDone: false }, today);

  const finish = () => {
    const wrong = onPatch(() => ({ nextTask: "", nextTaskOn: null }), `Done: ${nextTask}`);
    setProblem(wrong);
    // The button that was pressed changes into the one that sets the next task.
    if (wrong === null) window.requestAnimationFrame(() => rootRef.current?.querySelector("button")?.focus());
  };

  return (
    <div ref={rootRef} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3" style={{ border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <div className="min-w-0">
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Next task</p>
        <p className="mt-0.5 break-words" style={{ ...TYPE.body, fontWeight: nextTask === "" ? 400 : 600, color: nextTask === "" ? COLORS.inkMuted : COLORS.ink }}>{nextTask === "" ? "None set" : nextTask}</p>
        {due && <DueText due={due} />}
        {problem && <p role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
      </div>
      <div className="no-print">
        {nextTask === ""
          ? <SecondaryButton size="md" onClick={onEdit}>Set the next task</SecondaryButton>
          : <SecondaryButton size="md" onClick={finish}>Mark as done</SecondaryButton>}
      </div>
    </div>
  );
}
