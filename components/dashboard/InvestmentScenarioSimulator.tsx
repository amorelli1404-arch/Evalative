"use client";

/**
 * components/dashboard/InvestmentScenarioSimulator.tsx
 *
 * Task 3: editable investment inputs (purchase price, renovation budget,
 * mortgage rate, down payment, rental income, maintenance, taxes, selling
 * costs, holding period, appreciation) producing net profit, ROI, monthly
 * cash flow, cash-on-cash return, break-even and total equity, each
 * shown for a Base, Optimistic and Pessimistic case. All math lives in
 * lib/premiumTypes.ts's calculateScenarioCases, which is unit-tested
 * (lib/premiumTypes.test.ts); nothing here is computed inline.
 *
 * One table, because the point is the comparison: a row is a measure, a
 * column is a case. On a phone the name of a measure stands above its three
 * figures (.ws-cases in workspace.css).
 */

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
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { COLORS } from "./theme";
import { SectionTitle, SourceNote, ViewHeader, formatCurrency, formatSignedCurrency } from "./ui";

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
] as const;

const CASE_LABEL: Record<ScenarioCase, string> = {
  pessimistic: "Pessimistic",
  base: "Base case",
  optimistic: "Optimistic",
};

const CASES: ScenarioCase[] = ["pessimistic", "base", "optimistic"];

const tone = (v: number) => (v >= 0 ? COLORS.moss : COLORS.clay);
const percent = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;

const MEASURES: { label: string; value: (o: InvestmentScenarioOutput) => string; color?: (o: InvestmentScenarioOutput) => string; strong?: boolean }[] = [
  { label: "ROI on cash invested", value: (o) => percent(o.roiPercent) },
  { label: "Monthly cash flow", value: (o) => `${formatSignedCurrency(o.monthlyCashFlow)}/mo`, color: (o) => tone(o.monthlyCashFlow) },
  { label: "Cash-on-cash return", value: (o) => percent(o.cashOnCashReturnPercent) },
  { label: "Break-even (cash flow alone)", value: (o) => (o.breakevenYears === null ? "Never" : `${o.breakevenYears.toFixed(1)} yrs`) },
  { label: "Cash invested", value: (o) => formatCurrency(o.totalCashInvested) },
  { label: "Projected value at exit", value: (o) => formatCurrency(o.projectedValueAtExit) },
  { label: "Total equity at exit", value: (o) => formatCurrency(o.totalEquityAtExit) },
  { label: "Net sale proceeds", value: (o) => formatCurrency(o.netSaleProceedsAtExit), strong: true },
];

/** The roles are spelled out because the phone layout takes the table's display away. */
function CasesTable({ cases }: { cases: Record<ScenarioCase, InvestmentScenarioOutput> }) {
  return (
    <table role="table" className="ws-cases" aria-label="Pessimistic, base and optimistic case">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className="ws-cases__name">Net profit at exit</th>
          {CASES.map((c) => (
            <th role="columnheader" scope="col" key={c} data-base={c === "base" ? "" : undefined}>
              <span className="ws-cases__case">{CASE_LABEL[c]}</span>
              <span className="ws-cases__profit" style={{ color: tone(cases[c].netProfit) }}>{formatSignedCurrency(cases[c].netProfit)}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {MEASURES.map((m) => (
          <tr role="row" key={m.label} data-strong={m.strong ? "" : undefined}>
            <th role="rowheader" scope="row" className="ws-cases__name">{m.label}</th>
            {CASES.map((c) => (
              <td role="cell" key={c} data-base={c === "base" ? "" : undefined} style={{ color: m.color?.(cases[c]) }}>{m.value(cases[c])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function InvestmentScenarioSimulator() {
  const { assumptions } = useAssumptions();
  const cases = calculateScenarioCases(toInvestmentScenarioInputs(assumptions));

  return (
    <div className="flex flex-col gap-12">
      <ViewHeader title="How does it play out if things go well, or badly?">
        Model the full investment (purchase, renovation, financing and holding period) and see how it plays out
        under a base, optimistic and pessimistic case. Every number is editable.
      </ViewHeader>

      <section>
        <SectionTitle className="mb-1">At the end of your holding period</SectionTitle>
        <CasesTable cases={cases} />
        <div className="mt-4">
          <SourceNote>
            Optimistic and pessimistic cases shift appreciation by ±{OPTIMISTIC_APPRECIATION_DELTA_PP} percentage points
            (from {String(PESSIMISTIC_APPRECIATION_DELTA_PP).replace("-", "−")} to +{OPTIMISTIC_APPRECIATION_DELTA_PP}), rent by ±
            {OPTIMISTIC_RENT_DELTA_PCT}%, and maintenance and property tax costs by ∓{Math.abs(OPTIMISTIC_COST_DELTA_PCT)}%. This is an
            illustrative stress test of your own entered numbers, not a market forecast. Break-even counts rental cash
            flow only, not eventual sale proceeds; the renovation budget is modeled as cash paid at purchase, not financed.
          </SourceNote>
        </div>
      </section>

      <section>
        <SectionTitle>Your inputs</SectionTitle>
        <AssumptionFields keys={[...SIMULATOR_KEYS]} className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-5" />
      </section>
    </div>
  );
}
