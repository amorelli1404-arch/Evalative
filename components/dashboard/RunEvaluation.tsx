"use client";

/**
 * components/dashboard/RunEvaluation.tsx
 *
 * The real evaluation workflow: pick a scenario, review/edit the inputs
 * the backend will actually use, submit to the real roi_engine.py-backed
 * endpoint, and show exactly what it returns. Nothing here is computed
 * client-side -- every verdict, number and card line comes straight from
 * POST /properties/{id}/evaluations (routes/evaluations.py), which also
 * writes the Decision Journal row this evaluation becomes. If that call
 * fails or the property isn't synced yet, this shows the real error
 * instead of a fabricated result.
 */

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY, KEY_DRIVER_LABEL, SENTIMENT_STYLE, TYPE, VERDICT_SENTIMENT } from "./theme";
import type { ScenarioType, Verdict } from "../../lib/types";
import { describeRequestError, runEvaluation, updateMortgageInfo, type EvaluationResponse } from "../../lib/api/client";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import { INPUT_STYLE, Eyebrow, Meter, NumberField, Panel, PrimaryButton, SectionHeader, SectionTitle } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const SCENARIO_OPTIONS: { value: ScenarioType; label: string; description: string }[] = [
  { value: "renovation_roi", label: "Renovation ROI", description: "Is a specific renovation worth it on this property?" },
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

export default function RunEvaluation({ onNavigate }: PanelProps) {
  const { getToken } = useAuth();
  const { assumptions, connectedProperty } = useAssumptions();

  const [scenarioType, setScenarioType] = useState<ScenarioType>("renovation_roi");
  const [renovationCategory, setRenovationCategory] = useState("minor_kitchen_remodel");
  const [renovationBudget, setRenovationBudget] = useState<number | "">("");
  const [monthlyRent, setMonthlyRent] = useState(assumptions.monthlyRent);
  const [holdingYears, setHoldingYears] = useState(assumptions.holdingYears);
  // Null until edited, when the saved mortgage is shown instead.
  const [editedBalance, setEditedBalance] = useState<number | null>(null);
  const [editedRate, setEditedRate] = useState<number | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<EvaluationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  /** A result belongs to the inputs it was run with, so changing one takes it off the screen. */
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    setResult(null);
    setError(null);
    set(value);
  };

  const savedBalance = connectedProperty.property?.estimated_mortgage_balance ?? 0;
  const savedRate = connectedProperty.property?.estimated_mortgage_rate ?? 0;
  const mortgageBalance = editedBalance ?? savedBalance;
  const mortgageRate = editedRate ?? savedRate;

  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId;

  if (!propertyId || !isSynced) {
    return (
      <div className="flex flex-col gap-8">
        <SectionHeader
          className="max-w-3xl"
          level="view"
          eyebrow="Real-data evaluation"
          title="Put one question to your property's own data."
          description={propertyId ? "Evaluations use a property's synced data, never sample numbers. This property has not finished syncing, so they open once it has." : "Evaluations use a connected property's synced data, never sample numbers. Connect one and it can answer any of these."}
        />
        <dl style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {SCENARIO_OPTIONS.map((option) => (
            <div key={option.value} className="grid sm:grid-cols-12 gap-x-8 gap-y-1 py-5" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
              <dt className="sm:col-span-4" style={{ ...TYPE.subTitle, fontSize: "1.125rem", color: COLORS.ink }}>{option.label}</dt>
              <dd className="sm:col-span-8" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{option.description}</dd>
            </div>
          ))}
        </dl>
        <div className="no-print">
          <PrimaryButton onClick={() => onNavigate("properties")}>{propertyId ? "See sync status" : "Connect a property"}</PrimaryButton>
        </div>
      </div>
    );
  }

  const runWithInput = async (input: Parameters<typeof runEvaluation>[2]) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const isMortgageEdited = mortgageBalance !== savedBalance || mortgageRate !== savedRate;
      if (input.scenario_type === "refinance" && isMortgageEdited) {
        await updateMortgageInfo(getToken, propertyId, { estimated_mortgage_balance: mortgageBalance, estimated_mortgage_rate: mortgageRate });
        connectedProperty.retryLoad();
      }
      setResult(await runEvaluation(getToken, propertyId, input));
    } catch (err) {
      setError(describeRequestError(err));
      setResult(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scenarioType === "renovation_roi") {
      void runWithInput({
        scenario_type: "renovation_roi",
        renovation_category: renovationCategory,
        renovation_budget_override: renovationBudget === "" ? undefined : renovationBudget,
      });
    } else if (scenarioType === "refinance") {
      if ((mortgageBalance > 0) !== (mortgageRate > 0)) {
        setError("Enter both the mortgage balance and its rate.");
        return;
      }
      void runWithInput({ scenario_type: "refinance" });
    } else {
      void runWithInput({
        scenario_type: scenarioType,
        assumed_monthly_rent_override: monthlyRent,
        holding_period_years_override: Math.max(1, Math.round(holdingYears)),
      });
    }
  };

  const needsMortgageInfo = result?.verdict === "insufficient_data" && result.key_driver === "missing_current_mortgage_data";

  const inputClass = "w-full px-3 py-2 text-sm border";
  const inputStyle = { ...INPUT_STYLE, fontFamily: FONT_FAMILY.body };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SectionHeader
          className="mb-8 max-w-3xl"
          level="view"
          eyebrow="Real-data evaluation"
          title="Put one question to your property's own data."
          description="Runs on your connected property's synced data. Every result is saved to your Decision Journal."
        />

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <Eyebrow className="mb-2">What do you want to know?</Eyebrow>
            <div role="group" aria-label="What do you want to know?" className="grid sm:grid-cols-2 gap-2">
              {SCENARIO_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  aria-pressed={scenarioType === opt.value}
                  onClick={() => edit(setScenarioType)(opt.value)}
                  className="text-left border p-3"
                  style={{
                    borderColor: scenarioType === opt.value ? COLORS.accent : COLORS.hairline,
                    backgroundColor: scenarioType === opt.value ? COLORS.accentSoft : COLORS.raised,
                  }}
                >
                  <span className="block text-sm font-medium" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                    {opt.label}
                  </span>
                  <span className="block text-[13px] mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                    {opt.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {scenarioType === "renovation_roi" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[13px] block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  Renovation
                </span>
                <select
                  value={renovationCategory}
                  onChange={(e) => edit(setRenovationCategory)(e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                >
                  {RENOVATION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField
                label="Your budget ($, optional — leave 0 to use a regional cost estimate)"
                value={renovationBudget === "" ? 0 : renovationBudget}
                emptyValue={0}
                step={500}
                min={0}
                onChange={(v) => edit(setRenovationBudget)(v === 0 ? "" : v)}
              />
            </div>
          )}

          {(scenarioType === "sell_vs_rent" || scenarioType === "rent_vs_buy") && (
            <div className="grid sm:grid-cols-2 gap-3">
              <NumberField label="Assumed market rent ($/mo)" value={monthlyRent} step={50} min={0} onChange={edit(setMonthlyRent)} />
              <NumberField label="Holding period (years)" value={holdingYears} step={1} min={1} max={40} onChange={edit(setHoldingYears)} />
            </div>
          )}

          {scenarioType === "refinance" && (
            <div>
              <div className="grid sm:grid-cols-2 gap-3 mb-3">
                <NumberField label="Current mortgage balance ($)" value={mortgageBalance} emptyValue={0} step={1000} min={0} onChange={edit(setEditedBalance)} />
                <NumberField label="Current mortgage rate (%)" value={mortgageRate} emptyValue={0} step={0.1} min={0} max={25} onChange={edit(setEditedRate)} />
              </div>
              <p className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Compared with today&apos;s 30-year fixed rate. Your mortgage is saved with this property when you run it.
              </p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 text-sm font-medium disabled:opacity-60"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.accent, color: COLORS.canvas }}
            >
              {isSubmitting ? "Calculating…" : "Run real evaluation"}
            </button>
            {error && (
              <span role="alert" className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
                {error}
              </span>
            )}
          </div>
        </form>
      </div>

      {result && (
        <div ref={resultRef} tabIndex={-1} role="region" aria-label="Result" style={{ outline: "none" }}>
          <SectionTitle>Result</SectionTitle>
          <Panel tone="accent">
            <Eyebrow>{result.card.verdict_line}</Eyebrow>
            <span
              className="text-2xl block mb-2"
              style={{ fontFamily: FONT_FAMILY.mono, color: SENTIMENT_STYLE[VERDICT_SENTIMENT[result.verdict as Verdict] ?? "neutral"].fg }}
            >
              {result.card.number_line}
            </span>
            <p className="text-sm leading-relaxed mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {result.card.reason_text}
            </p>
            <p className="text-[13px] mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Why: {KEY_DRIVER_LABEL[result.key_driver] ?? result.key_driver}
            </p>
            <p className="text-sm font-medium mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              Next step: {result.card.next_step}
            </p>

            {needsMortgageInfo && (
              <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                Enter your current mortgage balance and rate above, then run it again.
              </p>
            )}

            <div className="flex items-center gap-3 mb-2">
              <span className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Confidence
              </span>
              <div className="flex-1 max-w-[160px]">
                <Meter percent={Number(result.confidence_score) * 100} thin />
              </div>
              <span className="text-[13px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {Math.round(Number(result.confidence_score) * 100)}%
              </span>
            </div>
            <p className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Data as of {result.data_freshness_days} day{result.data_freshness_days === 1 ? "" : "s"} ago · calculation v
              {result.calculation_version} · saved to your Decision Journal (evaluation {result.evaluation_id.slice(0, 8)})
            </p>
            <button
              onClick={() => onNavigate("export")}
              className="no-print text-[13px] underline mt-3 mb-4 block"
              style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
            >
              Go to Reports to download your Decision Journal →
            </button>
            <DisclaimerBanner variant="compact" onDark />
          </Panel>
        </div>
      )}
    </div>
  );
}
