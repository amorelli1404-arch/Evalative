"use client";

/**
 * components/dashboard/valuations/RatesCard.tsx
 *
 * The agent's own rates for this valuation, applied to every sale alike, and
 * what looks uneven between the sales. No rate is suggested: the fields are
 * empty until the agent fills them in.
 */

import { useRef, useState } from "react";
import { adjustmentRemarks, coveredByRate, type AdjustmentRemark } from "../../../lib/adjustmentChecks";
import { MAX_FEATURES, MAX_FEATURE_LENGTH, MAX_RATE_PER_SQFT, ratesText, withRates, type AdjustmentRates } from "../../../lib/adjustmentRates";
import { MAX_COST } from "../../../lib/netSheet";
import { adjustedPrice } from "../../../lib/valuationRange";
import type { Valuation } from "../../../lib/valuations";
import { Card, Notice, SecondaryButton } from "../cards";
import { amountText, readRuled, type AmountRule } from "../listings/fields";
import { TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatSignedCurrency } from "../ui";
import { FairHousingNote } from "./ClientText";
import type { PatchValuation } from "./useValuationDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

type RateKey = "sqft" | "bedroom" | "bathroom";
const RATE_KEYS: readonly RateKey[] = ["sqft", "bedroom", "bathroom"];
const LABELS: Record<RateKey, string> = { sqft: "Per square foot ($)", bedroom: "Per bedroom ($)", bathroom: "Per bathroom ($)" };
const HINTS: Partial<Record<RateKey, string>> = { bathroom: "A half bath counts as half of it." };
const SQFT_RATE: AmountRule = { min: 0.01, max: MAX_RATE_PER_SQFT, sign: "$", message: "Enter dollars per square foot, or leave it empty." };
const FIXED_RATE: AmountRule = { min: 1, max: MAX_COST, sign: "$", message: "Enter an amount in dollars, or leave it empty." };
const FEATURE_RATE: AmountRule = { ...FIXED_RATE, message: "Enter an amount in dollars." };
const ruleOf = (key: RateKey): AmountRule => (key === "sqft" ? SQFT_RATE : FIXED_RATE);

interface FeatureDraft {
  id: string;
  name: string;
  amount: string;
}
interface RatesDraft extends Record<RateKey, string> {
  features: FeatureDraft[];
}

const draftOf = (rates: AdjustmentRates | undefined): RatesDraft => ({
  sqft: amountText(rates?.sqft ?? null), bedroom: amountText(rates?.bedroom ?? null), bathroom: amountText(rates?.bathroom ?? null),
  features: (rates?.features ?? []).map(({ id, name, amount }) => ({ id, name, amount: amountText(amount) })),
});
/** A row that was added and left empty is no feature. */
const isBlank = ({ name, amount }: FeatureDraft): boolean => name.trim() === "" && amount.trim() === "";
const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

interface ReadRates {
  rates: AdjustmentRates | undefined;
  errors: Record<string, string | undefined>;
  isWrong: boolean;
}

function readDraft(draft: RatesDraft): ReadRates {
  const errors: Record<string, string | undefined> = {};
  const read = (field: string, text: string, rule: AmountRule): number | null => {
    const result = readRuled(text, rule);
    if ("error" in result) errors[field] = result.error;
    return "error" in result ? null : result.value;
  };
  const counted = RATE_KEYS.flatMap((key) => { const value = read(key, draft[key], ruleOf(key)); return value === null ? [] : [[key, value] as const]; });
  const features = draft.features.filter((entry) => !isBlank(entry)).map(({ id, name, amount }, index, all) => {
    const value = read(`${id}-amount`, amount, FEATURE_RATE);
    if (value === null) errors[`${id}-amount`] = FEATURE_RATE.message;
    if (name.trim() === "") errors[`${id}-name`] = "Name the feature.";
    else if (all.slice(0, index).some((other) => sameName(other.name, name))) errors[`${id}-name`] = "This feature is there already.";
    return { id, name: name.trim(), amount: value ?? 0 };
  });
  const rates: AdjustmentRates = { ...Object.fromEntries(counted), ...(features.length > 0 && { features }) };
  return { rates: Object.keys(rates).length === 0 ? undefined : rates, errors, isWrong: Object.keys(errors).length > 0 };
}

/** The home whose price the rates would use up, if there is one. */
export const usedUpBy = (valuation: Pick<Valuation, "comparables" | "property">, rates: AdjustmentRates | undefined): string | null =>
  withRates(valuation.comparables, valuation.property, rates).find((home) => home.kind === "sold" && adjustedPrice(home) <= 0)?.address ?? null;

function FeatureRows({ features, errors, onChange }: { features: readonly FeatureDraft[]; errors: ReadRates["errors"]; onChange: (features: FeatureDraft[]) => void }) {
  const addRef = useRef<HTMLDivElement>(null);
  const change = (id: string, part: Partial<FeatureDraft>) => onChange(features.map((entry) => (entry.id === id ? { ...entry, ...part } : entry)));
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1" style={{ ...BODY, fontWeight: 600 }}>Features</legend>
      <p style={MUTED}>One amount for each, such as a garage, a pool or a remodeled kitchen. You then say at each sale which home has it.</p>
      <p style={MUTED}>Use a feature for condition too, such as a new roof or an updated bathroom. Your data does not say what condition a home is in.</p>
      {features.map(({ id, name, amount }, index) => (
        <div key={id} className="grid md:grid-cols-[2fr_1fr_auto] gap-x-6 gap-y-3 items-start">
          <TextField label={`Feature ${index + 1}`} value={name} onChange={(next) => change(id, { name: next })} error={errors[`${id}-name`]} maxLength={MAX_FEATURE_LENGTH} />
          <TextField label="Amount ($)" value={amount} onChange={(next) => change(id, { amount: next })} error={errors[`${id}-amount`]} inputMode="decimal" />
          <div className="md:pt-7"><TextAction className="min-h-[44px]" onClick={() => { onChange(features.filter((entry) => entry.id !== id)); window.requestAnimationFrame(() => addRef.current?.querySelector("button")?.focus()); }}>Remove<span className="sr-only"> feature {index + 1}</span></TextAction></div>
        </div>
      ))}
      <div ref={addRef}><SecondaryButton size="md" disabled={features.length >= MAX_FEATURES} onClick={() => onChange([...features, { id: crypto.randomUUID(), name: "", amount: "" }])}>Add a feature</SecondaryButton></div>
      {features.length > 0 && <FairHousingNote />}
    </fieldset>
  );
}

