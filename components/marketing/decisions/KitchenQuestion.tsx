"use client";

// components/marketing/decisions/KitchenQuestion.tsx
//
// The one question of the sample, on the glass sheet: only a renovation needs
// it, because the kitchen's age decides which project is priced. The other
// decisions show their answer at once.
//
// - `focusOnMount` moves focus to the question when the sheet appears.
// - `onBack` leads back to the photos.
// - A picked answer shows its gold ring for a moment, then the result comes.
//   A second press in that moment counts instead.

import { useEffect, useRef, useState } from "react";
import type { ConditionSurveyAnswers } from "../../../lib/types";

export type KitchenAge = NonNullable<ConditionSurveyAnswers["kitchen_condition"]>;

const ANSWERS: readonly { value: KitchenAge; label: string }[] = [
  { value: "never_updated", label: "Never updated" },
  { value: "0_5yr", label: "Updated in the last 5 years" },
  { value: "5_15yr", label: "Updated 5-15 years ago" },
  { value: "15yr_plus", label: "Updated more than 15 years ago" },
];

const PICKED_MS = 220;
const TITLE_ID = "demo-question-kitchen";
const NOTE_ID = `${TITLE_ID}-note`;

export interface KitchenQuestionProps {
  onAnswer: (age: KitchenAge) => void;
  onBack: () => void;
  focusOnMount?: boolean;
}

export default function KitchenQuestion({ onAnswer, onBack, focusOnMount = false }: KitchenQuestionProps) {
  const [picked, setPicked] = useState<KitchenAge | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopWaiting = () => {
    if (waiting.current !== null) clearTimeout(waiting.current);
    waiting.current = null;
  };
  useEffect(() => stopWaiting, []);

  // Keyboard and screen-reader users land on the question instead of on a button that has just disappeared.
  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  const pick = (age: KitchenAge) => {
    setPicked(age);
    stopWaiting();
    if (document.documentElement.classList.contains("motion-ok")) waiting.current = setTimeout(() => onAnswer(age), PICKED_MS);
    else onAnswer(age);
  };

  const back = () => {
    stopWaiting();
    onBack();
  };

  return (
    <div className="ask">
      <h4 id={TITLE_ID} ref={headingRef} tabIndex={-1} className="title title--sm">
        When was the kitchen last updated?
      </h4>
      <p id={NOTE_ID} className="ask__note">
        {"\u201cNever updated\u201d shows the cost of a major remodel. The other answers show a minor one."}
      </p>
      <div role="group" aria-labelledby={TITLE_ID} aria-describedby={NOTE_ID} className="ask__answers">
        {ANSWERS.map((a) => (
          <button key={a.value} type="button" aria-pressed={picked === a.value} onClick={() => pick(a.value)} className="answer">
            {a.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={back} className="text-link ask__back">
        Back
      </button>
      <p className="ask__weighs">
        We compare what the project costs with how much of it comes back when you sell, in a higher-priced area. All sample figures.
      </p>
    </div>
  );
}
