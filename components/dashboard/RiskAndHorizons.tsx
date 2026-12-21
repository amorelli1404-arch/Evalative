"use client";

/**
 * components/dashboard/RiskAndHorizons.tsx
 *
 * Two tables under the return cases: where the base case stands after five
 * and ten years, and what each of five setbacks would cost in dollars. All
 * figures come from lib/riskScenarios.ts, which re-runs the tested scenario
 * engine on the user's own assumptions; nothing is computed here.
 */

import { RISK_SHOCKS, buildRiskScenarios, projectHorizons, type HorizonSnapshot, type RiskScenario } from "../../lib/riskScenarios";
import { toInvestmentScenarioInputs } from "../../lib/premiumTypes";
import { formatPercent } from "../../lib/chartScale";
import { rentAndCostSentence } from "../../lib/growthCopy";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, SPACE, TYPE } from "./theme";
import { DataTable, SectionHeader, SourceNote, formatCurrency, formatSignedCurrency, type DataTableColumn } from "./ui";

const signColor = (value: number) => (value < 0 ? COLORS.clay : value > 0 ? COLORS.moss : COLORS.inkMuted);
const Signed = ({ value, suffix = "" }: { value: number; suffix?: string }) => (
  <span style={{ color: signColor(value) }}>{value === 0 ? "No change" : `${formatSignedCurrency(value)}${suffix}`}</span>
);

const HORIZON_COLUMNS: DataTableColumn<HorizonSnapshot>[] = [
  { key: "after", label: "After", isRowHeader: true, cell: (row) => `${row.years} years` },
  { key: "property-value", label: "Property value", isNumeric: true, cell: (row) => formatCurrency(row.propertyValue) },
  { key: "loan-left", label: "Loan left", isNumeric: true, cell: (row) => formatCurrency(row.loanBalance) },
  { key: "equity", label: "Equity", isNumeric: true, cell: (row) => formatCurrency(row.equity) },
  { key: "cash-flow-to-date", label: "Cash flow to date", isNumeric: true, cell: (row) => <Signed value={row.cumulativeCashFlow} /> },
  { key: "net-if-sold", label: "Net if sold", isNumeric: true, cell: (row) => <Signed value={row.netIfSold} /> },
];

const RISK_COLUMNS: DataTableColumn<RiskScenario>[] = [
  {
    key: "setback",
    label: "If this happens",
    isRowHeader: true,
    minWidth: 260,
    cell: (row) => (
      <>
        <span className="block" style={{ color: COLORS.ink }}>{row.title}</span>
        <span className="block mt-0.5" style={{ ...TYPE.caption, fontWeight: 400, color: COLORS.inkMuted }}>{row.change}</span>
      </>
    ),
  },
  { key: "cash-flow-month", label: "Cash flow / month", isNumeric: true, cell: (row) => <Signed value={row.monthlyCashFlowChange} /> },
  { key: "cash-flow-year", label: "Cash flow / year", isNumeric: true, cell: (row) => <Signed value={row.annualCashFlowChange} /> },
  { key: "profit-at-sale", label: "Profit at sale", isNumeric: true, cell: (row) => <Signed value={row.netProfitChange} /> },
  { key: "profit-would-be", label: "Profit would be", isNumeric: true, cell: (row) => <Signed value={row.netProfit} /> },
];

export default function RiskAndHorizons() {
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const horizons = projectHorizons(inputs);
  const scenarios = buildRiskScenarios(inputs);

  return (
    <div className={SPACE.view}>
      <section aria-labelledby="horizons-title">
        <SectionHeader
          id="horizons-title"
          eyebrow="Projection"
          title="Where this stands after five and ten years"
          description={`Your expected case, at ${formatPercent(assumptions.annualAppreciationPercent)} growth in value a year. ${rentAndCostSentence(assumptions)}`}
          tag="Modelled"
        />
        <DataTable caption="Expected case after five and ten years" columns={HORIZON_COLUMNS} rows={horizons} rowKey={(row) => String(row.years)} mobile="stack" />
        <SourceNote>
          Net if sold is the sale price after selling costs and the loan, plus cash flow so far, minus the {formatCurrency(horizons[0].totalCashInvested)} put in. A projection of your own assumptions, not a forecast.
        </SourceNote>
      </section>

      <section aria-labelledby="risk-scenarios-title">
        <SectionHeader
          id="risk-scenarios-title"
          eyebrow="Risk"
          title="What each setback would cost"
          description={`One thing made worse at a time, measured against your expected case over the ${assumptions.holdingYears}-year holding period.`}
          tag="Modelled"
        />
        <DataTable caption="Cost of each setback against the expected case" columns={RISK_COLUMNS} rows={scenarios} rowKey={(row) => row.id} mobile="stack" minWidth={760} />
        <SourceNote>
          The sizes are fixed illustrations, not predictions: {RISK_SHOCKS.ratePoints} point on the rate, {RISK_SHOCKS.rentFallPercent}% off the rent, {RISK_SHOCKS.emptyMonths} more empty months, {RISK_SHOCKS.upkeepRisePercent}% on upkeep and {RISK_SHOCKS.valueFallPercent}% off the sale value. Setbacks can arrive together; these figures do not add them up.
        </SourceNote>
      </section>
    </div>
  );
}
