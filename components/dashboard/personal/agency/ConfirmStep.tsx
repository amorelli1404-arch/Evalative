"use client";

/**
 * components/dashboard/personal/agency/ConfirmStep.tsx
 *
 * A step that cannot be taken back: the first press asks, the second does it.
 * The keyboard moves to the safe choice with the question, which is read out
 * with it, and back to the first button when nothing was done.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";

interface ConfirmStepProps {
  /** The button that asks. */
  trigger: (ask: () => void) => ReactNode;
  question: string;
  children: ReactNode;
  /** Something to choose before it is done. */
  field?: ReactNode;
  confirm: string;
  cancel: string;
  isBusy?: boolean;
  onConfirm: () => void;
}

export default function ConfirmStep({ trigger, question, children, field, confirm, cancel, isBusy = false, onConfirm }: ConfirmStepProps) {
  const [isAsking, setIsAsking] = useState(false);
  const wasAsking = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (isAsking) container.current?.querySelector<HTMLButtonElement>("[data-safe] button")?.focus();
    else if (wasAsking.current) container.current?.querySelector("button")?.focus();
    wasAsking.current = isAsking;
  }, [isAsking]);
  if (!isAsking) return <div ref={container}>{trigger(() => setIsAsking(true))}</div>;
  return (
    <div ref={container} role="group" aria-labelledby={`${id}-question`} aria-describedby={`${id}-text`} className="basis-full flex flex-col gap-3">
      <p id={`${id}-question`} style={{ ...TYPE.body, fontWeight: 550, color: COLORS.ink }}>{question}</p>
      <p id={`${id}-text`} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</p>
      {field}
      <div className="flex flex-wrap items-center gap-3">
        <SecondaryButton size="md" isBusy={isBusy} onClick={onConfirm}>{confirm}</SecondaryButton>
        <span data-safe=""><SecondaryButton size="md" onClick={() => setIsAsking(false)}>{cancel}</SecondaryButton></span>
      </div>
    </div>
  );
}
