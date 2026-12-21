"use client";

/**
 * components/dashboard/Lever.tsx
 *
 * One assumption as a slider with an exact number box beside it, writing
 * straight into the shared assumptions. Used by the investment model and the
 * scenario simulator. A figure nobody has set yet is marked as a starting
 * value, so it is not mistaken for something known about this home.
 */

import { useId, useState } from "react";
import type { AssumptionKey } from "../../lib/assumptionStorage";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { isWithinSliderRange, sliderRange, type NumberRange, type SliderSpec } from "../../lib/salePrice";
import { classifyAssumptions, type InputProvenance } from "../../lib/scenarioCompare";
import { ASSUMPTION_FIELDS, useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, formatCurrency, useNumberDraft } from "./ui";

export type LeverKey =
  | "homeValue" | "monthlyRent" | "interestRatePercent" | "downPaymentPercent"
  | "vacancyPercent" | "managementPercent" | "renovationBudget" | "holdingYears";

type FixedRange = NumberRange & { step: number };

/** Dollar sliders span a share of the current figure; rates and years have fixed ends. */
const LEVER_RANGE: Record<LeverKey, FixedRange | SliderSpec> = {
  homeValue: { spread: 0.4, step: 5000, minSpan: 200000 },
  monthlyRent: { spread: 0.6, step: 25, minSpan: 1000 },
  renovationBudget: { spread: 1, step: 1000, minSpan: 100000 },
  interestRatePercent: { min: 2, max: 10, step: 0.125 },
  downPaymentPercent: { min: 0, max: 100, step: 5 },
  vacancyPercent: { min: 0, max: 25, step: 0.5 },
  managementPercent: { min: 0, max: 20, step: 0.5 },
  holdingYears: { min: 1, max: 40, step: 1 },
};

const LEVER_DISPLAY: Record<LeverKey, (a: PropertyAssumptions) => string> = {
  homeValue: (a) => formatCurrency(a.homeValue),
  monthlyRent: (a) => `${formatCurrency(a.monthlyRent)}/mo`,
  renovationBudget: (a) => formatCurrency(a.renovationBudget),
  interestRatePercent: (a) => `${Number(a.interestRatePercent.toFixed(3))}%`,
  downPaymentPercent: (a) => `${a.downPaymentPercent}% · ${formatCurrency(a.homeValue * (a.downPaymentPercent / 100))}`,
  vacancyPercent: (a) => `${a.vacancyPercent}%`,
  managementPercent: (a) => `${a.managementPercent}%`,
  holdingYears: (a) => `${a.holdingYears} ${a.holdingYears === 1 ? "year" : "years"}`,
};

/** Where every assumption's current value came from. */
export function useInputProvenance(): Record<AssumptionKey, InputProvenance> {
  const { assumptions, connectedProperty } = useAssumptions();
  const { property, marketData } = connectedProperty;
  return classifyAssumptions(assumptions, {
    isSynced: property?.data_sync_status === "synced",
    marketValue: marketData?.current_avm_value ?? null,
    marketRatePercent: marketData?.mortgage_rate.current_rate_percent ?? null,
    livingAreaSqft: property?.living_area_sqft ?? null,
  });
}

function provenanceNote(key: LeverKey, provenance: InputProvenance): string | null {
  if (provenance === "model estimate") return "The model's starting value. Check it for this home.";
  if (provenance !== "market data") return null;
  if (key === "homeValue") return "Starts as the automated valuation, not an asking price.";
  return "Starts as the average rate in this property's synced data, not a quote.";
}

/**
 * The slider's ends. They stay put while the thumb moves, and are set again
 * only when the figure lands outside them: a typed value, or another home.
 */
function useLeverRange(leverKey: LeverKey, value: number): FixedRange {
  const spec = LEVER_RANGE[leverKey];
  const isFixed = "min" in spec;
  const [ends, setEnds] = useState<NumberRange>(() => (isFixed ? spec : sliderRange(value, spec)));
  if (isFixed) return spec;
  if (isWithinSliderRange(value, ends)) return { ...ends, step: spec.step };
  const next = sliderRange(value, spec);
  setEnds(next);
  return { ...next, step: spec.step };
}

/** `note` says how the figure is used; the starting-value mark is added on its own. */
export default function Lever({ leverKey, note }: { leverKey: LeverKey; note?: string }) {
  const { assumptions, setAssumption } = useAssumptions();
  const provenance = useInputProvenance();
  const id = useId();
  const value = assumptions[leverKey];
  const field = ASSUMPTION_FIELDS[leverKey];
  const { min, max, step } = useLeverRange(leverKey, value);
  const draft = useNumberDraft({ value, min: field.min, max: field.max, onChange: (v) => setAssumption(leverKey, v) });
  const display = LEVER_DISPLAY[leverKey](assumptions);
  const notes = [note, provenanceNote(leverKey, provenance[leverKey])].filter(Boolean).join(" ");
  const noteId = notes ? `${id}-note` : undefined;

  return (
    <div className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2">
        <label htmlFor={id} className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {field.label.replace(/ \(.*\)$/, "")}
        </label>
        <span className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{display}</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, value))}
          aria-valuetext={display}
          aria-describedby={noteId}
          onChange={(e) => setAssumption(leverKey, parseFloat(e.target.value))}
          className="ws-range flex-1 min-w-0"
        />
        <input
          type="number"
          aria-label={`${field.label} exact value`}
          aria-describedby={noteId}
          step={field.step}
          min={field.min}
          max={field.max}
          {...draft}
          className="ws-input w-24 sm:w-28 shrink-0 px-2 py-1.5 text-sm border text-right"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
        />
      </div>
      {notes && <p id={noteId} className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{notes}</p>}
    </div>
  );
}
