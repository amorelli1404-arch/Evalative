"use client";

/**
 * components/dashboard/InvestmentScenarioSimulator.tsx
 *
 * The live simulator: levers for price, rent, rate, renovation, holding
 * period, down payment, running costs and selling price on the left, what
 * they add up to on the right, then the same deal as a conservative,
 * expected and optimistic case. Every figure comes from lib/ (the scenario
 * engine, the holding projection and the sale-price helpers); nothing is
 * computed inline. All results are before tax.
 */

import { useEffect, useMemo, useState } from "react";
import type { AssumptionKey } from "../../lib/assumptionStorage";
import { CASE_LABEL } from "../../lib/caseSpread";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { breakEvenSaleYear, breakEvenSaleYearBeyondHold } from "../../lib/holdingProjection";
import {
  calculateScenarioCases,
  scenarioCaseInputs,
  toInvestmentScenarioInputs,
  type InvestmentScenarioInputs,
  type InvestmentScenarioOutput,
  type ScenarioCase,
} from "../../lib/premiumTypes";
import { breakEvenSalePrice } from "../../lib/salePrice";
import { ASSUMPTION_LABEL } from "../../lib/scenarioCompare";
import AnimatedNumber from "./AnimatedNumber";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import CaseSpreadFields from "./CaseSpreadFields";
import HoldingProjection from "./HoldingProjection";
import Lever, { useInputProvenance, type LeverKey } from "./Lever";
import MarketRealityCheck from "./MarketRealityCheck";
import RiskAndHorizons from "./RiskAndHorizons";
import SalePriceControl from "./SalePriceControl";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { Disclosure, Eyebrow, Figure, Panel, SectionHeader, SourceNote, StatRow, formatCurrency, formatSignedCurrency } from "./ui";
import { useCaseSpread } from "./useCaseSpread";
import { useWorkspaceMetrics, type WorkspaceMetrics } from "./useWorkspaceMetrics";

const SIMULATOR_LEVERS: readonly LeverKey[] = ["homeValue", "monthlyRent", "interestRatePercent", "downPaymentPercent", "renovationBudget", "holdingYears"];
const LEVER_NOTE: Partial<Record<LeverKey, string>> = {
  renovationBudget: "Counts as cash you put in; no added resale value is assumed.",
};
const RUNNING_COST_KEYS: AssumptionKey[] = ["annualPropertyTaxPercent", "annualInsurance", "annualHoa", "annualMaintenancePercent"];
const GROWTH_KEYS: AssumptionKey[] = ["annualAppreciationPercent", "annualRentGrowthPercent", "annualCostInflationPercent", "sellingCostPercent"];
/** The rest of the costs, folded away so the main inputs stay readable. */
const MORE_COST_KEYS: AssumptionKey[] = ["loanTermYears", "closingCostPercent", "vacancyPercent", "managementPercent"];
const CASES: readonly ScenarioCase[] = ["pessimistic", "base", "optimistic"];

/** Long enough that a moving slider is announced once, when it rests. */
const ANNOUNCE_DELAY_MS = 800;

const signColor = (value: number) => (value >= 0 ? COLORS.moss : COLORS.clay);
const yearCount = (years: number) => `${years} ${years === 1 ? "year" : "years"}`;
const formatPayback = (years: number | null) => (years === null ? "Never" : `${years.toFixed(1)} yrs`);

function formatBreakEvenYear(inHold: number | null, later: number | null): string {
  if (inHold === 0) return "From day one";
  if (inHold !== null) return `Year ${Number(inHold.toFixed(1))}`;
  return later === null ? "Not reached" : `Year ${later}, after your hold`;
}

function formatBreakEvenPrice(price: number | null): string {
  if (price === null) return "No price covers it";
  return price === 0 ? "Rent already covers it" : formatCurrency(price);
}

/** Names the inputs nobody has changed yet, for fields that have no room for a mark of their own. */
function StartingValues({ keys }: { keys: AssumptionKey[] }) {
  const provenance = useInputProvenance();
  const untouched = keys.filter((key) => provenance[key] === "model estimate");
  if (untouched.length === 0) return null;
  return (
    <div className="mt-3">
      <SourceNote>Still at the model&apos;s starting value: {untouched.map((key) => ASSUMPTION_LABEL[key]).join(", ")}. Check them for this home.</SourceNote>
    </div>
  );
}

