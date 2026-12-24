"use client";

/**
 * components/dashboard/SaveScenarioForm.tsx
 *
 * Names a set of numbers and saves it for comparison. Used for the current
 * model and for a stress test.
 */

import { useState, type FormEvent } from "react";
import { MAX_SCENARIO_NAME_LENGTH } from "../../lib/scenarioCompare";
import { COLORS, FONT_FAMILY } from "./theme";
import { SecondaryButton } from "./cards";
import { INPUT_STYLE, PrimaryButton } from "./ui";

interface SaveScenarioFormProps {
  id: string;
  label: string;
  placeholder: string;
  /** A quieter button, where another save on the page is the main one. */
  isSecondary?: boolean;
  /** Returns why it could not be saved, or null. */
  onSave: (name: string) => string | null;
}

export default function SaveScenarioForm({ id, label, placeholder, isSecondary = false, onSave }: SaveScenarioFormProps) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const error = onSave(name);
    setMessage(error === null ? { text: `Saved as "${name.trim()}".`, isError: false } : { text: error, isError: true });
    if (error === null) setName("");
  };

  const Button = isSecondary ? SecondaryButton : PrimaryButton;
  return (
    <form onSubmit={handleSubmit} noValidate className="no-print">
      <label htmlFor={id} className="block text-[14px] mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</label>
      <div className="flex flex-wrap gap-3">
        <input
          id={id}
          type="text"
          value={name}
          maxLength={MAX_SCENARIO_NAME_LENGTH}
          placeholder={placeholder}
          onChange={(event) => {
            setName(event.target.value);
            setMessage(null);
          }}
          aria-invalid={message?.isError || undefined}
          aria-describedby={`${id}-message`}
          className="ws-input min-h-[44px] flex-1 min-w-[12rem] max-w-sm px-3 py-2 text-[16px] border"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
        />
        <Button type="submit" size="sm">Save scenario</Button>
      </div>
      <p id={`${id}-message`} role="status" className="mt-1.5 text-[14px] min-h-[1rem]" style={{ fontFamily: FONT_FAMILY.body, color: message?.isError ? COLORS.clay : COLORS.moss }}>
        {message?.text}
      </p>
    </form>
  );
}
