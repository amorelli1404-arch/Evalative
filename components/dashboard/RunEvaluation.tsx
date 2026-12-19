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

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY, KEY_DRIVER_LABEL, SENTIMENT_STYLE, VERDICT_SENTIMENT } from "./theme";
import type { ScenarioType, Verdict } from "../../lib/types";
import { ApiError, runEvaluation, updateMortgageInfo, type EvaluationResponse } from "../../lib/api/client";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Meter, NumberField, Panel, SectionTitle } from "./ui";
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

function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong running that evaluation.";
}

export default function RunEvaluation({ onNavigate }: PanelProps) {
  const { getToken } = useAuth();
  const { assumptions, connectedProperty } = useAssumptions();

  const [scenarioType, setScenarioType] = useState<ScenarioType>("renovation_roi");
  const [renovationCategory, setRenovationCategory] = useState("minor_kitchen_remodel");
  const [renovationBudget, setRenovationBudget] = useState<number | "">("");
  const [monthlyRent, setMonthlyRent] = useState(assumptions.monthlyRent);
  const [holdingYears, setHoldingYears] = useState(assumptions.holdingYears);
  const [mortgageBalance, setMortgageBalance] = useState<number | "">("");
  const [mortgageRate, setMortgageRate] = useState<number | "">("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingMortgage, setIsSavingMortgage] = useState(false);
  const [result, setResult] = useState<EvaluationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId;

  if (!propertyId || !isSynced) {
    return (
      <div className="flex flex-col gap-4">
        <SectionTitle>Run a real evaluation</SectionTitle>
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            Connect and sync a real property first — real evaluations run against your actual synced property data,
            not sample numbers.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("properties")}
            className="mt-3 text-xs underline"
            style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
          >
            Connect a property
          </button>
        </Panel>
      </div>
    );
  }

  const runWithInput = async (input: Parameters<typeof runEvaluation>[2]) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await runEvaluation(getToken, propertyId, input);
      setResult(response);
    } catch (err) {
      setError(getErrorMessage(err));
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
      void runWithInput({ scenario_type: "refinance" });
    } else {
      void runWithInput({
        scenario_type: scenarioType,
        assumed_monthly_rent_override: monthlyRent,
        holding_period_years_override: holdingYears,
      });
    }
  };

  const needsMortgageInfo = result?.verdict === "insufficient_data" && result.key_driver === "missing_current_mortgage_data";

  const handleSaveMortgageAndRetry = async () => {
    if (mortgageBalance === "" || mortgageRate === "") return;
    setIsSavingMortgage(true);
    setError(null);
    try {
      await updateMortgageInfo(getToken, propertyId, {
        estimated_mortgage_balance: mortgageBalance,
        estimated_mortgage_rate: mortgageRate,
      });
      await runWithInput({ scenario_type: "refinance" });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSavingMortgage(false);
    }
  };

  const inputClass = "w-full px-3 py-2 text-sm rounded-sm border";
  const inputStyle = { borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SectionTitle className="mb-1">Run a real evaluation</SectionTitle>
        <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Submits to the same calculation engine every other evaluation on this platform uses, against your
          connected property&apos;s real synced data. Every result here is saved to your Decision Journal.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <Eyebrow className="mb-2">What do you want to know?</Eyebrow>
            <div className="grid sm:grid-cols-2 gap-2">
              {SCENARIO_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => {
                    setScenarioType(opt.value);
                    setResult(null);
                    setError(null);
                  }}
                  className="text-left rounded-sm border p-3"
                  style={{
                    borderColor: scenarioType === opt.value ? COLORS.gold : COLORS.hairline,
                    backgroundColor: scenarioType === opt.value ? COLORS.goldSoft : COLORS.raised,
                  }}
                >
                  <span className="block text-sm font-medium" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                    {opt.label}
                  </span>
                  <span className="block text-xs mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                    {opt.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {scenarioType === "renovation_roi" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  Renovation
                </span>
                <select
                  value={renovationCategory}
                  onChange={(e) => setRenovationCategory(e.target.value)}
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
                onChange={(v) => setRenovationBudget(v === 0 ? "" : v)}
              />
            </div>
          )}

          {(scenarioType === "sell_vs_rent" || scenarioType === "rent_vs_buy") && (
            <div className="grid sm:grid-cols-2 gap-3">
              <NumberField label="Assumed market rent ($/mo)" value={monthlyRent} step={50} min={0} onChange={setMonthlyRent} />
              <NumberField label="Holding period (years)" value={holdingYears} step={1} min={1} onChange={setHoldingYears} />
            </div>
          )}

          {scenarioType === "refinance" && (
            <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Uses your current mortgage balance and rate if you&apos;ve entered them, and today&apos;s real 30-year
              fixed rate for your market. If you haven&apos;t entered your current mortgage yet, you&apos;ll be asked
              for it after submitting.
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 rounded-sm text-sm font-medium disabled:opacity-60"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
            >
              {isSubmitting ? "Calculating…" : "Run real evaluation"}
            </button>
            {error && (
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
                {error}
              </span>
            )}
          </div>
        </form>
      </div>

      {result && (
        <div>
          <SectionTitle>Result</SectionTitle>
          <Panel tone="gold">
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
            <p className="text-xs mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Why: {KEY_DRIVER_LABEL[result.key_driver] ?? result.key_driver}
            </p>
            <p className="text-sm font-medium mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              Next step: {result.card.next_step}
            </p>

            {needsMortgageInfo && (
              <div className="rounded-sm border p-4 mb-4" style={{ borderColor: COLORS.hairline, backgroundColor: COLORS.raised }}>
                <Eyebrow className="mb-2">Add your current mortgage to evaluate refinancing</Eyebrow>
                <div className="grid sm:grid-cols-2 gap-3 mb-3">
                  <NumberField
                    label="Current mortgage balance ($)"
                    value={mortgageBalance === "" ? 0 : mortgageBalance}
                    emptyValue={0}
                    step={1000}
                    min={0}
                    onChange={(v) => setMortgageBalance(v === 0 ? "" : v)}
                  />
                  <NumberField
                    label="Current mortgage rate (%)"
                    value={mortgageRate === "" ? 0 : mortgageRate}
                    emptyValue={0}
                    step={0.1}
                    min={0}
                    onChange={(v) => setMortgageRate(v === 0 ? "" : v)}
                  />
                </div>
                <button
                  onClick={handleSaveMortgageAndRetry}
                  disabled={isSavingMortgage || mortgageBalance === "" || mortgageRate === ""}
                  className="px-4 py-2 rounded-sm text-xs font-medium disabled:opacity-60"
                  style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
                >
                  {isSavingMortgage ? "Saving…" : "Save and re-run"}
                </button>
              </div>
            )}

            <div className="flex items-center gap-3 mb-2">
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Confidence
              </span>
              <div className="flex-1 max-w-[160px]">
                <Meter percent={Number(result.confidence_score) * 100} thin />
              </div>
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {Math.round(Number(result.confidence_score) * 100)}%
              </span>
            </div>
            <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Data as of {result.data_freshness_days} day{result.data_freshness_days === 1 ? "" : "s"} ago · calculation v
              {result.calculation_version} · saved to your Decision Journal (evaluation {result.evaluation_id.slice(0, 8)})
            </p>
            <button
              onClick={() => onNavigate("export")}
              className="no-print text-xs underline mt-3 mb-4 block"
              style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
            >
              Download your Decision Journal as a PDF →
            </button>
            <DisclaimerBanner variant="compact" onDark />
          </Panel>
        </div>
      )}
    </div>
  );
}
