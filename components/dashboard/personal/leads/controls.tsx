"use client";

/**
 * components/dashboard/personal/leads/controls.tsx
 *
 * What the parts of the lead settings are built from: a choice of one, a box
 * to tick, a longer text, something to copy, and a save button with its outcome.
 */

import { useId, useState } from "react";
import { SecondaryButton } from "../../cards";
import { COLORS, FONT_FAMILY, TYPE } from "../../theme";
import { INPUT_STYLE, PrimaryButton } from "../../ui";
import type { Choice } from "./leadSettingsText";

export const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
export const LABEL = { ...TYPE.caption, fontWeight: 500, color: COLORS.ink } as const;

export function Problem({ children }: { children: string | null }) {
  return children === null ? null : <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{children}</p>;
}

interface ChoicesProps<T extends string> {
  legend: string;
  choices: readonly Choice<T>[];
  value: T;
  onChoose: (value: T) => void;
}

/** Saved as soon as one is chosen. */
export function Choices<T extends string>({ legend, choices, value, onChoose }: ChoicesProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5" style={LABEL}>{legend}</legend>
      <div className="flex flex-col gap-1">
        {choices.map((choice) => (
          <label key={choice.value} className="flex min-h-[44px] cursor-pointer items-start gap-3 py-2">
            <input type="radio" name={name} checked={choice.value === value} onChange={() => onChoose(choice.value)} aria-describedby={`${name}-${choice.value}`} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
            <span className="min-w-0">
              <span className="block" style={{ ...TYPE.body, color: COLORS.ink }}>{choice.label}</span>
              <span id={`${name}-${choice.value}`} className="block" style={BODY}>{choice.detail}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Tick({ label, about, isOn, onChange }: { label: string; /** Whose it is, for screen readers. */ about?: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-3" style={{ ...TYPE.body, color: COLORS.ink }}>
      <input type="checkbox" checked={isOn} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
      <span>{label}{about && <span className="sr-only">: {about}</span>}</span>
    </label>
  );
}

interface AreaProps {
  label: string;
  hint: string;
  error?: string;
  value: string;
  rows: number;
  maxLength: number;
  onChange: (value: string) => void;
}

export function Area({ label, hint, error, value, rows, maxLength, onChange }: AreaProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5" style={LABEL}>{label}</label>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        onChange={(event) => onChange(event.target.value)}
        className="ws-input block w-full px-3 py-2 border resize-y"
        style={{ ...INPUT_STYLE, ...TYPE.body, borderColor: error ? COLORS.clay : INPUT_STYLE.borderColor }}
      />
      <p id={`${id}-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{hint}</p>
      {error && <p id={`${id}-error`} role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{error}</p>}
    </div>
  );
}

/** Text to take elsewhere. It can be selected by hand where the browser blocks copying. */
export function CopyText({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [outcome, setOutcome] = useState<"" | "Copied." | "Copying was blocked. Select the text instead.">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setOutcome("Copied.");
    } catch {
      setOutcome("Copying was blocked. Select the text instead.");
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p id={id} style={LABEL}>{label}</p>
      <pre tabIndex={0} role="group" aria-labelledby={id} className="m-0 px-3 py-2.5 border" style={{ ...INPUT_STYLE, borderColor: COLORS.lineStrong, borderRadius: "var(--ws-radius)", fontFamily: FONT_FAMILY.mono, fontSize: "0.875rem", lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</pre>
      <div className="flex flex-wrap items-center gap-3">
        <SecondaryButton size="md" ariaLabel={`Copy: ${label}`} onClick={() => void copy()}>Copy</SecondaryButton>
        <span role="status" style={BODY}>{outcome}</span>
      </div>
    </div>
  );
}

interface SaveRowProps {
  label: string;
  isBusy: boolean;
  /** Nothing to save since the last time. */
  isSaved: boolean;
  problem: string | null;
}

/** The foot of a small form. The page reads the outcome out; "Saved" here is for the eye. */
export function SaveRow({ label, isBusy, isSaved, problem }: SaveRowProps) {
  return (
    <>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton type="submit" isBusy={isBusy}>{isBusy ? "Saving…" : label}</PrimaryButton>
        {isSaved && !isBusy && <span aria-hidden="true" style={{ ...TYPE.body, color: COLORS.moss }}>Saved</span>}
      </div>
    </>
  );
}
