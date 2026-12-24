"use client";

/**
 * components/dashboard/RiskAndHorizons.tsx
 *
 * Two tables under the return cases: what each of five setbacks would cost
 * in dollars, and where the expected case stands after five and ten years.
 * All figures come from lib/riskScenarios.ts, which re-runs the tested
 * scenario engine on the user's own assumptions; nothing is computed here.
 */

import type { ReactNode } from "react";
import { RISK_SHOCKS, buildRiskScenarios, projectHorizons, type HorizonSnapshot, type RiskScenario } from "../../lib/riskScenarios";
import type { InvestmentScenarioInputs } from "../../lib/premiumTypes";
import { formatPercent } from "../../lib/chartScale";
import { rentAndCostSentence } from "../../lib/growthCopy";
import { useAssumptions } from "./AssumptionsContext";
import { Card, TONE, signTone } from "./cards";
import { COLORS, TYPE } from "./theme";
import { DataTable, Disclosure, formatCurrency, formatSignedCurrency, type DataTableColumn } from "./ui";

/** Both tables have three columns, few enough to fit a phone without scrolling. */
const TABLE_MIN_WIDTH_PX = 280;

const Signed = ({ value, suffix = "" }: { value: number; suffix?: string }) => (
  <span style={{ color: value === 0 ? COLORS.inkMuted : TONE[signTone(value)].fg }}>{value === 0 ? "No change" : `${formatSignedCurrency(value)}${suffix}`}</span>
);

function TwoLines({ first, second }: { first: ReactNode; second: ReactNode }) {
  return (
    <>
      <span className="block">{first}</span>
      <span className="block mt-0.5" style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}>{second}</span>
    </>
  );
}

interface HorizonRow {
  key: string;
  label: string;
  cell: (snapshot: HorizonSnapshot) => ReactNode;
}

const HORIZON_ROWS: HorizonRow[] = [
  { key: "property-value", label: "Property value", cell: (row) => formatCurrency(row.propertyValue) },
  { key: "loan-left", label: "Loan left", cell: (row) => formatCurrency(row.loanBalance) },
  { key: "equity", label: "Equity", cell: (row) => formatCurrency(row.equity) },
  { key: "cash-flow-to-date", label: "Money left so far", cell: (row) => <Signed value={row.cumulativeCashFlow} /> },
  { key: "net-if-sold", label: "Net if sold", cell: (row) => <Signed value={row.netIfSold} /> },
];

const RISK_COLUMNS: DataTableColumn<RiskScenario>[] = [
  { key: "setback", label: "If this happens", isRowHeader: true, cell: (row) => <TwoLines first={row.title} second={row.change} /> },
  {
    key: "cash-flow",
    label: "Money left",
    isNumeric: true,
    cell: (row) => <TwoLines first={<Signed value={row.monthlyCashFlowChange} suffix="/mo" />} second={row.annualCashFlowChange === 0 ? null : `${formatSignedCurrency(row.annualCashFlowChange)}/yr`} />,
  },
  {
    key: "profit-at-sale",
    label: "Profit at sale",
    isNumeric: true,
    cell: (row) => <TwoLines first={<Signed value={row.netProfitChange} />} second={`to ${formatSignedCurrency(row.netProfit)}`} />,
  },
];

/** Where the expected case stands after five and ten years, whatever holding period is set. */
export function Horizons({ inputs }: { inputs: InvestmentScenarioInputs }) {
  const { assumptions } = useAssumptions();
  const horizons = projectHorizons(inputs);
  const columns: DataTableColumn<HorizonRow>[] = [
    { key: "figure", label: "Expected case", isRowHeader: true, cell: (row) => row.label },
    ...horizons.map((snapshot) => ({ key: String(snapshot.years), label: `${snapshot.years} years`, isNumeric: true, color: COLORS.ink, cell: (row: HorizonRow) => row.cell(snapshot) })),
  ];
  return (
    <Card
      titleId="horizons-title"
      title="How this looks after five and ten years"
      tag="Estimate"
      description={`Your expected case, at ${formatPercent(assumptions.annualAppreciationPercent)} growth in value a year. ${rentAndCostSentence(assumptions)}`}
    >
      <DataTable caption="Expected case after five and ten years" columns={columns} rows={HORIZON_ROWS} rowKey={(row) => row.key} minWidth={TABLE_MIN_WIDTH_PX} />
      <Disclosure summary="A projection of your own figures, not a forecast">
        Net if sold is the sale price after selling costs and the loan, plus cash flow so far, minus the {formatCurrency(horizons[0].totalCashInvested)} put in.
      </Disclosure>
    </Card>
  );
}

/** What each of five setbacks would cost against the expected case. */
export function Setbacks({ inputs }: { inputs: InvestmentScenarioInputs }) {
  return (
    <Card
      titleId="risk-scenarios-title"
      title="If something goes wrong"
      tag="Estimate"
      description={`What one piece of bad luck would cost you, compared with your expected case over the ${inputs.holdingYears === 1 ? "year" : `${inputs.holdingYears} years`} you expect to keep the home.`}
    >
      <DataTable caption="Cost of each setback against the expected case" columns={RISK_COLUMNS} rows={buildRiskScenarios(inputs)} rowKey={(row) => row.id} minWidth={TABLE_MIN_WIDTH_PX} />
      <Disclosure summary="These are examples, not predictions">
        They are {RISK_SHOCKS.ratePoints} point on the rate, {RISK_SHOCKS.rentFallPercent}% off the rent, {RISK_SHOCKS.emptyMonths} more empty months, {RISK_SHOCKS.upkeepRisePercent}% on upkeep and {RISK_SHOCKS.valueFallPercent}% off the sale value. Setbacks can arrive together; these figures do not add them up.
      </Disclosure>
    </Card>
  );
}
