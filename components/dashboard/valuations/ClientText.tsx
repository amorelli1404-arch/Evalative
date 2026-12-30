"use client";

/**
 * components/dashboard/valuations/ClientText.tsx
 *
 * A text of the agent's own that your client will read: saved when the field
 * is left, with the fair housing reminder under it.
 */

import { useId, useState } from "react";
import { LABEL_STYLE } from "../listings/fields";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";

/** Under every text that is printed for a client. */
export function FairHousingNote({ id }: { id?: string }) {
  return <p id={id} className="mt-1.5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Fair housing: write about the home and the prices, never about the people who live nearby.</p>;
}

interface ClientTextProps {
  label: string;
  value: string;
  maxLength: number;
  rows: number;
  /** One paragraph: line breaks become spaces. */
  isOneLine?: boolean;
  /** Empty when the text was taken out. Returns what went wrong, or null. */
  onSave: (text: string) => string | null;
}

export default function ClientText({ label, value, maxLength, rows, isOneLine = false, onSave }: ClientTextProps) {
  const id = useId();
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const [problem, setProblem] = useState<string | null>(null);
  // A colleague's change comes in while nothing is being typed here.
  if (value !== shown) {
    setShown(value);
    if (text === shown) setText(value);
  }
  const save = () => {
    const tidied = isOneLine ? text.replace(/\s+/g, " ").trim() : text.trim();
    setText(tidied);
    setProblem(tidied === value ? null : onSave(tidied));
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5" style={LABEL_STYLE}>{label}</label>
      <textarea
        id={id} rows={rows} maxLength={maxLength} value={text} aria-invalid={problem !== null || undefined}
        aria-describedby={[`${id}-fair`, problem === null ? "" : `${id}-problem`].filter(Boolean).join(" ")}
        onChange={(event) => setText(event.target.value)} onBlur={save}
        className="ws-input w-full px-3 py-2 border" style={{ ...INPUT_STYLE, ...TYPE.body, borderColor: problem === null ? INPUT_STYLE.borderColor : COLORS.clay }}
      />
      {problem && <p id={`${id}-problem`} role="alert" className="mt-1" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <FairHousingNote id={`${id}-fair`} />
    </div>
  );
}
