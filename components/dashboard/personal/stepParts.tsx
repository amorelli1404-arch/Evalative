"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";

/** What a form is given to move on with. */
export interface StepProps {
  onNext: () => void;
  /** Null where there is nothing to go back to. */
  onBack: (() => void) | null;
}

interface StepFormProps extends StepProps {
  children: ReactNode;
  submitLabel?: string;
  skipLabel?: string;
  /** What is wrong with the form as a whole. */
  problem?: string | null;
  /** Saves the form. True when there is nothing left to fix. */
  onSubmit: () => boolean;
  /** Where a saved form leads, when that is not the same as leaving it. */
  onSaved?: () => void;
  /** Puts the cursor in the first field: for a form that opens where the button that opened it was. */
  isFocusedOnOpen?: boolean;
}

/** A form's fields with its save button and the ways out of it. A refused form puts the focus on the first field to fix. */
export function StepForm({ children, submitLabel = "Save and continue", skipLabel = "Skip this step", problem, onSubmit, onNext, onBack, onSaved = onNext, isFocusedOnOpen = false }: StepFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (isFocusedOnOpen) formRef.current?.querySelector<HTMLElement>("input")?.focus();
  }, [isFocusedOnOpen]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (onSubmit()) onSaved();
    else window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-6">
      {children}
      {problem && <p role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <PrimaryButton type="submit">{submitLabel}</PrimaryButton>
        {onBack && <SecondaryButton size="md" onClick={onBack}>Back</SecondaryButton>}
        <TextAction onClick={onNext}>{skipLabel}</TextAction>
      </div>
    </form>
  );
}

export const FIX_FIELDS = "Some fields need another look before this can be saved.";
