"use client";

import { useEffect, useRef, useState } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./marketing/tokens";
import type { ConditionSurveyAnswers } from "../lib/types";

/**
 * components/ConditionWizard.tsx
 *
 * The short question flow used by the homepage demo
 * (components/marketing/InteractiveDemo.tsx). Marketing tokens only.
 *
 * - When `initialGoal` is set (the visitor already picked a decision), the
 *   goal question is skipped and the count starts at the next question.
 * - `onBack`, when given, is called by "Back" on the first question so the
 *   caller can return to its own decision step.
 * - Every question change moves focus to the question heading; set
 *   `focusHeadingOnMount` to also focus it when the wizard first appears.
 * - `variant="plain"` drops the outer card when the caller already draws one:
 *   the homepage's punch card (components/marketing/decisions.css). There an
 *   answer is a hole punched next to it. One sees it go through, then the
 *   next question comes; a second press in that moment counts instead.
 */

type Goal = ConditionSurveyAnswers["primary_goal"];

interface ConditionWizardProps {
  onComplete: (answers: ConditionSurveyAnswers) => void;
  initialGoal?: Goal; // set when the visitor already picked a decision
  onBack?: () => void;
  focusHeadingOnMount?: boolean;
  variant?: "card" | "plain";
}

interface WizardStep {
  key: "primary_goal" | "occupancy_type" | "kitchen_condition";
  question: string;
  options: { value: string; label: string }[];
}

const CONDITION_OPTIONS = [
  { value: "never_updated", label: "Never updated" },
  { value: "0_5yr", label: "Updated in the last 5 years" },
  { value: "5_15yr", label: "Updated 5-15 years ago" },
  { value: "15yr_plus", label: "Updated more than 15 years ago" },
];
const OCCUPANCY_OPTIONS = [
  { value: "owner_occupied", label: "I own it and live in it" },
  { value: "rental_owned", label: "I own it and rent it out" },
  { value: "renting", label: "I rent where I live" },
];
// Same labels as the hero's decision chips (components/marketing/Hero.tsx).
const GOAL_OPTIONS = [
  { value: "renovation_evaluation", label: "Renovate or wait" },
  { value: "sell_vs_rent", label: "Sell or rent it out" },
  { value: "rent_vs_buy", label: "Keep renting or buy" },
];

const GOAL_STEP: WizardStep = { key: "primary_goal", question: "What are you deciding?", options: GOAL_OPTIONS };
const OCCUPANCY_STEP: WizardStep = { key: "occupancy_type", question: "Which is closest to your situation?", options: OCCUPANCY_OPTIONS };
const KITCHEN_STEP: WizardStep = { key: "kitchen_condition", question: "When was the kitchen last updated?", options: CONDITION_OPTIONS };

// The kitchen question only matters for a renovation verdict, so the sell
// and buy paths finish one question sooner.
function stepsForGoal(goal: Goal, skipGoal: boolean): WizardStep[] {
  const steps = goal === "sell_vs_rent" || goal === "rent_vs_buy" ? [GOAL_STEP, OCCUPANCY_STEP] : [GOAL_STEP, OCCUPANCY_STEP, KITCHEN_STEP];
  return skipGoal ? steps.slice(1) : steps;
}

const PUNCH_MS = 190;

