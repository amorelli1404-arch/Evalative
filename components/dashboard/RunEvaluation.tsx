"use client";

/**
 * components/dashboard/RunEvaluation.tsx
 *
 * The real evaluation workflow: pick a scenario, review/edit the inputs
 * the backend will actually use, submit to the real roi_engine.py-backed
 * endpoint, and show exactly what it returns. Nothing here is computed
 * client-side: every verdict, number and card line comes straight from
 * POST /properties/{id}/evaluations (routes/evaluations.py), which also
 * writes the Decision Journal row this evaluation becomes. If that call
 * fails or the property isn't synced yet, this shows the real error
 * instead of a fabricated result.
 */

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY, KEY_DRIVER_LABEL, SENTIMENT_STYLE, VERDICT_SENTIMENT } from "./theme";
import type { ScenarioType, Verdict } from "../../lib/types";
import { runEvaluation, updateMortgageInfo, type EvaluationResponse } from "../../lib/api/client";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { useAssumptions } from "./AssumptionsContext";
import {
  CONNECT_LABEL, Eyebrow, Figure, HAS_DATA_SERVICE, Meter, NothingYet, NumberField, Panel, PrimaryButton, SectionTitle, SelectField, SourceNote,
  Text, TextAction, ViewHeader, explainFailure, goToConnectForm,
} from "./ui";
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
  return explainFailure(err, "Something went wrong running that evaluation.");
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

  const header = (
    <ViewHeader title={HAS_DATA_SERVICE ? "Evaluate your own property" : "Evaluating your own property is planned"}>
      {HAS_DATA_SERVICE
        ? "Runs the formulas on your connected property's synced data. Every result here is saved to your Decision Journal."
        : "Once this workspace can look up addresses, the formulas will run here on your connected property, and each result will be saved. None of that works yet."}
    </ViewHeader>
  );

  if (!propertyId || !isSynced) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <NothingYet action={CONNECT_LABEL} onAction={() => goToConnectForm(onNavigate)}>
          {HAS_DATA_SERVICE
            ? "Connect and sync a property first. These evaluations run on your property's synced data, not on sample numbers."
            : "This needs a connected property, and this version can't look one up. The other views run on the sample property."}
        </NothingYet>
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

  return (
    <div className="flex flex-col gap-10">
      {header}

      <form onSubmit={handleSubmit} className="flex flex-col gap-7">
        <div role="group" aria-labelledby="evaluation-question">
          <SectionTitle id="evaluation-question">What do you want to know?</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {SCENARIO_OPTIONS.map((opt) => (
              <button
                type="button"
                key={opt.value}
                onClick={() => {
                  setScenarioType(opt.value);
                  setResult(null);
                  setError(null);
                }}
                aria-pressed={scenarioType === opt.value}
                className="ws-option"
                data-active={scenarioType === opt.value ? "" : undefined}
              >
                <span className="block text-base font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{opt.label}</span>
                <span className="mt-1 block text-sm leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{opt.description}</span>
              </button>
            ))}
          </div>
        </div>

        {scenarioType === "renovation_roi" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Renovation" value={renovationCategory} options={RENOVATION_CATEGORIES} onChange={setRenovationCategory} />
            <NumberField
              label="Your budget ($, optional: leave 0 to use a regional cost estimate)"
              value={renovationBudget === "" ? 0 : renovationBudget}
              step={500}
              min={0}
              onChange={(v) => setRenovationBudget(v === 0 ? "" : v)}
            />
          </div>
        )}

        {(scenarioType === "sell_vs_rent" || scenarioType === "rent_vs_buy") && (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Assumed market rent ($/mo)" value={monthlyRent} step={50} min={0} onChange={setMonthlyRent} />
            <NumberField label="Holding period (years)" value={holdingYears} step={1} min={1} onChange={setHoldingYears} />
          </div>
        )}

        {scenarioType === "refinance" && (
          <Text>
            Uses your current mortgage balance and rate if you&apos;ve entered them, and today&apos;s real 30-year
            fixed rate for your market. If you haven&apos;t entered your current mortgage yet, you&apos;ll be asked
            for it after submitting.
          </Text>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <PrimaryButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Calculating…" : "Run real evaluation"}
          </PrimaryButton>
          {error && (
            <span role="alert" className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
              {error}
            </span>
          )}
        </div>
      </form>

      {result && (
        <section aria-label="Result" role="status">
          <SectionTitle>Result</SectionTitle>
          <Panel tone="gold">
            <Eyebrow className="mb-1">{result.card.verdict_line}</Eyebrow>
            <Figure color={SENTIMENT_STYLE[VERDICT_SENTIMENT[result.verdict as Verdict] ?? "neutral"].fg}>{result.card.number_line}</Figure>
            <Text tone="ink" className="mt-3">{result.card.reason_text}</Text>
            <Text className="mt-1">Why: {KEY_DRIVER_LABEL[result.key_driver] ?? result.key_driver.replace(/_/g, " ")}</Text>
            <p className="mt-4 text-[15px] font-semibold leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              Next step: {result.card.next_step}
            </p>

            {needsMortgageInfo && (
              <div className="mt-6 rounded p-4 sm:p-5" style={{ backgroundColor: COLORS.canvas }}>
                <Eyebrow className="mb-3">Add your current mortgage to evaluate refinancing</Eyebrow>
                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                  <NumberField
                    label="Current mortgage balance ($)"
                    value={mortgageBalance === "" ? 0 : mortgageBalance}
                    step={1000}
                    min={0}
                    onChange={(v) => setMortgageBalance(v === 0 ? "" : v)}
                  />
                  <NumberField
                    label="Current mortgage rate (%)"
                    value={mortgageRate === "" ? 0 : mortgageRate}
                    step={0.1}
                    min={0}
                    onChange={(v) => setMortgageRate(v === 0 ? "" : v)}
                  />
                </div>
                <PrimaryButton onClick={handleSaveMortgageAndRetry} disabled={isSavingMortgage || mortgageBalance === "" || mortgageRate === ""}>
                  {isSavingMortgage ? "Saving…" : "Save and re-run"}
                </PrimaryButton>
              </div>
            )}

            <div className="mb-3 mt-6 flex max-w-sm items-center gap-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <span>Confidence</span>
              <div className="flex-1">
                <Meter percent={Number(result.confidence_score) * 100} thin color={COLORS.ink} />
              </div>
              <span className="font-semibold" style={{ color: COLORS.ink }}>{Math.round(Number(result.confidence_score) * 100)}%</span>
            </div>
            <SourceNote>
              Data as of {result.data_freshness_days} day{result.data_freshness_days === 1 ? "" : "s"} ago, calculation v
              {result.calculation_version}. Saved to your Decision Journal (evaluation {result.evaluation_id.slice(0, 8)}).
            </SourceNote>
            <TextAction onClick={() => onNavigate("export")} className="no-print mb-3 mt-3">Download your Decision Journal as a PDF</TextAction>
            <DisclaimerBanner variant="compact" onDark />
          </Panel>
        </section>
      )}
    </div>
  );
}
