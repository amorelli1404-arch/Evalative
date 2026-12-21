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
import { calculateInvestmentScenario, toInvestmentScenarioInputs } from "../../lib/premiumTypes";
import { formatPercent } from "../../lib/chartScale";
import { rentAndCostClause } from "../../lib/growthCopy";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { SourceNote, StatRow, formatCurrency, formatSignedCurrency, formatSignedPercent } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const PROJECTION_YEARS = [1, 3, 5, 10, 15, 20];

function Statement({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="ws-disclosure" open={defaultOpen} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <summary className="cursor-pointer list-none flex items-center justify-between py-4 select-none">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>{title}</span>
        <span className="ws-disclosure-mark text-base" aria-hidden="true" style={{ color: COLORS.inkMuted }}>+</span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

function Projection() {
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const years = Array.from(new Set([...PROJECTION_YEARS.filter((y) => y <= assumptions.loanTermYears), assumptions.holdingYears])).sort((a, b) => a - b);
  const rows = years.map((y) => ({ year: y, result: calculateInvestmentScenario({ ...inputs, holdingYears: y }) }));
  const headers = ["Sell after", "Property value", "Loan left", "Equity", "Cash flow to date", "Net profit", "Return"];

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th key={h} className={`pb-2 pr-4 text-[11px] uppercase font-medium ${i === 0 ? "text-left" : "text-right"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.06em" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ year, result }) => {
              const isHold = year === assumptions.holdingYears;
              return (
                <tr key={year} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}`, backgroundColor: isHold ? COLORS.accentSoft : undefined }}>
                  <td className="py-2.5 pr-4" style={{ color: COLORS.ink }}>
                    {year} yr{year === 1 ? "" : "s"}{isHold && <span className="ml-2 text-[11px] uppercase" style={{ color: COLORS.accent, letterSpacing: "0.08em" }}>Your plan</span>}
                  </td>
                  <td className="py-2.5 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{formatCurrency(result.projectedValueAtExit)}</td>
                  <td className="py-2.5 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{formatCurrency(result.remainingLoanBalanceAtExit)}</td>
                  <td className="py-2.5 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatCurrency(result.totalEquityAtExit)}</td>
                  <td className="py-2.5 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{formatSignedCurrency(result.cumulativeCashFlow)}</td>
                  <td className="py-2.5 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: result.netProfit >= 0 ? COLORS.moss : COLORS.clay }}>{formatSignedCurrency(result.netProfit)}</td>
                  <td className="py-2.5 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatSignedPercent(result.roiPercent, 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        <SourceNote>
          A projection, not a forecast: value grows at your {formatPercent(assumptions.annualAppreciationPercent)} a year, {rentAndCostClause(assumptions)},
          and each row assumes a sale that year after {assumptions.sellingCostPercent}% selling costs. Returns are not guaranteed.
        </SourceNote>
      </div>
    </div>
  );
}

export default function InvestmentBreakdown({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { financing, acquisition, yields, baseCase } = metrics;
  const monthly = (annual: number) => `${formatCurrency(annual / 12)}/mo`;

  return (
    <div>
      <Statement title="Acquisition — what it costs to buy" defaultOpen>
        <StatRow label="Purchase price" value={formatCurrency(assumptions.homeValue)} />
        <StatRow label={`Closing costs (${assumptions.closingCostPercent}% — taxes, legal, lender fees)`} value={formatCurrency(acquisition.closingCosts)} />
        <StatRow label="Initial renovation" value={formatCurrency(acquisition.renovationBudget)} />
        <StatRow label="Total acquisition cost" value={formatCurrency(acquisition.totalAcquisitionCost)} strong />
        <StatRow label={`Down payment (${assumptions.downPaymentPercent}%)`} value={formatCurrency(acquisition.downPayment)} />
        <StatRow label="Total capital required (down payment + closing + renovation)" value={formatCurrency(acquisition.totalCapitalRequired)} strong />
        {assumptions.closingCostPercent === 0 && (
          <div className="mt-3">
            <SourceNote>Closing costs are set to 0%. Enter your own estimate under Every other assumption → The property.</SourceNote>
          </div>
        )}
      </Statement>

      <Statement title="Financing">
        <StatRow label="Loan amount" value={formatCurrency(acquisition.loanAmount)} />
        <StatRow label="Interest rate" value={`${assumptions.interestRatePercent}%`} />
        <StatRow label="Term" value={`${assumptions.loanTermYears} years`} />
        <StatRow label="Monthly mortgage payment" value={formatCurrency(financing.monthlyMortgagePayment)} strong />
        <StatRow label="Annual debt service" value={formatCurrency(yields.annualDebtService)} />
        <StatRow label={`Interest paid over ${assumptions.loanTermYears} years`} value={formatCurrency(Math.max(0, financing.monthlyMortgagePayment * assumptions.loanTermYears * 12 - acquisition.loanAmount))} />
      </Statement>

      <Statement title="Rental operating statement">
        <StatRow label="Gross potential rent" value={`${formatCurrency(yields.annualRent)}/yr`} />
        <StatRow label={`Vacancy (${assumptions.vacancyPercent}%)`} value={`−${formatCurrency(yields.vacancyLossAnnual)}`} />
        <StatRow label="Effective rental income" value={`${formatCurrency(yields.effectiveGrossIncome)}/yr`} strong />
        <StatRow label={`Management (${assumptions.managementPercent}% of rent collected)`} value={`−${formatCurrency(yields.managementAnnual)}`} />
        <StatRow label="Property tax" value={`−${formatCurrency(financing.monthlyPropertyTax * 12)}`} />
        <StatRow label="Insurance" value={`−${formatCurrency(financing.monthlyInsurance * 12)}`} />
        <StatRow label="HOA" value={`−${formatCurrency(financing.monthlyHoa * 12)}`} />
        <StatRow label="Maintenance allowance" value={`−${formatCurrency(financing.monthlyMaintenance * 12)}`} />
        <StatRow label="Net operating income (before mortgage)" value={`${formatCurrency(yields.noiAnnual)}/yr · ${monthly(yields.noiAnnual)}`} strong />
        <StatRow label="Mortgage payments" value={`−${formatCurrency(yields.annualDebtService)}`} />
        <StatRow
          label="Cash flow after the mortgage"
          value={`${formatSignedCurrency(baseCase.annualCashFlow)}/yr`}
          strong
          color={baseCase.annualCashFlow >= 0 ? COLORS.moss : COLORS.clay}
        />
      </Statement>

      <Statement title={`Long-term projection`}>
        <Projection />
      </Statement>
    </div>
  );
}
