"use client";

/**
 * components/dashboard/InvestmentBreakdown.tsx
 *
 * The Investment Analysis statements: acquisition, financing, rental
 * operating statement, and a long-term projection. Every figure is read
 * from useWorkspaceMetrics or recomputed with calculateInvestmentScenario
 * itself (for the projection years) -- no formula lives here.
 */

import type { ReactNode } from "react";
import { calculateInvestmentScenario, toInvestmentScenarioInputs, type InvestmentScenarioOutput, type PropertyAssumptions } from "../../lib/premiumTypes";
import { formatPercent } from "../../lib/chartScale";
import { rentAndCostClause } from "../../lib/growthCopy";
import { useAssumptions } from "./AssumptionsContext";
import { Card, TONE, signTone } from "./cards";
import { COLORS, TYPE } from "./theme";
import { DataTable, SourceNote, StatRow, formatCurrency, formatSignedCurrency, formatSignedPercent, type DataTableColumn } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const PROJECTION_YEARS = [1, 3, 5, 10, 15, 20];

const PROJECTION_MIN_WIDTH_PX = 760;

function Statement({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="ws-disclosure" open={defaultOpen} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <summary className="cursor-pointer list-none flex items-center justify-between gap-4 min-h-[48px] select-none">
        <span style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ink, fontWeight: 600 }}>{title}</span>
        <span className="ws-disclosure-mark" aria-hidden="true" style={{ color: COLORS.inkMuted }}>+</span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

interface ProjectionRow {
  year: number;
  isHold: boolean;
  result: InvestmentScenarioOutput;
}

const PROJECTION_COLUMNS: DataTableColumn<ProjectionRow>[] = [
  {
    key: "year",
    label: "Sell after",
    isRowHeader: true,
    cell: ({ year, isHold }) => (
      <>{year} yr{year === 1 ? "" : "s"}{isHold && <span className="ml-2" style={{ ...TYPE.source, color: COLORS.accent }}>Your plan</span>}</>
    ),
  },
  { key: "value", label: "Property value", isNumeric: true, cell: ({ result }) => formatCurrency(result.projectedValueAtExit) },
  { key: "loan", label: "Loan left", isNumeric: true, cell: ({ result }) => formatCurrency(result.remainingLoanBalanceAtExit) },
  { key: "equity", label: "Equity", isNumeric: true, color: COLORS.ink, cell: ({ result }) => formatCurrency(result.totalEquityAtExit) },
  { key: "cash-flow", label: "Money left so far", isNumeric: true, cell: ({ result }) => formatSignedCurrency(result.cumulativeCashFlow) },
  { key: "profit", label: "Net profit", isNumeric: true, cell: ({ result }) => <span style={{ color: TONE[signTone(result.netProfit)].fg }}>{formatSignedCurrency(result.netProfit)}</span> },
  { key: "return", label: "Return", isNumeric: true, color: COLORS.ink, cell: ({ result }) => formatSignedPercent(result.roiPercent, 0) },
];

function Projection() {
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const years = Array.from(new Set([...PROJECTION_YEARS.filter((y) => y <= assumptions.loanTermYears), assumptions.holdingYears])).sort((a, b) => a - b);
  const rows = years.map((year) => ({ year, isHold: year === assumptions.holdingYears, result: calculateInvestmentScenario({ ...inputs, holdingYears: year }) }));
  return (
    <>
      <DataTable caption="Long-term projection by year of sale" columns={PROJECTION_COLUMNS} rows={rows} rowKey={(row) => String(row.year)} minWidth={PROJECTION_MIN_WIDTH_PX} isRowEmphasised={(row) => row.isHold} />
      <div className="mt-3">
        <SourceNote>
          A projection, not a forecast: value grows at your {formatPercent(assumptions.annualAppreciationPercent)} a year, {rentAndCostClause(assumptions)},
          and each row assumes a sale that year after {assumptions.sellingCostPercent}% selling costs. The return counts all the money you put in, with any you add along the way. Returns are not guaranteed.
        </SourceNote>
      </div>
    </>
  );
}

interface StatementProps {
  metrics: WorkspaceMetrics;
  assumptions: PropertyAssumptions;
}