function RunningCosts({ annualTotal }: { annualTotal: number }) {
  return (
    <div className="py-5" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>Running costs</span>
        <span className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{formatCurrency(annualTotal)}/yr</span>
      </div>
      <p className="mt-1 mb-4" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        The total of the four costs below. Excludes vacancy, management and the mortgage.
      </p>
      <AssumptionFields keys={RUNNING_COST_KEYS} className="grid sm:grid-cols-2 gap-4 items-end" />
      <StartingValues keys={RUNNING_COST_KEYS} />
    </div>
  );
}

function Results({ metrics, inputs }: { metrics: WorkspaceMetrics; inputs: InvestmentScenarioInputs }) {
  const { baseCase, yields, holdingProjection } = metrics;
  const inHold = breakEvenSaleYear(holdingProjection);
  const later = useMemo(() => (inHold === null ? breakEvenSaleYearBeyondHold(inputs) : null), [inHold, inputs]);
  const hold = yearCount(inputs.holdingYears);
  return (
    <div className="lg:sticky" style={{ top: "calc(var(--ws-header-h) + 24px)" }}>
      <Eyebrow>Expected profit if sold after {hold}, before tax</Eyebrow>
      <Figure size="xl" color={signColor(baseCase.netProfit)}><AnimatedNumber value={baseCase.netProfit} format={formatSignedCurrency} /></Figure>
      <div className="mt-6 mb-4">
        <Eyebrow>Monthly cash flow, after the mortgage</Eyebrow>
        <Figure size="lg" color={signColor(baseCase.monthlyCashFlow)}><AnimatedNumber value={baseCase.monthlyCashFlow} format={formatSignedCurrency} /></Figure>
      </div>
      <StatRow label="Gross yield" value={formatPercent(yields.grossYieldPercent)} />
      <StatRow label="Net yield" value={formatPercent(yields.netYieldPercent)} />
      <StatRow label="Cash you put in" value={formatCurrency(baseCase.totalCashInvested)} />
      <StatRow label={`Return on that cash over ${hold}`} value={formatSignedPercent(baseCase.roiPercent)} />
      <StatRow label="Break-even sale year" value={formatBreakEvenYear(inHold, later)} />
      <StatRow label={`Break-even sale price after ${hold}`} value={formatBreakEvenPrice(breakEvenSalePrice(baseCase, inputs.sellingCostPercent))} />
      <StatRow label="Payback from rent alone" value={formatPayback(baseCase.breakevenYears)} />
      <div className="mt-3">
        <SourceNote>
          A model estimate from your inputs, not a forecast. Cash flow, yields and payback use the first year&apos;s
          figures. Break-even counts selling costs, the loan and the cash flow up to the sale.
        </SourceNote>
      </div>
    </div>
  );
}

/** Reads the two headline results out once the inputs have rested. */
function ResultAnnouncement({ output, holdingYears }: { output: InvestmentScenarioOutput; holdingYears: number }) {
  const text = `Expected profit if sold after ${yearCount(holdingYears)}: ${formatSignedCurrency(output.netProfit)}. Monthly cash flow: ${formatSignedCurrency(output.monthlyCashFlow)}.`;
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(text), ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);
  return <p role="status" className="sr-only no-print">{announced}</p>;
}

