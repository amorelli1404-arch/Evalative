"use client";

/** components/dashboard/valuations/NextStepsCard.tsx: what the presentation ends with, one line for each step, in the agent's words. */

import { useId, useState } from "react";
import { MAX_NEXT_STEPS, MAX_NEXT_STEP_LENGTH, tidySteps, type Valuation } from "../../../lib/valuations";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";
import { FairHousingNote } from "./ClientText";
import type { PatchValuation } from "./useValuationDesk";

const ROWS = 5;

/** Saved when the field is left, like every other field of the valuation. */
export default function NextStepsCard({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const id = useId();
  const saved = valuation.nextSteps.join("\n");
  const [text, setText] = useState(saved);
  const [shown, setShown] = useState(saved);
  const [problem, setProblem] = useState<string | null>(null);
  // A colleague's change comes in while nothing is being typed here.
  if (saved !== shown) {
    setShown(saved);
    if (text === shown) setText(saved);
  }

  const save = () => {
    const lines = text.split("\n").filter((line) => line.trim() !== "");
    if (lines.length > MAX_NEXT_STEPS) return setProblem(`Keep it to ${MAX_NEXT_STEPS} steps. You have ${lines.length}.`);
    if (lines.some((line) => line.trim().length > MAX_NEXT_STEP_LENGTH)) return setProblem(`Keep each step under ${MAX_NEXT_STEP_LENGTH} characters.`);
    const nextSteps = tidySteps(lines);
    setText(nextSteps.join("\n"));
    setProblem(nextSteps.join("\n") === saved ? null : onPatch(() => ({ nextSteps }), "Next steps saved."));
  };

  return (
    <Card title="Next steps for your client" titleId="next-steps-title" description="The last part of the presentation. One step on each line.">
      <label htmlFor={id} className="sr-only">Next steps for your client, one on each line</label>
      <textarea
        id={id} rows={ROWS} value={text} aria-invalid={problem !== null} aria-describedby={problem === null ? `${id}-fair` : `${id}-fair ${id}-problem`}
        onChange={(event) => setText(event.target.value)} onBlur={save}
        className="ws-input w-full px-3 py-2 border" style={{ ...INPUT_STYLE, ...TYPE.body }}
      />
      {problem && <p id={`${id}-problem`} role="alert" className="mt-2" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <FairHousingNote id={`${id}-fair`} />
    </Card>
  );
}