function AcquisitionStatement({ metrics: { acquisition }, assumptions }: StatementProps) {
  return (
    <Statement title="What it costs to buy" defaultOpen>
      <StatRow label="Purchase price" value={formatCurrency(assumptions.homeValue)} />
      <StatRow label={`Closing costs (${assumptions.closingCostPercent}%: taxes, legal and lender fees)`} value={formatCurrency(acquisition.closingCosts)} />
      <StatRow label="Renovation" value={formatCurrency(acquisition.renovationBudget)} />
      <StatRow label="Total cost to buy" value={formatCurrency(acquisition.totalAcquisitionCost)} strong />
      <StatRow label={`Down payment (${assumptions.downPaymentPercent}%)`} value={formatCurrency(acquisition.downPayment)} />
      <StatRow label="Total cash you need (down payment + closing + renovation)" value={formatCurrency(acquisition.totalCapitalRequired)} strong />
      {assumptions.closingCostPercent === 0 && (
        <div className="mt-3">
          <SourceNote>Closing costs are set to 0%. Enter your own estimate in Your figures, under Purchase.</SourceNote>
        </div>
      )}
    </Statement>
  );
}

function FinancingStatement({ metrics: { acquisition, financing, yields }, assumptions }: StatementProps) {
  const totalPaid = financing.monthlyMortgagePayment * assumptions.loanTermYears * 12;
  return (
    <Statement title="The loan" defaultOpen>
      <StatRow label="Loan amount" value={formatCurrency(acquisition.loanAmount)} />
      <StatRow label="Interest rate" value={`${assumptions.interestRatePercent}%`} />
      <StatRow label="Term" value={`${assumptions.loanTermYears} years`} />
      <StatRow label="Monthly mortgage payment" value={formatCurrency(financing.monthlyMortgagePayment)} strong />
      <StatRow label="Mortgage payments a year" value={formatCurrency(yields.annualDebtService)} />
      <StatRow label={`Interest paid over ${assumptions.loanTermYears} years`} value={formatCurrency(Math.max(0, totalPaid - acquisition.loanAmount))} />
    </Statement>
  );
}

/** Money going out, with its minus sign; nothing going out reads as a plain $0. */
function formatCost(amount: number): string {
  const text = formatCurrency(amount);
  return text === formatCurrency(0) ? text : `−${text}`;
}

function OperatingStatement({ metrics: { financing, yields, baseCase }, assumptions }: StatementProps) {
  return (
    <Statement title="Rent and running costs" defaultOpen>
      <StatRow label="Rent if never empty" value={`${formatCurrency(yields.annualRent)}/yr`} />
      <StatRow label={`Empty months (${assumptions.vacancyPercent}%)`} value={formatCost(yields.vacancyLossAnnual)} />
      <StatRow label="Rent you would collect" value={`${formatCurrency(yields.effectiveGrossIncome)}/yr`} strong />
      <StatRow label={`Management (${assumptions.managementPercent}% of rent collected)`} value={formatCost(yields.managementAnnual)} />
      <StatRow label="Property tax" value={formatCost(financing.monthlyPropertyTax * 12)} />
      <StatRow label="Insurance" value={formatCost(financing.monthlyInsurance * 12)} />
      <StatRow label="HOA" value={formatCost(financing.monthlyHoa * 12)} />
      <StatRow label="Maintenance allowance" value={formatCost(financing.monthlyMaintenance * 12)} />
      <StatRow label="Rent left after running costs (before mortgage)" value={<span className="block text-right">{formatCurrency(yields.noiAnnual)}/yr · {formatCurrency(yields.noiAnnual / 12)}/mo</span>} strong />
      <StatRow label="Mortgage payments" value={formatCost(yields.annualDebtService)} />
      <StatRow label="Cash flow after the mortgage" value={`${formatSignedCurrency(baseCase.annualCashFlow)}/yr`} strong color={TONE[signTone(baseCase.annualCashFlow)].fg} />
    </Statement>
  );
}

export default function InvestmentBreakdown({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const statement = { metrics, assumptions };
  return (
    <Card titleId="statements-title" title="All the figures" tag="Estimate">
      <div className="grid lg:grid-cols-2 gap-x-10">
        <div className="min-w-0">
          <AcquisitionStatement {...statement} />
          <FinancingStatement {...statement} />
        </div>
        <div className="min-w-0"><OperatingStatement {...statement} /></div>
      </div>
      <Statement title="Year by year">
        <Projection />
      </Statement>
    </Card>
  );
}
