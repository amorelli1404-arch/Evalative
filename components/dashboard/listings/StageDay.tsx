"use client";

/**
 * components/dashboard/listings/StageDay.tsx
 *
 * Asks for the day something happened to a listing before it is saved. Not
 * knowing the day is an answer too, so that nobody makes one up.
 */

import { useRef, type ReactNode } from "react";
import { SecondaryButton } from "../cards";
import { TextAction } from "../ui";
import { DateField } from "./fields";

interface StageDayProps {
  label: string;
  hint?: string;
  day: string | null;
  onDay: (day: string | null) => void;
  max?: string;
  error?: string;
  saveLabel: string;
  /** Saves with the day, or without one. Returns whether it was saved. */
  onSave: (isKnown: boolean) => boolean;
  onCancel: () => void;
  /** More to fill in: before the day, and after it. */
  before?: ReactNode;
  after?: ReactNode;
}

export default function StageDay({ label, hint, day, onDay, max, error, saveLabel, onSave, onCancel, before, after }: StageDayProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const save = (isKnown: boolean) => {
    if (!onSave(isKnown)) window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  return (
    <div ref={rootRef} className="w-full min-w-0">
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {before}
        <DateField label={label} value={day} onChange={onDay} max={max} error={error} hint={hint} />
        {after}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" onClick={() => save(true)}>{saveLabel}</SecondaryButton>
        <SecondaryButton size="md" onClick={() => save(false)}>I don&apos;t know the day</SecondaryButton>
        <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>
      </div>
    </div>
  );
}
