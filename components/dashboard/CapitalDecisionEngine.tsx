"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { calculateRentVsBuy, calculateSellVsRent, type CapitalDecisionInputs } from "../../lib/premiumTypes";
import { ApiError, runEvaluation, type EvaluationResponse } from "../../lib/api/client";

type Props = {
  propertyId: string;
  // Real AVM-estimated value for this property, used to seed the home
  // value field -- never a fabricated placeholder. null when no estimate
  // is available yet; the user can still enter their own number below.
  estimatedValue: number | null;
};

type ScenarioKey = "rent_vs_buy" | "sell_vs_rent";

export default function CapitalDecisionEngine({ propertyId, estimatedValue }: Props) {
  const { getToken } = useAuth();
  const [inputs, setInputs] = useState<CapitalDecisionInputs>({
    homeValue: estimatedValue ?? 0,
    monthlyRent: 2400,
    monthlyOwnCost: 2850,
    annualAppreciationPercent: 4.2,
    holdingYears: 7,
    sellingCostPercent: 7,
  });

  // The real evaluation endpoint (routes/evaluations.py) always uses the
  // property's actual synced AVM value, mortgage rate, and local
  // appreciation server-side -- it has no "home value" override. Only the
  // rent assumption and holding period are real user-adjustable inputs,
  // which is why this state is keyed separately from the quick-estimate
  // `inputs` above rather than reusing homeValue/monthlyOwnCost/etc.
  const [realResults, setRealResults] = useState<Partial<Record<ScenarioKey, EvaluationResponse>>>({});
  const [loadingScenario, setLoadingScenario] = useState<ScenarioKey | null>(null);
  const [realError, setRealError] = useState<string | null>(null);

  const rentVsBuy = calculateRentVsBuy(inputs);
  const sellVsRent = calculateSellVsRent(inputs);

  const update = <K extends keyof CapitalDecisionInputs>(key: K, value: number) => setInputs((prev) => ({ ...prev, [key]: value }));

  const handleRunRealEvaluation = async (scenarioType: ScenarioKey) => {
    setLoadingScenario(scenarioType);
    setRealError(null);
    try {
      const result = await runEvaluation(getToken, propertyId, {
        scenario_type: scenarioType,
        assumed_monthly_rent_override: inputs.monthlyRent,
        holding_period_years_override: inputs.holdingYears,
      });
      setRealResults((prev) => ({ ...prev, [scenarioType]: result }));
    } catch (err: unknown) {
      setRealError(err instanceof ApiError ? err.message : "Could not run the real evaluation. Please try again.");
    } finally {
      setLoadingScenario(null);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm" style={{ backgroundColor: COLORS.goldSoft, color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.06em" }}>
          Max exclusive
        </span>
      </div>
      <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Automated Capital Decision Engine
      </h3>
      <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Confidence-scored recommendations across both major capital decisions, from one shared set of assumptions.
      </p>

      <h4 className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
        Quick estimate -- your own numbers
      </h4>
      <p className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        A free, instant calculator using whatever you type below. It does not use your property's real synced data --
        for that, use "Run real evaluation" under each card.
      </p>
      {estimatedValue === null && (
        <p className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          No estimated value is available for this property yet -- enter a home value below to run this quick estimate.
        </p>
      )}

      <div className="grid md:grid-cols-2 gap-4 mb-8">
        {[
          { key: "homeValue" as const, label: "Home value ($)", step: 5000 },
          { key: "monthlyRent" as const, label: "Monthly rent ($)", step: 50 },
          { key: "monthlyOwnCost" as const, label: "Monthly own cost ($)", step: 50 },
          { key: "annualAppreciationPercent" as const, label: "Annual appreciation (%)", step: 0.1 },
          { key: "holdingYears" as const, label: "Holding period (years)", step: 1 },
          { key: "sellingCostPercent" as const, label: "Selling costs (%)", step: 0.5 },
        ].map((field) => (
          <label key={field.key} className="block">
            <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{field.label}</span>
            <input
              type="number" step={field.step} value={inputs[field.key]}
              onChange={(e) => update(field.key, parseFloat(e.target.value) || 0)}
              className="w-full px-2 py-1.5 text-sm rounded-sm border"
              style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.mono }}
            />
          </label>
        ))}
      </div>

      {realError && (
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{realError}</p>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {(
          [
            { title: "Rent vs. Buy", result: rentVsBuy, scenarioType: "rent_vs_buy" as const },
            { title: "Sell vs. Rent", result: sellVsRent, scenarioType: "sell_vs_rent" as const },
          ]
        ).map(({ title, result, scenarioType }) => {
          const realResult = realResults[scenarioType];
          return (
            <div key={title} className="rounded-sm border p-5" style={{ borderColor: COLORS.hairline }}>
              <div className="text-xs uppercase tracking-wide mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
                {title}
              </div>
              <div className="text-2xl mb-2" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.moss }}>
                {result.recommendedAction}
              </div>
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: COLORS.hairline }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${result.confidenceScore}%`, backgroundColor: COLORS.gold }} />
                </div>
                <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{result.confidenceScore}%</span>
              </div>
              <p className="text-sm leading-relaxed mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                {result.reasoning}
              </p>

              <div className="h-px my-4" style={{ backgroundColor: COLORS.hairline }} />

              <button
                onClick={() => handleRunRealEvaluation(scenarioType)}
                disabled={loadingScenario === scenarioType}
                className="w-full px-3 py-2 text-xs rounded-sm mb-3"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  backgroundColor: COLORS.ink,
                  color: "#fff",
                  opacity: loadingScenario === scenarioType ? 0.6 : 1,
                }}
              >
                {loadingScenario === scenarioType ? "Running real evaluation..." : "Run real evaluation"}
              </button>

              {realResult && (
                <div className="rounded-sm p-4" style={{ backgroundColor: COLORS.mossSoft }}>
                  <div className="text-[10px] uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
                    Real evaluation -- backend engine, your property's real data
                  </div>
                  <div className="text-base mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
                    {realResult.card.verdict_line}
                  </div>
                  <p className="text-sm mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                    {realResult.card.number_line}
                  </p>
                  <p className="text-sm leading-relaxed mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                    {realResult.card.reason_text}
                  </p>
                  <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                    {realResult.card.next_step}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
