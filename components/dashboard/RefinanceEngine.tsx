"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { ApiError, runEvaluation, updateMortgageInfo, type EvaluationResponse } from "../../lib/api/client";

type Props = {
  propertyId: string;
  // Self-reported values already on file for this property (null until
  // the user has entered them here at least once) -- core/roi_engine.py's
  // calculate_refinance() has no other source for current mortgage facts;
  // it always returns INSUFFICIENT_DATA until these are set.
  estimatedMortgageBalance: number | null;
  estimatedMortgageRate: number | null;
};

export default function RefinanceEngine({ propertyId, estimatedMortgageBalance, estimatedMortgageRate }: Props) {
  const { getToken } = useAuth();
  const [balanceInput, setBalanceInput] = useState(estimatedMortgageBalance ?? 0);
  const [rateInput, setRateInput] = useState(estimatedMortgageRate ?? 0);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResponse | null>(null);

  const isValid = balanceInput > 0 && rateInput > 0 && rateInput <= 25;

  const handleRunEvaluation = async () => {
    if (!isValid) return;
    setIsRunning(true);
    setError(null);
    try {
      await updateMortgageInfo(getToken, propertyId, {
        estimated_mortgage_balance: balanceInput,
        estimated_mortgage_rate: rateInput,
      });
      const evaluation = await runEvaluation(getToken, propertyId, { scenario_type: "refinance" });
      setResult(evaluation);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Could not run the refinance evaluation. Please try again.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div>
      <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Refinance evaluation
      </h3>
      <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Tells you whether today's rates make refinancing worth the closing costs, based on your current loan and
        this property's real market data.
      </p>

      <div
        className="rounded-sm border p-4 mb-6"
        style={{ borderColor: COLORS.hairline, backgroundColor: COLORS.goldSoft }}
      >
        <p className="text-xs leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          <strong>Self-reported, not verified.</strong> We don't have access to your actual loan servicer, so these
          numbers are whatever you enter below -- not pulled from or checked against any third party.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Current mortgage balance ($)
          </span>
          <input
            type="number"
            step={1000}
            value={balanceInput}
            onChange={(e) => setBalanceInput(parseFloat(e.target.value) || 0)}
            className="w-full px-2 py-1.5 text-sm rounded-sm border"
            style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.mono }}
          />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Current interest rate (%)
          </span>
          <input
            type="number"
            step={0.125}
            value={rateInput}
            onChange={(e) => setRateInput(parseFloat(e.target.value) || 0)}
            className="w-full px-2 py-1.5 text-sm rounded-sm border"
            style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.mono }}
          />
        </label>
      </div>

      <button
        onClick={handleRunEvaluation}
        disabled={!isValid || isRunning}
        className="px-4 py-2 text-sm rounded-sm mb-4"
        style={{
          fontFamily: FONT_FAMILY.body,
          backgroundColor: isValid && !isRunning ? COLORS.ink : COLORS.hairline,
          color: isValid && !isRunning ? "#fff" : COLORS.inkMuted,
        }}
      >
        {isRunning ? "Running..." : "Save & run real evaluation"}
      </button>

      {error && (
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{error}</p>
      )}

      {result && (
        <div className="rounded-sm p-5" style={{ backgroundColor: COLORS.mossSoft }}>
          <div className="text-[10px] uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
            Real evaluation -- backend engine, today's real mortgage rate
          </div>
          <div className="text-base mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
            {result.card.verdict_line}
          </div>
          <p className="text-sm mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
            {result.card.number_line}
          </p>
          <p className="text-sm leading-relaxed mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            {result.card.reason_text}
          </p>
          <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {result.card.next_step}
          </p>
        </div>
      )}
    </div>
  );
}