/** The answers on the punch card: a perforated disc next to each, which falls out when it is picked. */
function PunchList({ options, selected, onSelect, labelledBy }: Parameters<typeof ChoiceList>[0]) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="punches">
      {options.map((opt) => (
        <button key={opt.value} type="button" aria-pressed={selected === opt.value} onClick={() => onSelect(opt.value)} className="punch">
          <span aria-hidden="true" className="punch__hole">
            <i />
          </span>
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ChoiceList({
  options,
  selected,
  onSelect,
  labelledBy,
}: {
  options: { value: string; label: string }[];
  selected: string | null;
  onSelect: (v: string) => void;
  labelledBy: string;
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-2">
      {options.map((opt) => {
        const isSelected = selected === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(opt.value)}
            className="mk-press flex min-h-[48px] w-full items-center px-4 py-3 text-left text-[15px]"
            style={{
              fontFamily: F.sans,
              fontWeight: isSelected ? 600 : 500,
              borderRadius: 2,
              border: `1px solid ${isSelected ? C.ink : C.inputBorder}`,
              backgroundColor: isSelected ? C.ink : C.white,
              color: isSelected ? C.white : C.ink,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ConditionWizard({ onComplete, initialGoal = null, onBack, focusHeadingOnMount = false, variant = "card" }: ConditionWizardProps) {
  const skipGoal = initialGoal != null;
  const [answers, setAnswers] = useState<ConditionSurveyAnswers>({
    kitchen_condition: null,
    bathroom_condition: null,
    roof_age_years: null,
    hvac_age_years: null,
    occupancy_type: null,
    primary_goal: initialGoal,
  });
  const [stepIndex, setStepIndex] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // null until the first effect run; compared so a re-run of the effect
  // (React Strict Mode) never moves focus on its own.
  const shownIndex = useRef<number | null>(null);
  const focusOnMount = useRef(focusHeadingOnMount);

  const punching = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The first question comes with its card; only the ones after it come in by themselves.
  const moved = useRef(false);
  const plain = variant === "plain";

  useEffect(
    () => () => {
      if (punching.current !== null) clearTimeout(punching.current);
    },
    []
  );

  const steps = stepsForGoal(answers.primary_goal, skipGoal);
  const index = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[index];

  // Move focus to the new question so keyboard and screen-reader users
  // land on it instead of on a button that has just disappeared.
  useEffect(() => {
    const mounting = shownIndex.current === null;
    if (shownIndex.current === stepIndex) return;
    shownIndex.current = stepIndex;
    if (mounting && !focusOnMount.current) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  const handleSelect = (value: string) => {
    const updated = { ...answers, [currentStep.key]: value } as ConditionSurveyAnswers;
    setAnswers(updated);
    const updatedSteps = stepsForGoal(updated.primary_goal, skipGoal);
    const goOn = () => {
      punching.current = null;
      if (index >= updatedSteps.length - 1) {
        onComplete(updated);
      } else {
        moved.current = true;
        setStepIndex(index + 1);
      }
    };
    if (punching.current !== null) clearTimeout(punching.current);
    if (plain && document.documentElement.classList.contains("motion-ok")) punching.current = setTimeout(goOn, PUNCH_MS);
    else goOn();
  };

  const handleBack = () => {
    if (punching.current !== null) clearTimeout(punching.current);
    if (index > 0) setStepIndex(index - 1);
    else onBack?.();
  };
  const showBack = index > 0 || Boolean(onBack);

  const headingId = `condition-wizard-q-${currentStep.key}`;

  if (plain) {
    return (
      <div className="w-full">
        <div key={currentStep.key} className={moved.current ? "mk-swap" : undefined}>
          <p className="ask__count">
            Question {index + 1} of {steps.length}
          </p>
          <h3 id={headingId} ref={headingRef} tabIndex={-1} className="ask">
            {currentStep.question}
          </h3>
          <PunchList options={currentStep.options} selected={answers[currentStep.key]} onSelect={handleSelect} labelledBy={headingId} />
        </div>
        {showBack && (
          <button type="button" onClick={handleBack} className="ask__back">
            <span aria-hidden="true">{"\u2190"}&nbsp;</span>Back
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-md border p-6"
      style={{ backgroundColor: C.white, borderColor: C.hairlineOnLight, borderRadius: 2 }}
    >
      <p className="mb-2" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.inkMuted }}>
        Question {index + 1} of {steps.length}
      </p>
      <h3
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="mb-5 outline-none"
        style={{ fontFamily: F.display, fontSize: "24px", lineHeight: 1.2, fontWeight: 600, color: C.ink, textWrap: "balance" }}
      >
        {currentStep.question}
      </h3>
      <ChoiceList options={currentStep.options} selected={answers[currentStep.key]} onSelect={handleSelect} labelledBy={headingId} />
      {showBack && (
        <button
          type="button"
          onClick={handleBack}
          className="mt-4 inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4"
          style={{ color: C.inkMuted, fontFamily: F.sans, fontWeight: 500 }}
        >
          <span aria-hidden="true">{"\u2190"}&nbsp;</span>Back
        </button>
      )}
    </div>
  );
}
