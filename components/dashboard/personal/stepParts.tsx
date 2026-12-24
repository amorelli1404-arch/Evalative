"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";

/** What every setup step is given to move on with. */
export interface StepProps {
  onNext: () => void;
  /** Null on the first step. */
  onBack: (() => void) | null;
}

interface StepFormProps extends StepProps {
  children: ReactNode;
  submitLabel?: string;
  skipLabel?: string;
  /** What is wrong with the step as a whole. */
  problem?: string | null;
  /** Saves the step. True when there is nothing left to fix. */
  onSubmit: () => boolean;
  /** Where a saved step leads, when that is not the same as skipping it. */
  onSaved?: () => void;
  /** Puts the cursor in the first field: for a form that opens where the button that opened it was. */
  isFocusedOnOpen?: boolean;
}

/** One step's fields with its Back, Continue and Skip. A refused step puts the focus on the first field to fix. */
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
