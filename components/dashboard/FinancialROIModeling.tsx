"use client";

import { useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import {
  calculateFinancing,
  calculateProjectROI,
  type FinancingInputs,
  type ProjectType,
} from "../../lib/premiumTypes";
import { ApiError, runEvaluation, type EvaluationResponse } from "../../lib/api/client";

const PROJECT_TYPES: ProjectType[] = ["kitchen", "bathroom", "addition", "curb_appeal"];

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

// core/roi_engine.py's real renovation-ROI scenario only recognizes
// Zonda's 9 cost-vs-value categories (NATIONAL_RECOUP_RATE_BY_CATEGORY) --
// a materially different, more granular taxonomy than this calculator's 4
// simplified buckets. "bathroom" maps cleanly. "kitchen" doesn't (the real
// data distinguishes minor/major, which this bucket conflates), so both
// real options are offered explicitly rather than silently picking one.
// "addition" and "curb_appeal" have no honest real-category match at all,
// so no real-evaluation option is offered for those -- approximating them
// to the nearest real category (e.g. "deck_addition" for curb appeal)
// would misrepresent what was actually evaluated.
const REAL_RENOVATION_CATEGORIES: Partial<Record<ProjectType, { value: string; label: string }[]>> = {
  bathroom: [{ value: "bathroom_remodel", label: "Bathroom remodel" }],
  kitchen: [
    { value: "minor_kitchen_remodel", label: "Minor remodel" },
    { value: "major_kitchen_remodel", label: "Major remodel" },
  ],
};

type Props = {
  propertyId: string;
  // The property's real AVM-estimated value (from the backend's real
  // valuation sync), used as the starting purchase price -- never a
  // fabricated placeholder. null means no estimate is available yet, in
  // which case the user must enter their own number.
  estimatedValue: number | null;
};

export default function FinancialROIModeling({ propertyId, estimatedValue }: Props) {
  const { getToken } = useAuth();
  const [customCosts, setCustomCosts] = useState<Partial<Record<ProjectType, number>>>({});
  const [realResults, setRealResults] = useState<Record<string, EvaluationResponse>>({});
  const [loadingCategory, setLoadingCategory] = useState<string | null>(null);
  const [realError, setRealError] = useState<string | null>(null);

  const [financingInputs, setFinancingInputs] = useState<FinancingInputs>({
    purchasePrice: estimatedValue ?? 0,
    interestRatePercent: 6.5,
    loanTermYears: 30,
    downPaymentPercent: 20,
    annualHoa: 0,
    annualInsurance: 1800,
    annualMaintenancePercent: 1,
    annualPropertyTaxPercent: 1.1,
    monthlyRentalEstimate: 2400,
  });

  const roiBreakdown = PROJECT_TYPES.map((type) => calculateProjectROI(type, customCosts[type]));
  const financingOutput = useMemo(() => calculateFinancing(financingInputs), [financingInputs]);

  const updateField = <K extends keyof FinancingInputs>(key: K, value: number) => {
    setFinancingInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunRealEvaluation = async (category: string, budgetOverride?: number) => {
    setLoadingCategory(category);
    setRealError(null);
    try {
      const result = await runEvaluation(getToken, propertyId, {
        scenario_type: "renovation_roi",
        renovation_category: category,
        renovation_budget_override: budgetOverride,
      });
      setRealResults((prev) => ({ ...prev, [category]: result }));
    } catch (err: unknown) {
      setRealError(err instanceof ApiError ? err.message : "Could not run the real evaluation. Please try again.");
    } finally {
      setLoadingCategory(null);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h3 className="text-lg mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          ROI by project type
        </h3>
        <p className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Starting figures are national average recoup rates and costs (Zonda Cost vs. Value), not specific to this
          property -- edit "Your cost estimate" below, or use "Real evaluation" where available for this property's
          actual numbers.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roiBreakdown.map((project) => (
            <div key={project.type} className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
              <div className="text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
                {project.label}
              </div>
              <div className="text-2xl mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: project.roiPercent >= 100 ? COLORS.moss : COLORS.ochre }}>
                {project.roiPercent}%
              </div>
              <div className="text-xs mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                {formatCurrency(project.valueAdded)} added
              </div>
              <label className="block">
                <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  Your cost estimate
                </span>
                <input
                  type="number"
                  defaultValue={project.costEstimate}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setCustomCosts((prev) => ({ ...prev, [project.type]: isNaN(val) ? undefined : val }));
                  }}
                  className="w-full px-2 py-1 text-sm rounded-sm border"
                  style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.mono }}
                />
              </label>

              {REAL_RENOVATION_CATEGORIES[project.type] && (
                <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                  <div className="flex flex-col gap-1.5">
                    {REAL_RENOVATION_CATEGORIES[project.type]!.map((cat) => (
                      <button
                        key={cat.value}
                        onClick={() => handleRunRealEvaluation(cat.value, customCosts[project.type])}
                        disabled={loadingCategory === cat.value}
                        className="w-full px-2 py-1.5 text-[11px] rounded-sm"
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
                  {REAL_RENOVATION_CATEGORIES[project.type]!.map((cat) => {
                    const realResult = realResults[cat.value];
                    if (!realResult) return null;
                    return (
                      <div key={cat.value} className="mt-2 rounded-sm p-3" style={{ backgroundColor: COLORS.mossSoft }}>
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
                </div>
              )}
            </div>
          ))}
        </div>
        {realError && (
          <p className="text-sm mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{realError}</p>
        )}
      </div>

      <div>
        <h3 className="text-lg mb-4" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Financing calculator
        </h3>
        {estimatedValue === null && (
          <p className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            No estimated value is available for this property yet -- enter a purchase price below to model financing.
          </p>
        )}
        <div className="grid md:grid-cols-2 gap-8">
          <div className="grid grid-cols-2 gap-4">
            {[
              { key: "purchasePrice" as const, label: "Purchase price ($)", step: 1000 },
              { key: "interestRatePercent" as const, label: "Interest rate (%)", step: 0.1 },
              { key: "loanTermYears" as const, label: "Loan term (years)", step: 1 },
              { key: "downPaymentPercent" as const, label: "Down payment (%)", step: 1 },
              { key: "annualHoa" as const, label: "Annual HOA ($)", step: 50 },
              { key: "annualInsurance" as const, label: "Annual insurance ($)", step: 50 },
              { key: "annualMaintenancePercent" as const, label: "Maintenance (% of value/yr)", step: 0.1 },
              { key: "annualPropertyTaxPercent" as const, label: "Property tax (%/yr)", step: 0.1 },
              { key: "monthlyRentalEstimate" as const, label: "Est. monthly rent ($)", step: 50 },
            ].map((field) => (
              <label key={field.key} className="block">
                <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  {field.label}
                </span>
                <input
                  type="number"
                  step={field.step}
                  value={financingInputs[field.key]}
                  onChange={(e) => updateField(field.key, parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-1.5 text-sm rounded-sm border"
                  style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.mono }}
                />
              </label>
            ))}
          </div>

          <div className="rounded-sm p-5" style={{ backgroundColor: financingOutput.breakEven ? COLORS.mossSoft : COLORS.claySoft }}>
            <div className="flex justify-between mb-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span>Monthly mortgage</span>
              <span style={{ fontFamily: FONT_FAMILY.mono }}>{formatCurrency(financingOutput.monthlyMortgagePayment)}</span>
            </div>
            <div className="flex justify-between mb-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span>HOA + insurance + tax + maintenance</span>
              <span style={{ fontFamily: FONT_FAMILY.mono }}>
                {formatCurrency(financingOutput.monthlyHoa + financingOutput.monthlyInsurance + financingOutput.monthlyPropertyTax + financingOutput.monthlyMaintenance)}
              </span>
            </div>
            <div className="h-px my-3" style={{ backgroundColor: "rgba(0,0,0,0.1)" }} />
            <div className="flex justify-between mb-2 text-sm font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span>Total monthly cost</span>
              <span style={{ fontFamily: FONT_FAMILY.mono }}>{formatCurrency(financingOutput.totalMonthlyCost)}</span>
            </div>
            <div className="flex justify-between text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span>Est. monthly rental yield</span>
              <span style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600 }}>
                {financingOutput.monthlyRentalYield >= 0 ? "+" : ""}
                {formatCurrency(financingOutput.monthlyRentalYield)}
              </span>
            </div>
            <p className="text-xs mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {financingOutput.breakEven
                ? "Rental income covers the total monthly cost at these assumptions."
                : "Rental income doesn't cover the total monthly cost at these assumptions."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
