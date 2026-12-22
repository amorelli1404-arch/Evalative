"use client";

/**
 * components/dashboard/kitchen/ConceptBrief.tsx
 *
 * A written brief of how the kitchen should look, for the user to give to a
 * designer or an image tool of their own. Evalative makes no image and sends
 * nothing. No money appears in this panel.
 */

import { useRef, useState } from "react";
import { COLORS_FOR_BRIEF, COLOR_KEYS, LOOKS, LOOK_KEYS, buildConceptBrief, type ColorKey, type LookKey } from "../../../lib/kitchenRenovation/conceptBrief";
import type { KitchenConfig } from "../../../lib/kitchenRenovation/estimate";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { SourceNote } from "../ui";
import { ChoiceGroup, Field, type Choice } from "./controls";

const NO_CHOICE = "none";
const LOOK_CHOICES: readonly Choice<LookKey | typeof NO_CHOICE>[] = [{ value: NO_CHOICE, label: "No preference" }, ...LOOK_KEYS.map((value) => ({ value, label: LOOKS[value].label }))];
const COLOR_CHOICES: readonly Choice<ColorKey | typeof NO_CHOICE>[] = [{ value: NO_CHOICE, label: "No preference" }, ...COLOR_KEYS.map((value) => ({ value, label: COLORS_FOR_BRIEF[value].label }))];

interface ConceptBriefProps {
  config: KitchenConfig;
  description: string;
  look: LookKey | undefined;
  onLook: (look: LookKey | undefined) => void;
  colors: ColorKey | undefined;
  onColors: (colors: ColorKey | undefined) => void;
}

export default function ConceptBrief({ config, description, look, onLook, colors, onColors }: ConceptBriefProps) {
  const brief = buildConceptBrief({ config, look: look ?? "", colors: colors ?? "", description });
  const textRef = useRef<HTMLPreElement>(null);
  const [result, setResult] = useState<{ brief: string; message: string } | null>(null);

  const selectText = () => {
    const selection = window.getSelection();
    if (!textRef.current || !selection) return;
    selection.selectAllChildren(textRef.current);
    textRef.current.focus();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(brief);
      setResult({ brief, message: "Copied." });
    } catch {
      // The browser refuses the clipboard: leave the text selected for the user to copy.
      selectText();
      setResult({ brief, message: "This browser did not allow copying. The text is selected, so you can copy it yourself." });
    }
  };

  return (
    <Card
      className="no-print"
      titleId="concept-brief-title"
      title="Describe the look"
      description="Turn your choices into a brief for a designer, or for an image tool you use yourself. Evalative makes no image and sends nothing. The style and colors do not change the estimate."
    >
      <Field label="Style">
        <ChoiceGroup label="Style" value={look ?? NO_CHOICE} choices={LOOK_CHOICES} onChange={(value) => onLook(value === NO_CHOICE ? undefined : value)} />
      </Field>
      <Field label="Colors">
        <ChoiceGroup label="Colors" value={colors ?? NO_CHOICE} choices={COLOR_CHOICES} onChange={(value) => onColors(value === NO_CHOICE ? undefined : value)} />
      </Field>
      <pre ref={textRef} tabIndex={0} aria-label="The brief" className="mt-3 p-4 whitespace-pre-wrap break-words" style={{ ...TYPE.body, color: COLORS.ink, backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>{brief}</pre>
      <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.ochre }}>
        Read it before you copy it. It includes what you wrote under &quot;What you want to change&quot;, so remove any name, address or other personal detail before using it elsewhere.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton onClick={() => void copy()}>Copy the brief</SecondaryButton>
        <span role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{result?.brief === brief ? result.message : ""}</span>
      </div>
      <div className="mt-3">
        <SourceNote>A picture made from this brief is an idea to discuss. It does not show what the finished kitchen will look like, or what it adds to the home.</SourceNote>
      </div>
    </Card>
  );
}
