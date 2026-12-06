"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { calculateDynamicRenovationROI, NATIONAL_ROI_BY_PROJECT, type ProjectType } from "../../lib/premiumTypes";
import { ApiError, runEvaluation, type EvaluationResponse } from "../../lib/api/client";

const PROJECT_TYPES: ProjectType[] = ["kitchen", "bathroom", "addition", "curb_appeal"];

// Same category-taxonomy gap as FinancialROIModeling.tsx: core/roi_engine.py
// has no concept of a material/labor cost *trend* at all (no override for
// it exists in RunEvaluationBody) -- this whole component is a client-side
// what-if model layered on top of the national baseline, with no real-engine
// equivalent to run instead. The one thing that IS comparable is the
// engine's real, server-computed baseline for the same category (ignoring
// the trend sliders entirely), offered here only for bathroom/kitchen for
// the same honest-mapping reason as FinancialROIModeling.
const REAL_RENOVATION_CATEGORIES: Partial<Record<ProjectType, { value: string; label: string }[]>> = {
  bathroom: [{ value: "bathroom_remodel", label: "Bathroom remodel" }],
  kitchen: [
    { value: "minor_kitchen_remodel", label: "Minor remodel" },
    { value: "major_kitchen_remodel", label: "Major remodel" },
  ],
};

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

type Props = {
  propertyId: string;
};

export default function DynamicRenovationEngine({ propertyId }: Props) {
  const { getToken } = useAuth();
  const [selectedType, setSelectedType] = useState<ProjectType>("kitchen");
  const [materialTrend, setMaterialTrend] = useState(2.5);
  const [laborTrend, setLaborTrend] = useState(1.2);
  const [realResults, setRealResults] = useState<Record<string, EvaluationResponse>>({});
  const [loadingCategory, setLoadingCategory] = useState<string | null>(null);
  const [realError, setRealError] = useState<string | null>(null);

  const result = calculateDynamicRenovationROI(selectedType, materialTrend, laborTrend);
  const base = NATIONAL_ROI_BY_PROJECT[selectedType];
  const realCategories = REAL_RENOVATION_CATEGORIES[selectedType];

  const handleRunRealEvaluation = async (category: string) => {
    setLoadingCategory(category);
    setRealError(null);
    try {
      const evaluation = await runEvaluation(getToken, propertyId, {
        scenario_type: "renovation_roi",
        renovation_category: category,
      });
      setRealResults((prev) => ({ ...prev, [category]: evaluation }));
    } catch (err: unknown) {
      setRealError(err instanceof ApiError ? err.message : "Could not run the real evaluation. Please try again.");
    } finally {
      setLoadingCategory(null);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span
          className="text-[10px] uppercase tracking-wide px-2 py-1 rounded-sm"
          style={{ backgroundColor: COLORS.goldSoft, color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.06em" }}
        >
          Max exclusive
        </span>
      </div>
      <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Dynamic Renovation ROI Engine
      </h3>
      <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Model how rising or falling material and labor costs would change your recoup rate. Set the trends yourself below
        — these are what-if inputs, not a live cost-index feed.
      </p>

      <div className="flex gap-2 mb-6 flex-wrap">
        {PROJECT_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => setSelectedType(type)}
            className="px-3 py-1.5 text-xs rounded-sm border"
            style={{
              fontFamily: FONT_FAMILY.body,
              borderColor: selectedType === type ? COLORS.gold : COLORS.hairline,
              backgroundColor: selectedType === type ? COLORS.goldSoft : "white",
              color: COLORS.ink,
            }}
          >
            {NATIONAL_ROI_BY_PROJECT[type].label}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <div className="mb-5">
            <div className="flex justify-between mb-1">
              <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Assumed material cost trend (your input)</span>
              <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{materialTrend >= 0 ? "+" : ""}{materialTrend}%</span>
            </div>
            <input type="range" min={-8} max={8} step={0.5} value={materialTrend} onChange={(e) => setMaterialTrend(parseFloat(e.target.value))} className="w-full" style={{ accentColor: COLORS.gold }} />
          </div>
          <div className="mb-5">
            <div className="flex justify-between mb-1">
              <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Assumed labor cost trend (your input)</span>
              <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{laborTrend >= 0 ? "+" : ""}{laborTrend}%</span>
            </div>
            <input type="range" min={-8} max={8} step={0.5} value={laborTrend} onChange={(e) => setLaborTrend(parseFloat(e.target.value))} className="w-full" style={{ accentColor: COLORS.gold }} />
          </div>
          <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            National baseline recoup rate for this project: {Math.round(base.recoupRate * 100)}%
          </p>
        </div>

        <div className="rounded-sm p-5" style={{ backgroundColor: COLORS.goldSoft }}>
          <div className="flex justify-between mb-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <span>Adjusted recoup rate</span>
            <span style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600 }}>{Math.round(result.adjustedRecoupRate * 100)}%</span>
          </div>
          <div className="flex justify-between mb-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <span>Current cost estimate</span>
            <span style={{ fontFamily: FONT_FAMILY.mono }}>{formatCurrency(result.costEstimate)}</span>
          </div>
          <div className="flex justify-between text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            <span>Adjusted value added</span>
            <span style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600 }}>{formatCurrency(result.adjustedValueAdded)}</span>
          </div>
        </div>
      </div>

      {realCategories && (
        <div className="mt-8 pt-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <h4 className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
            Compare against the real engine
          </h4>
          <p className="text-xs mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            The backend engine has no cost-trend input, so it can't model the sliders above -- this runs its real,
            server-computed baseline for this property and category instead.
          </p>
          <div className="flex gap-2 flex-wrap mb-3">
            {realCategories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => handleRunRealEvaluation(cat.value)}
                disabled={loadingCategory === cat.value}
                className="px-3 py-1.5 text-xs rounded-sm"
                style={{
                  fontFamily: FONT_FAMILY.body,
                  backgroundColor: COLORS.ink,
                  color: "#fff",
                  opacity: loadingCategory === cat.value ? 0.6 : 1,
                }}
              >
                {loadingCategory === cat.value ? "Running..." : `Real evaluation: ${cat.label}`}
              </button>
            ))}
          </div>
          {realCategories.map((cat) => {
            const realResult = realResults[cat.value];
            if (!realResult) return null;
            return (
              <div key={cat.value} className="rounded-sm p-4 mb-2" style={{ backgroundColor: COLORS.mossSoft }}>
                <div className="text-[9px] uppercase tracking-wide mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
                  {cat.label} -- real data
                </div>
                <div className="text-sm mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
                  {realResult.card.verdict_line}
                </div>
                <p className="text-xs mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                  {realResult.card.number_line}
                </p>
                <p className="text-xs leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  {realResult.card.reason_text}
                </p>
              </div>
            );
          })}
          {realError && (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{realError}</p>
          )}
        </div>
      )}
    </div>
  );
}
