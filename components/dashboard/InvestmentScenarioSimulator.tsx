"use client";

/**
 * components/dashboard/InvestmentScenarioSimulator.tsx
 *
 * Task 3: editable investment inputs (purchase price, renovation budget,
 * mortgage rate, down payment, rental income, maintenance, taxes, selling
 * costs, holding period, appreciation) producing net profit, ROI, monthly
 * cash flow, cash-on-cash return, break-even and total equity -- each
 * shown for a Base, Optimistic and Pessimistic case. All math lives in
 * lib/premiumTypes.ts's calculateScenarioCases, which is unit-tested
 * (lib/premiumTypes.test.ts); nothing here is computed inline.
 */

import { formatPercent } from "../../lib/chartScale";
import {
  OPTIMISTIC_APPRECIATION_DELTA_PP,
  OPTIMISTIC_COST_DELTA_PCT,
  OPTIMISTIC_RENT_DELTA_PCT,
  PESSIMISTIC_APPRECIATION_DELTA_PP,
  calculateScenarioCases,
  toInvestmentScenarioInputs,
  type InvestmentScenarioOutput,
  type ScenarioCase,
} from "../../lib/premiumTypes";
import HoldingProjection from "./HoldingProjection";
import RiskAndHorizons from "./RiskAndHorizons";
import MarketRealityCheck from "./MarketRealityCheck";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, Eyebrow, Panel, SectionHeader, StatRow, formatCurrency, formatSignedCurrency } from "./ui";

const SIMULATOR_KEYS = [
  "homeValue",
  "renovationBudget",
  "interestRatePercent",
  "downPaymentPercent",
  "monthlyRent",
  "annualMaintenancePercent",
  "annualPropertyTaxPercent",
  "sellingCostPercent",
  "holdingYears",
  "annualAppreciationPercent",
  "annualRentGrowthPercent",
  "annualCostInflationPercent",
] as const;

/** The rest of the running and one-off costs, folded away so the main inputs stay readable. */
const MORE_COST_KEYS = ["loanTermYears", "closingCostPercent", "vacancyPercent", "managementPercent", "annualInsurance", "annualHoa"] as const;

const CASE_LABEL: Record<ScenarioCase, string> = {
  pessimistic: "Pessimistic",
  base: "Base case",
  optimistic: "Optimistic",
};

const CASE_TONE: Record<ScenarioCase, "plain" | "accent"> = {
  pessimistic: "plain",
  base: "accent",
  optimistic: "plain",
};

function formatYears(years: number | null): string {
  if (years === null) return "Never (cash flow alone)";
  return `${years.toFixed(1)} yrs`;
}

function ScenarioCaseCard({ scenarioCase, output }: { scenarioCase: ScenarioCase; output: InvestmentScenarioOutput }) {
  const profitColor = output.netProfit >= 0 ? COLORS.moss : COLORS.clay;
  return (
    <Panel tone={CASE_TONE[scenarioCase]}>
      <Eyebrow className="mb-2">{CASE_LABEL[scenarioCase]}</Eyebrow>
      <span className="text-2xl block mb-1" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: profitColor }}>
        {formatSignedCurrency(output.netProfit)}
      </span>
      <span className="text-xs block mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Net profit at exit · {formatPercent(output.roiPercent)} ROI on cash invested
      </span>

      <StatRow label="Monthly cash flow" value={`${formatSignedCurrency(output.monthlyCashFlow)}/mo`} color={output.monthlyCashFlow >= 0 ? COLORS.moss : COLORS.clay} />
      <StatRow label="Cash-on-cash return" value={formatPercent(output.cashOnCashReturnPercent)} />
      <StatRow label="Break-even (cash flow only)" value={formatYears(output.breakevenYears)} />
      <StatRow label="Cash invested" value={formatCurrency(output.totalCashInvested)} />
      <StatRow label="Projected value at exit" value={formatCurrency(output.projectedValueAtExit)} />
      <StatRow label="Total equity at exit" value={formatCurrency(output.totalEquityAtExit)} />
      <StatRow label="Net sale proceeds" value={formatCurrency(output.netSaleProceedsAtExit)} strong />
    </Panel>
  );
}

export default function InvestmentScenarioSimulator() {
  const { assumptions } = useAssumptions();
  const cases = calculateScenarioCases(toInvestmentScenarioInputs(assumptions));

  return (
    <div className="flex flex-col gap-8">
      <SectionHeader
        className="max-w-3xl"
        level="view"
        eyebrow="Return cases"
        title="How could this deal play out?"
        description="Model the full investment — purchase, renovation, financing and holding period — under a base, optimistic and pessimistic case. Every number is editable."
      />

      <div>
        <Eyebrow className="mb-3">Your inputs</Eyebrow>
        <AssumptionFields keys={[...SIMULATOR_KEYS]} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" />
        <Disclosure summary="More costs and the loan term">
          <AssumptionFields keys={[...MORE_COST_KEYS]} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" />
        </Disclosure>
      </div>

      <MarketRealityCheck />

      <div>
        <Eyebrow className="mb-3">Projected outcomes at the end of your holding period</Eyebrow>
        <div className="grid md:grid-cols-3 gap-4">
          <ScenarioCaseCard scenarioCase="pessimistic" output={cases.pessimistic} />
          <ScenarioCaseCard scenarioCase="base" output={cases.base} />
          <ScenarioCaseCard scenarioCase="optimistic" output={cases.optimistic} />
        </div>
        <p className="text-[11px] mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          The renovation budget is counted as cash you put in. No added resale value is assumed for it.{" "}
          Optimistic/pessimistic cases shift appreciation by ±{OPTIMISTIC_APPRECIATION_DELTA_PP} percentage points
          (from −{Math.abs(PESSIMISTIC_APPRECIATION_DELTA_PP)} to +{OPTIMISTIC_APPRECIATION_DELTA_PP}), rent by ±
          {OPTIMISTIC_RENT_DELTA_PCT}%, and maintenance/property tax costs by ∓{Math.abs(OPTIMISTIC_COST_DELTA_PCT)}% — an
          illustrative stress test of your own entered numbers, not a market forecast. Break-even counts rental cash
          flow only, not eventual sale proceeds; renovation budget is modeled as cash paid at purchase, not financed.
        </p>
      </div>

      <HoldingProjection />
      <RiskAndHorizons />
    </div>
  );
}
