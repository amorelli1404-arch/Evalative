"use client";

/**
 * components/dashboard/removed/RemoveQuestion.tsx
 *
 * Asks before a client, listing or valuation is removed, and says what stays.
 * When this browser has no room to keep a copy, nothing is removed yet: it
 * asks a second time, because then there is no way back.
 */

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import type { Removal } from "../agency/AgencyProvider";
import { Notice } from "../cards";
import { COLORS } from "../theme";
import { NO_ROOM_TEXT, beforeRemoval } from "./removedText";

const BUTTON = "ws-secondary px-4 min-h-[44px] text-[16px]";

interface RemoveQuestionProps {
  /** For "Remove Rivera?" or "Remove the listing for 18 Sample Lane?". */
  subject: string;
  /** Full sentences: what is removed with it, and what stays. */
  goes: string;
  stays: string;
  isSample: boolean;
  /** `isWithoutCopy` is true once the person agreed that it cannot be brought back. */
  onRemove: (isWithoutCopy: boolean) => Removal;
  onCancel: () => void;
}

export default function RemoveQuestion({ subject, goes, stays, isSample, onRemove, onCancel }: RemoveQuestionProps) {
  const textId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const [hasNoRoom, setHasNoRoom] = useState(false);
  // The safe choice, each time it asks.
  useEffect(() => { keepRef.current?.focus(); }, [hasNoRoom]);
  const remove = (event: MouseEvent<HTMLButtonElement>) => {
    // The second half of a double click answered the first question, not this one.
    if (hasNoRoom && event.detail > 1) return;
    if (onRemove(hasNoRoom) === "noRoom") setHasNoRoom(true);
  };
  return (
    <div role="group" aria-label={`Remove ${subject}`} aria-describedby={textId}>
      <Notice
        tone="negative"
        title={`Remove ${subject}?`}
        actions={
          <>
            <button type="button" className={BUTTON} onClick={remove}><span style={{ color: COLORS.clay }}>{hasNoRoom ? "Yes, remove for good" : "Yes, remove"}</span></button>
            <button ref={keepRef} type="button" className={BUTTON} onClick={onCancel}>Keep</button>
          </>
        }
      >
        {hasNoRoom && <p role="alert" className="mb-1" style={{ fontWeight: 600, color: COLORS.ink }}>{NO_ROOM_TEXT}</p>}
        <p id={textId}>{[goes, hasNoRoom ? "" : beforeRemoval(isSample), stays].filter(Boolean).join(" ")}</p>
      </Notice>
    </div>
  );
}
