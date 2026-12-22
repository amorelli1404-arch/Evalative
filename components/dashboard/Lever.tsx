"use client";

/**
 * components/dashboard/Lever.tsx
 *
 * One assumption of the investment model as a form row: its name, where the
 * figure came from, a number box with the unit inside it and, for the figures
 * people try out most, a slider under both. All of them write straight into
 * the shared assumptions. A figure nobody has set yet is marked as a starting
 * value, so it is not mistaken for something known about this home.
 */

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import type { AssumptionKey } from "../../lib/assumptionStorage";
import { MODEL_INPUT_COPY, type ModelInputCopy } from "../../lib/modelInputs";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { isWithinSliderRange, sliderRange, type NumberRange, type SliderSpec } from "../../lib/salePrice";
import { classifyAssumptions, type InputProvenance } from "../../lib/scenarioCompare";
import { ASSUMPTION_FIELDS, useAssumptions } from "./AssumptionsContext";
import styles from "./modelInputs.module.css";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, formatCurrency, rangeFill, useNumberDraft } from "./ui";

type SliderKey =
  | "homeValue" | "monthlyRent" | "interestRatePercent" | "downPaymentPercent"
  | "vacancyPercent" | "managementPercent" | "renovationBudget" | "holdingYears";

type FixedRange = NumberRange & { step: number };

/** Dollar sliders span a share of the current figure; rates and years have fixed ends. */
const SLIDER_RANGE: Record<SliderKey, FixedRange | SliderSpec> = {
  homeValue: { spread: 0.4, step: 5000, minSpan: 200000 },
  monthlyRent: { spread: 0.6, step: 25, minSpan: 1000 },
  renovationBudget: { spread: 1, step: 1000, minSpan: 100000 },
  interestRatePercent: { min: 2, max: 10, step: 0.125 },
  downPaymentPercent: { min: 0, max: 100, step: 5 },
  vacancyPercent: { min: 0, max: 25, step: 0.5 },
  managementPercent: { min: 0, max: 20, step: 0.5 },
  holdingYears: { min: 1, max: 40, step: 1 },
};

const SLIDER_VALUE_TEXT: Record<SliderKey, (a: PropertyAssumptions) => string> = {
  homeValue: (a) => formatCurrency(a.homeValue),
  monthlyRent: (a) => `${formatCurrency(a.monthlyRent)}/mo`,
  renovationBudget: (a) => formatCurrency(a.renovationBudget),
  interestRatePercent: (a) => `${Number(a.interestRatePercent.toFixed(3))}%`,
  downPaymentPercent: (a) => `${a.downPaymentPercent}% · ${downPaymentAmount(a)}`,
  vacancyPercent: (a) => `${a.vacancyPercent}%`,
  managementPercent: (a) => `${a.managementPercent}%`,
  holdingYears: (a) => `${a.holdingYears} ${a.holdingYears === 1 ? "year" : "years"}`,
};

function downPaymentAmount(a: PropertyAssumptions): string {
  return formatCurrency(a.homeValue * (a.downPaymentPercent / 100));
}

/** The figure in dollars with its commas, for the boxes that cannot show them. */
const READING: Partial<Record<AssumptionKey, (a: PropertyAssumptions) => string>> = {
  homeValue: (a) => formatCurrency(a.homeValue),
  monthlyRent: (a) => formatCurrency(a.monthlyRent),
  renovationBudget: (a) => formatCurrency(a.renovationBudget),
  downPaymentPercent: downPaymentAmount,
};

const USE_NOTE: Partial<Record<AssumptionKey, string>> = {
  renovationBudget: "Counts as cash you put in; no added resale value is assumed.",
  livingAreaSqft: "For price per square foot elsewhere. Does not change these results.",
  managementPercent: "A share of the rent actually collected, after vacancy.",
};

const isSliderKey = (key: AssumptionKey): key is SliderKey => key in SLIDER_RANGE;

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

/** What a live figure is not, for the two that are easily taken for more than they are. */
function marketNote(key: AssumptionKey, provenance: InputProvenance): string | undefined {
  if (provenance !== "market data") return undefined;
  if (key === "homeValue") return "Starts as the automated valuation, not an asking price.";
  if (key === "interestRatePercent") return "Starts as the average rate in this property's synced data, not a quote.";
  return undefined;
}

const MARK: Record<InputProvenance, { text: string; color: string; isFilled: boolean }> = {
  "model estimate": { text: "Starting value", color: COLORS.inkMuted, isFilled: false },
  "market data": { text: "Synced data", color: COLORS.moss, isFilled: true },
  "your assumption": { text: "Your figure", color: COLORS.accent, isFilled: true },
};

const MARK_DOT_PX = 7;

/** Where a figure came from, in two words. A hollow dot: nobody has set it for this home yet. */
export function ProvenanceMark({ provenance }: { provenance: InputProvenance }) {
  const { text, color, isFilled } = MARK[provenance];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" style={{ color }}>
      <span aria-hidden="true" className="inline-block shrink-0 rounded-full" style={{ width: MARK_DOT_PX, height: MARK_DOT_PX, border: `1.5px solid ${color}`, backgroundColor: isFilled ? color : "transparent" }} />
      {text}
    </span>
  );
}

/** Room for the unit inside the box, from its length: the text is 13px. */
const UNIT_CHAR_PX = 6.8;
const UNIT_GAP_PX = 18;
const unitSpace = (unit: string | undefined) => (unit ? unit.length * UNIT_CHAR_PX + UNIT_GAP_PX : 12);

