"use client";

/**
 * components/dashboard/EvaluationFields.tsx
 *
 * The questions an evaluation can answer, and the inputs each one takes
 * (components/dashboard/RunEvaluation.tsx).
 */

import type { ScenarioType } from "../../lib/types";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE, NumberField, SourceNote } from "./ui";

export const QUESTIONS: { value: ScenarioType; label: string; description: string }[] = [
  { value: "renovation_roi", label: "Renovating", description: "Is a certain renovation worth it on this home?" },
  { value: "sell_vs_rent", label: "Sell vs. rent", description: "Sell now, or rent it out and hold?" },
  { value: "rent_vs_buy", label: "Rent vs. buy", description: "Keep renting, or buy at today's price and rate?" },
  { value: "refinance", label: "Refinance", description: "Does refinancing your current mortgage pay off?" },
];

const RENOVATION_CATEGORIES: { value: string; label: string }[] = [
  { value: "minor_kitchen_remodel", label: "Minor kitchen remodel" },
  { value: "major_kitchen_remodel", label: "Major kitchen remodel" },
  { value: "bathroom_remodel", label: "Bathroom remodel" },
  { value: "roof_replacement", label: "Roof replacement" },
  { value: "hvac_replacement", label: "HVAC replacement" },
  { value: "window_replacement", label: "Window replacement" },
  { value: "deck_addition", label: "Deck addition" },
  { value: "garage_door", label: "Garage door replacement" },
  { value: "manufactured_stone_veneer", label: "Stone veneer siding" },
];

export interface EvaluationInputs {
  renovationCategory: string;
  /** Null uses a regional cost estimate. */
  renovationBudget: number | null;
  monthlyRent: number;
  holdingYears: number;
  mortgageBalance: number;
  mortgageRate: number;
}

type Edit = (change: Partial<EvaluationInputs>) => void;

/** The most the service accepts (evalative-backend, docs/API.md). */
const MAX_BUDGET = 100_000_000;
const MAX_MONTHLY_RENT = 1_000_000;

export function QuestionPicker({ labelId, active, onChange }: { labelId: string; active: ScenarioType; onChange: (value: ScenarioType) => void }) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} onKeyDown={handleRadioKeys} className="grid sm:grid-cols-2 gap-3">
      {QUESTIONS.map((question, index) => {
        const isOn = question.value === active;
        return (
          <button
            key={question.value}
            type="button"
            role="radio"
            aria-checked={isOn}
            tabIndex={radioTabIndex(isOn, index, true)}
            onClick={() => onChange(question.value)}
            className="ws-lift flex items-start gap-3 text-left p-4"
            style={{ border: `1px solid ${isOn ? COLORS.accent : COLORS.hairline}`, backgroundColor: isOn ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}
          >
            <span aria-hidden="true" className="mt-1 shrink-0 rounded-full" style={{ width: 16, height: 16, border: isOn ? `5px solid ${COLORS.accent}` : `1.5px solid ${COLORS.inkFaint}` }} />
            <span>
              <span className="block" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{question.label}</span>
              <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{question.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RenovationFields({ inputs, onEdit }: { inputs: EvaluationInputs; onEdit: Edit }) {
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <label className="block">
        <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Renovation</span>
        <select value={inputs.renovationCategory} onChange={(event) => onEdit({ renovationCategory: event.target.value })} className="ws-input w-full h-11 px-3 border" style={{ ...INPUT_STYLE, ...TYPE.body }}>
          {RENOVATION_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
        </select>
      </label>
      <div>
        <NumberField label="Your budget ($, optional)" value={inputs.renovationBudget ?? 0} emptyValue={0} step={500} min={0} max={MAX_BUDGET} onChange={(value) => onEdit({ renovationBudget: value === 0 ? null : value })} />
        <div className="mt-1.5"><SourceNote>Leave 0 to use a regional cost estimate.</SourceNote></div>
      </div>
    </div>
  );
}

/** The inputs the chosen question is answered from. */
export function QuestionFields({ question, inputs, onEdit }: { question: ScenarioType; inputs: EvaluationInputs; onEdit: Edit }) {
  if (question === "renovation_roi") return <RenovationFields inputs={inputs} onEdit={onEdit} />;
  if (question === "refinance") {
    return (
      <div>
        <div className="grid sm:grid-cols-2 gap-4 mb-3">
          <NumberField label="Current mortgage balance ($)" value={inputs.mortgageBalance} emptyValue={0} step={1000} min={0} onChange={(mortgageBalance) => onEdit({ mortgageBalance })} />
          <NumberField label="Current mortgage rate (%)" value={inputs.mortgageRate} emptyValue={0} step={0.1} min={0} max={25} onChange={(mortgageRate) => onEdit({ mortgageRate })} />
        </div>
        <SourceNote>Compared with the latest average 30-year fixed rate from Freddie Mac. Your mortgage is saved with this property when you run it.</SourceNote>
      </div>
    );
  }
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <NumberField label="Assumed market rent ($/mo)" value={inputs.monthlyRent} step={50} min={0} max={MAX_MONTHLY_RENT} onChange={(monthlyRent) => onEdit({ monthlyRent })} />
      <NumberField label="Expected time in the home (years)" value={inputs.holdingYears} step={1} min={1} max={40} onChange={(holdingYears) => onEdit({ holdingYears })} />
    </div>
  );
}