function ScenarioCaseCard({ scenarioCase, inputs, output }: { scenarioCase: ScenarioCase; inputs: InvestmentScenarioInputs; output: InvestmentScenarioOutput }) {
  return (
    <Panel tone={scenarioCase === "base" ? "accent" : "plain"}>
      <Eyebrow className="mb-2">{CASE_LABEL[scenarioCase]}</Eyebrow>
      <span className="text-2xl block mb-1" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: signColor(output.netProfit) }}>
        {formatSignedCurrency(output.netProfit)}
      </span>
      <span className="text-[13px] block mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Net profit at exit, before tax · {formatPercent(output.roiPercent)} return on cash invested
      </span>

      <StatRow label="Monthly cash flow" value={`${formatSignedCurrency(output.monthlyCashFlow)}/mo`} color={signColor(output.monthlyCashFlow)} />
      <StatRow label="Cash-on-cash return" value={formatPercent(output.cashOnCashReturnPercent)} />
      <StatRow label="Payback from rent alone" value={formatPayback(output.breakevenYears)} />
      <StatRow label="Cash invested" value={formatCurrency(output.totalCashInvested)} />
      <StatRow label="Projected value at exit" value={formatCurrency(output.projectedValueAtExit)} />
      <StatRow label="Total equity at exit" value={formatCurrency(output.totalEquityAtExit)} />
      <StatRow label="Net sale proceeds" value={formatCurrency(output.netSaleProceedsAtExit)} strong />

      <Eyebrow className="mt-5 mb-1">Inputs this case uses</Eyebrow>
      <StatRow label="Value growth" value={`${formatPercent(inputs.annualAppreciationPercent, 2)}/yr`} />
      <StatRow label="Rent" value={`${formatCurrency(inputs.monthlyRent)}/mo`} />
      <StatRow label="Maintenance" value={`${formatPercent(inputs.annualMaintenancePercent, 2)} of value/yr`} />
      <StatRow label="Property tax" value={`${formatPercent(inputs.annualPropertyTaxPercent, 2)}/yr`} />
    </Panel>
  );
}

export default function InvestmentScenarioSimulator() {
  const { assumptions } = useAssumptions();
  const metrics = useWorkspaceMetrics();
  const spreadControl = useCaseSpread();
  const { spread } = spreadControl;
  const inputs = useMemo(() => toInvestmentScenarioInputs(assumptions), [assumptions]);
  const cases = useMemo(() => calculateScenarioCases(inputs, spread), [inputs, spread]);

  return (
    <div className="flex flex-col gap-12">
      <SectionHeader
        className="max-w-3xl"
        level="view"
        eyebrow="Investment simulator"
        title="How could this deal play out?"
        description="Move a lever and the profit, cash flow, yield, break-even and all three cases follow at once. The numbers are shared with the rest of the workspace and saved in this browser."
      />

      <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
        <section aria-label="Your inputs" className="lg:col-span-6 min-w-0">
          <Eyebrow className="mb-0">Your inputs</Eyebrow>
          {SIMULATOR_LEVERS.map((key) => <Lever key={key} leverKey={key} note={LEVER_NOTE[key]} />)}
          <SalePriceControl projectedValue={metrics.baseCase.projectedValueAtExit} />
          <RunningCosts annualTotal={metrics.yields.annualOperatingCosts} />
          <div className="pt-5">
            <Eyebrow className="mb-3">Growth and selling costs</Eyebrow>
            <AssumptionFields keys={GROWTH_KEYS} className="grid sm:grid-cols-2 gap-4 items-end" />
            <StartingValues keys={GROWTH_KEYS} />
          </div>
          <Disclosure summary="More costs and the loan term">
            <AssumptionFields keys={MORE_COST_KEYS} className="grid sm:grid-cols-2 gap-4 items-end" />
            <StartingValues keys={MORE_COST_KEYS} />
          </Disclosure>
        </section>
        <section aria-label="Results" className="lg:col-span-6 min-w-0">
          <Results metrics={metrics} inputs={inputs} />
        </section>
      </div>
      <ResultAnnouncement output={metrics.baseCase} holdingYears={inputs.holdingYears} />

      <MarketRealityCheck />

      <section aria-label="Three cases">
        <Eyebrow className="mb-3">Three cases at the end of your holding period</Eyebrow>
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {CASES.map((key) => <ScenarioCaseCard key={key} scenarioCase={key} inputs={scenarioCaseInputs(inputs, key, spread)} output={cases[key]} />)}
        </div>
        <CaseSpreadFields {...spreadControl} />
      </section>

      <HoldingProjection spread={spread} />
      <RiskAndHorizons />
    </div>
  );
}