/** A number box that carries its own unit. The unit lies over the box, so a press on it still lands in the field. */
export function UnitInput({ prefix, suffix, ...input }: { prefix?: string; suffix?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "prefix" | "type" | "style" | "className">) {
  const unit = "absolute inset-y-0 flex items-center pointer-events-none";
  const unitStyle = { ...TYPE.source, color: COLORS.inkMuted };
  return (
    <span className={`relative block shrink-0 ${styles.box}`}>
      <input
        {...input}
        type="number"
        className="ws-input block w-full h-11 text-[15px] text-ellipsis border tabular-nums"
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono, paddingLeft: prefix ? 24 : 12, paddingRight: unitSpace(suffix) }}
      />
      {prefix && <span aria-hidden="true" className={`${unit} left-3`} style={unitStyle}>{prefix}</span>}
      {suffix && <span aria-hidden="true" className={`${unit} right-3`} style={unitStyle}>{suffix}</span>}
    </span>
  );
}

interface FieldRowProps {
  /** Id of the number box the label belongs to. */
  boxId: string;
  label: string;
  /** Under the label: the reading and where it came from. */
  caption: ReactNode;
  box: ReactNode;
  slider?: ReactNode;
  children?: ReactNode;
}

/** The one shape of every input: name on the left, box on the right, slider under both. */
export function FieldRow({ boxId, label, caption, box, slider, children }: FieldRowProps) {
  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 pt-0.5">
          <label htmlFor={boxId} className="block" style={{ ...TYPE.caption, lineHeight: 1.35, fontWeight: 500, color: COLORS.ink }}>{label}</label>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{caption}</p>
        </div>
        {box}
      </div>
      {slider && <div className="mt-1.5 flex">{slider}</div>}
      {children}
    </div>
  );
}

/**
 * The slider's ends. They stay put while the thumb moves, and are set again
 * only when the figure lands outside them: a typed value, or another home.
 */
function useSliderEnds(sliderKey: SliderKey, value: number): FixedRange {
  const spec = SLIDER_RANGE[sliderKey];
  const isFixed = "min" in spec;
  const [ends, setEnds] = useState<NumberRange>(() => (isFixed ? spec : sliderRange(value, spec)));
  if (isFixed) return spec;
  if (isWithinSliderRange(value, ends)) return { ...ends, step: spec.step };
  const next = sliderRange(value, spec);
  setEnds(next);
  return { ...next, step: spec.step };
}

function AssumptionSlider({ sliderKey, describedBy }: { sliderKey: SliderKey; describedBy?: string }) {
  const { assumptions, setAssumption } = useAssumptions();
  const value = assumptions[sliderKey];
  const { min, max, step } = useSliderEnds(sliderKey, value);
  const shown = Math.min(max, Math.max(min, value));
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={shown}
      aria-label={MODEL_INPUT_COPY[sliderKey].label}
      aria-valuetext={SLIDER_VALUE_TEXT[sliderKey](assumptions)}
      aria-describedby={describedBy}
      onChange={(event) => setAssumption(sliderKey, parseFloat(event.target.value))}
      className="ws-range w-full"
      style={rangeFill(shown, min, max)}
    />
  );
}

/** A selling price sets the growth that leads to it, which runs to many decimals. At rest the box shows this many; the exact figure is kept, and shown while the box is edited. */
const DECIMALS_AT_REST = 3;

/** One assumption, whichever it is. The slider appears for the figures that have one. */
export default function Lever({ assumptionKey, provenance }: { assumptionKey: AssumptionKey; provenance: InputProvenance }) {
  const { assumptions, setAssumption } = useAssumptions();
  const id = useId();
  const { label, min, max, step } = ASSUMPTION_FIELDS[assumptionKey];
  const copy: ModelInputCopy = MODEL_INPUT_COPY[assumptionKey];
  const draft = useNumberDraft({ value: assumptions[assumptionKey], min, max, onChange: (value) => setAssumption(assumptionKey, value) });
  const [isEditing, setIsEditing] = useState(false);
  const rounded = String(Number(assumptions[assumptionKey].toFixed(DECIMALS_AT_REST)));
  const boxText = !isEditing && draft.value.length > rounded.length && Number(draft.value) === assumptions[assumptionKey] ? rounded : draft.value;
  const reading = READING[assumptionKey]?.(assumptions);
  const notes = [USE_NOTE[assumptionKey], marketNote(assumptionKey, provenance)].filter(Boolean).join(" ");
  const noteId = notes ? `${id}-note` : undefined;
  const describedBy = [`${id}-caption`, noteId].filter(Boolean).join(" ");

  return (
    <FieldRow
      boxId={id}
      label={copy.label}
      caption={
        <span id={`${id}-caption`} className="inline-flex flex-wrap items-center gap-x-2">
          {reading && <span className="tabular-nums" style={{ color: COLORS.ink }}>{reading}</span>}
          <ProvenanceMark provenance={provenance} />
        </span>
      }
      box={<UnitInput id={id} prefix={copy.prefix} suffix={copy.suffix} aria-label={`${label} exact value`} aria-describedby={describedBy} step={step} min={min} max={max} {...draft} value={boxText} onFocus={() => setIsEditing(true)} onBlur={() => { setIsEditing(false); draft.onBlur(); }} />}
      slider={isSliderKey(assumptionKey) && <AssumptionSlider sliderKey={assumptionKey} describedBy={describedBy} />}
    >
      {notes && <p id={noteId} className="mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{notes}</p>}
    </FieldRow>
  );
}