function RatesForm({ valuation, onPatch, onClose }: { valuation: Valuation; onPatch: PatchValuation; onClose: () => void }) {
  const [draft, setDraft] = useState(() => draftOf(valuation.rates));
  const [isTakingOut, setIsTakingOut] = useState(true);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { rates, errors, isWrong } = readDraft(draft);
  const shown = hasTried ? errors : {};
  // Only for a rate that is new: what was kept beside an older one was kept on purpose.
  const topics = RATE_KEYS.filter((key) => rates?.[key] !== undefined && valuation.rates?.[key] === undefined);
  const twice = valuation.comparables.flatMap((home) => coveredByRate(home, valuation.property, topics).map((entry) => ({ home, entry })));

  const save = (): boolean => {
    setHasTried(true);
    const without = (current: Valuation) => current.comparables.map((home) => {
      const covered = isTakingOut ? coveredByRate(home, current.property, topics).map(({ id }) => id) : [];
      return covered.length === 0 ? home : { ...home, adjustments: home.adjustments.filter(({ id }) => !covered.includes(id)) };
    });
    const usedUp = isWrong ? null : usedUpBy({ comparables: without(valuation), property: valuation.property }, rates);
    const wrong = isWrong ? FIX_FIELDS
      : usedUp !== null ? `At these rates, nothing would be left of the price of ${usedUp}. Check the amounts.`
        : onPatch((current) => ({ rates, comparables: without(current) }), rates === undefined ? "Your rates are taken out." : "Your rates are applied to every sale.");
    setProblem(wrong);
    return wrong === null;
  };
  return (
    <StepForm isFocusedOnOpen submitLabel="Apply to every sale" skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={onClose} onBack={null} problem={problem}>
      <div className="grid md:grid-cols-3 gap-x-6 gap-y-5">
        {RATE_KEYS.map((key) => <TextField key={key} label={LABELS[key]} value={draft[key]} onChange={(next) => setDraft((current) => ({ ...current, [key]: next }))} error={shown[key]} hint={HINTS[key]} inputMode="decimal" />)}
      </div>
      <FeatureRows features={draft.features} errors={shown} onChange={(features) => setDraft((current) => ({ ...current, features }))} />
      {twice.length > 0 && (
        <div>
          <label className="flex min-h-[44px] items-start gap-3" style={BODY}>
            <input type="checkbox" checked={isTakingOut} onChange={(event) => setIsTakingOut(event.target.checked)} className="mt-0.5 shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
            Take out what you entered for the same thing, so nothing counts twice:
          </label>
          <ul className="mt-1 pl-8 list-disc" style={MUTED}>{twice.map(({ home, entry }) => <li key={`${home.id}-${entry.id}`}>{home.address}: {entry.reason}, {formatSignedCurrency(entry.amount)}</li>)}</ul>
        </div>
      )}
      <p style={MUTED}>Taking out a rate takes its amounts off every sale.</p>
    </StepForm>
  );
}

function Remarks({ remarks }: { remarks: readonly AdjustmentRemark[] }) {
  return (
    <Notice tone="warning" role="status" title="Look at these adjustments again">
      <ul className="flex flex-col gap-2 list-disc pl-5" style={BODY}>{remarks.map(({ id, text }) => <li key={id} className="break-words">{text}</li>)}</ul>
      <p className="mt-2" style={BODY}>Correct them, or keep them if you have a reason. Your client does not see this.</p>
    </Notice>
  );
}

/** What looks uneven, for the pages that show it. Nothing when the sales are treated alike. */
export function UnevenTreatment({ valuation }: { valuation: Valuation }) {
  const remarks = adjustmentRemarks(valuation);
  return remarks.length === 0 ? null : <Remarks remarks={remarks} />;
}

export default function RatesCard({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const { rates } = valuation;
  const close = () => {
    setIsOpen(false);
    window.requestAnimationFrame(() => boxRef.current?.focus());
  };
  return (
    <div ref={boxRef} tabIndex={-1} style={{ outline: "none" }}>
      <Card
        title="Your rates" titleId="adjustment-rates-title"
        description="Set an amount once, and every sale is adjusted by it in the same way."
        action={isOpen ? undefined : <SecondaryButton size="md" onClick={() => setIsOpen(true)}>{rates === undefined ? "Set your rates" : "Change your rates"}</SecondaryButton>}
      >
        {isOpen
          ? <RatesForm valuation={valuation} onPatch={onPatch} onClose={close} />
          : <p style={BODY}>{rates === undefined ? "No rates yet. You can also enter each amount by hand." : `${ratesText(rates)}.`}</p>}
      </Card>
    </div>
  );
}
