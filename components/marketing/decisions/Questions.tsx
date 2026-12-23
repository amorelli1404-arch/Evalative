"use client";

// components/marketing/decisions/Questions.tsx
//
// The one or two questions of the interactive sample, on the glass sheet.
//
// - The visitor has already picked the decision, so the first question is
//   about their situation. Only a renovation also asks about the kitchen.
// - `onBack` is called by "Back" on the first question: back to the photos.
// - Every question change moves focus to the question; `focusOnMount` also
//   does so when the sheet first appears.
// - A picked answer shows its gold ring for a moment, then the next question
//   comes. A second press in that moment counts instead.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ConditionSurveyAnswers } from "../../../lib/types";
import type { Goal } from "./decisions";

interface Question {
  key: "occupancy_type" | "kitchen_condition";
  question: string;
  /** What the answer does to the sample's figures. */
  note: string;
  options: { value: string; label: string }[];
}

const OCCUPANCY: Question = {
  key: "occupancy_type",
  question: "Which is closest to your situation?",
  note: "This answer won\u2019t change the sample\u2019s numbers.",
  options: [
    { value: "owner_occupied", label: "I own it and live in it" },
    { value: "rental_owned", label: "I own it and rent it out" },
    { value: "renting", label: "I rent where I live" },
  ],
};
/** Selling, renting out and renovating are decisions about a home one owns. */
const OWNER: Question = { ...OCCUPANCY, options: OCCUPANCY.options.filter((o) => o.value !== "renting") };
const KITCHEN: Question = {
  key: "kitchen_condition",
  question: "When was the kitchen last updated?",
  note: "\u201cNever updated\u201d shows the cost of a major remodel. The other answers show a minor one.",
  options: [
    { value: "never_updated", label: "Never updated" },
    { value: "0_5yr", label: "Updated in the last 5 years" },
    { value: "5_15yr", label: "Updated 5-15 years ago" },
    { value: "15yr_plus", label: "Updated more than 15 years ago" },
  ],
};

const PICKED_MS = 220;

export interface QuestionsProps {
  goal: Goal;
  onComplete: (answers: ConditionSurveyAnswers) => void;
  onBack: () => void;
  focusOnMount?: boolean;
}

export default function Questions({ goal, onComplete, onBack, focusOnMount = false }: QuestionsProps) {
  const [answers, setAnswers] = useState<ConditionSurveyAnswers>({
    kitchen_condition: null,
    bathroom_condition: null,
    roof_age_years: null,
    hvac_age_years: null,
    occupancy_type: null,
    primary_goal: goal,
  });
  const [index, setIndex] = useState(0);
  const [turned, setTurned] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // null until the first effect run; compared so a re-run of the effect
  // (React Strict Mode) never moves focus on its own.
  const shownIndex = useRef<number | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);

  const questions = goal === "renovation_evaluation" ? [OWNER, KITCHEN] : [goal === "sell_vs_rent" ? OWNER : OCCUPANCY];
  const current = questions[index];
  const headingId = `demo-question-${current.key}`;

  const turnTo = (next: number) => {
    setTurned(true);
    setIndex(next);
  };

  const stopWaiting = () => {
    if (waiting.current !== null) clearTimeout(waiting.current);
    waiting.current = null;
  };
  useEffect(() => stopWaiting, []);

  // Keyboard and screen-reader users land on the new question instead of on
  // a button that has just disappeared.
  useEffect(() => {
    const mounting = shownIndex.current === null;
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    if (mounting && !focusOnMount) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [index, focusOnMount]);

  const pick = (value: string) => {
    const updated = { ...answers, [current.key]: value } as ConditionSurveyAnswers;
    setAnswers(updated);
    const goOn = () => {
      waiting.current = null;
      if (index === questions.length - 1) onComplete(updated);
      else turnTo(index + 1);
    };
    stopWaiting();
    if (document.documentElement.classList.contains("motion-ok")) waiting.current = setTimeout(goOn, PICKED_MS);
    else goOn();
  };

  const back = () => {
    stopWaiting();
    if (index > 0) turnTo(index - 1);
    else onBack();
  };

  return (
    <>
      <p className="ask__count">
        Question {index + 1} of {questions.length}
      </p>
      {/* The last part of the line is the verdict. */}
      <span aria-hidden="true" className="ask__line">
        <span style={{ "--done": (index + 1) / (questions.length + 1) } as CSSProperties} />
      </span>
      {/* The first question comes with the sheet; after that each one comes in by itself, also on the way back. */}
      <div key={current.key} className={turned ? "mk-swap" : undefined}>
        <h4 id={headingId} ref={headingRef} tabIndex={-1} className="title title--sm ask__question">
          {current.question}
        </h4>
        <p id={`${headingId}-note`} className="ask__note">
          {current.note}
        </p>
        <div role="group" aria-labelledby={headingId} aria-describedby={`${headingId}-note`} className="ask__answers">
          {current.options.map((o) => (
            <button key={o.value} type="button" aria-pressed={answers[current.key] === o.value} onClick={() => pick(o.value)} className="answer">
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <button type="button" onClick={back} className="text-link ask__back">
        Back
      </button>
    </>
  );
}
