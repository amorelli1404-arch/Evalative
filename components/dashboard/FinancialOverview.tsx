"use client";

/**
 * components/dashboard/FinancialOverview.tsx
 *
 * The Overview's financial snapshot -- estimated market value, rental yield,
 * monthly cash flow, annual return on cash, equity on day one and return
 * over the holding period -- each with
 * what it means here and how it was calculated. Every number comes from
 * useWorkspaceMetrics (the same engines the Investment section uses); the
 * only extra read is RentCast's real rent estimate, shown purely as a
 * comparison against the user's rent assumption when it exists.
 */

import type { ReactNode } from "react";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { rentAndCostSentence } from "../../lib/growthCopy";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { Disclosure, Eyebrow, Figure, SourceNote, formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

function MetricRow({
  label, figure, figureColor, context, how, onOpen, openLabel,
}: {
  label: string;
  figure: string;
  figureColor?: string;
  context: ReactNode;
  how: ReactNode;
  onOpen: () => void;
  openLabel: string;
}) {
  return (
    <div className="grid sm:grid-cols-12 gap-x-6 gap-y-2 py-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="sm:col-span-7 order-2 sm:order-1">
        <Eyebrow className="hidden sm:block mb-2">{label}</Eyebrow>
        <div className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{context}</div>
        <Disclosure summary="How it's calculated">{how}</Disclosure>
      </div>
      <div className="sm:col-span-5 order-1 sm:order-2 sm:text-right">
        <Eyebrow className="sm:hidden mb-2">{label}</Eyebrow>
        <Figure size="lg" color={figureColor}>{figure}</Figure>
        <button type="button" onClick={onOpen} className="no-print ws-link mt-2 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {openLabel}
        </button>
      </div>
    </div>
  );
}


export default function FinancialOverview({ metrics, realRent, onNavigate }: { metrics: WorkspaceMetrics; realRent: number | null; onNavigate: (tab: TabKey) => void }) {
  const { assumptions } = useAssumptions();
  const { financing, yields, baseCase, evidence, dayOneEquity, annualReturnPercent } = metrics;

  const valueDelta =
    evidence.estimatedValue !== null && assumptions.homeValue > 0
      ? ((evidence.estimatedValue - assumptions.homeValue) / assumptions.homeValue) * 100
      : null;

  const cashFlow = baseCase.monthlyCashFlow;

  return (
    <section aria-labelledby="financial-overview-title" className="grid lg:grid-cols-12 gap-10 lg:gap-14">
      <div className="lg:col-span-4">
        <Eyebrow>Financial snapshot</Eyebrow>
        <h2 id="financial-overview-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>
          What this property earns, and what it&apos;s worth.
        </h2>
        <p className="mt-4 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Built from your price, rent and financing assumptions plus the valuation evidence. Change any assumption under
          Investment and these figures move with it.
        </p>
        <div className="mt-6">
          <SourceNote>
            Rent {formatCurrency(assumptions.monthlyRent)}/mo · {assumptions.downPaymentPercent}% down ·{" "}
            {assumptions.interestRatePercent.toFixed(2)}% over {assumptions.loanTermYears} yrs · {assumptions.holdingYears}-yr hold
          </SourceNote>
        </div>
      </div>

      <div className="lg:col-span-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <MetricRow
          label="Estimated market value"
          figure={evidence.estimatedValue !== null ? formatEstimate(evidence.estimatedValue) : "—"}
          context={
            valueDelta === null ? (
              "Not enough evidence for an estimate yet."
            ) : (
              <>
                {Math.abs(valueDelta) < 0.05
                  ? "Level with your asking price."
                  : `${Math.abs(valueDelta).toFixed(1)}% ${valueDelta > 0 ? "above" : "below"} your asking price — ${valueDelta > 0 ? "room in your favor" : "you'd be paying a premium"}.`}{" "}
                <span style={{ color: COLORS.inkMuted }}>{evidence.sourceLabel}</span>
              </>
            )
          }
          how={
            evidence.usingRealAvm
              ? "RentCast's automated valuation model for this address, based on nearby market activity and property records. It is an estimate, not an appraisal."
              : "The average price per square foot of the comparables you've included, multiplied by this home's living area."
          }
          onOpen={() => onNavigate("valuation")}
          openLabel="See the valuation evidence"
        />
        <MetricRow
          label="Potential rental yield"
          figure={`${yields.grossYieldPercent.toFixed(1)}%`}
          context={
            <>
              Gross, before costs. Net of running costs{assumptions.vacancyPercent > 0 || assumptions.managementPercent > 0 ? ", vacancy and management" : ""} it&apos;s{" "}
              <span style={{ fontFamily: FONT_FAMILY.mono }}>{formatPercent(yields.netYieldPercent)}</span>.
              {realRent !== null && (
                <span style={{ color: COLORS.inkMuted }}>
                  {" "}RentCast estimates {formatCurrency(realRent)}/mo for this address against {assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent ? "the starting figure of" : "your"} {formatCurrency(assumptions.monthlyRent)}.
                </span>
              )}
            </>
          }
          how={`Gross yield = 12 months of rent ÷ purchase price. Net yield = net operating income (rent less ${assumptions.vacancyPercent}% vacancy, ${assumptions.managementPercent}% management, property tax, insurance, HOA and maintenance) ÷ total acquisition cost (price, closing costs and renovation). Neither includes the mortgage.`}
          onOpen={() => onNavigate("financial")}
          openLabel="Adjust rent & costs"
        />
        <MetricRow
          label="Estimated monthly cash flow"
          figure={`${formatSignedCurrency(cashFlow)}`}
          figureColor={cashFlow >= 0 ? COLORS.moss : COLORS.clay}
          context={
            <>
              {formatCurrency(assumptions.monthlyRent)} rent against {formatCurrency(assumptions.monthlyRent - cashFlow)} of mortgage
              {assumptions.vacancyPercent > 0 || assumptions.managementPercent > 0 ? ", running costs, vacancy and management" : " and running costs"} — {cashFlow >= 0 ? "the rent carries the property." : "you'd be topping it up each month."}
            </>
          }
          how={`Rent minus the monthly mortgage payment (${formatCurrency(financing.monthlyMortgagePayment)}), property tax (${formatCurrency(financing.monthlyPropertyTax)}), insurance (${formatCurrency(financing.monthlyInsurance)}), HOA (${formatCurrency(financing.monthlyHoa)}) maintenance (${formatCurrency(financing.monthlyMaintenance)}), vacancy (${formatCurrency(financing.monthlyVacancyLoss)}) and management (${formatCurrency(financing.monthlyManagement)}).`}
          onOpen={() => onNavigate("financial")}
          openLabel="Open the investment model"
        />
        <MetricRow
          label="Annual return on your cash"
          figure={annualReturnPercent === null ? "—" : formatSignedPercent(annualReturnPercent)}
          figureColor={annualReturnPercent !== null && annualReturnPercent < 0 ? COLORS.clay : undefined}
          context={
            annualReturnPercent === null
              ? "No cash goes in at these numbers, so there is no return on it to show."
              : `${formatSignedCurrency(cashFlow * 12)} a year on ${formatCurrency(baseCase.totalCashInvested)} of cash, before any change in value.`
          }
          how="Twelve months of cash flow ÷ the cash you put in (down payment, closing costs and renovation). Also called cash-on-cash return. It leaves out appreciation and the loan you pay down."
          onOpen={() => onNavigate("financial")}
          openLabel="Open the investment model"
        />
        <MetricRow
          label="Equity on day one"
          figure={dayOneEquity === null ? "—" : formatEstimate(dayOneEquity.equity)}
          figureColor={dayOneEquity !== null && dayOneEquity.equity < 0 ? COLORS.clay : undefined}
          context={
            dayOneEquity === null
              ? "Needs a value estimate."
              : `${dayOneEquity.equitySharePercent.toFixed(0)}% of the estimated value, after a ${formatCurrency(dayOneEquity.loanBalance)} loan.`
          }
          how="Estimated market value minus the loan on the day you buy. It moves with the estimate, so it is only as reliable as the valuation."
          onOpen={() => onNavigate("financial")}
          openLabel="Adjust the down payment"
        />
        <MetricRow
          label={`Potential return over ${assumptions.holdingYears} years`}
          figure={formatSignedPercent(baseCase.roiPercent, 0)}
          figureColor={baseCase.netProfit >= 0 ? COLORS.ink : COLORS.clay}
          context={
            <>
              Expected case: {formatSignedCurrency(baseCase.netProfit)} net profit before tax on {formatCurrency(baseCase.totalCashInvested)} of cash invested,
              assuming {formatPercent(assumptions.annualAppreciationPercent)} a year appreciation and a sale at the end.
            </>
          }
          how={`Sale proceeds after selling costs and paying off the remaining loan, plus all rental cash flow over the hold, minus the cash you put in (down payment, closing costs and renovation). Divided by that cash invested. ${rentAndCostSentence(assumptions)} See Scenarios for the conservative and optimistic cases. A projection, not a guaranteed outcome.`}
          onOpen={() => onNavigate("simulator")}
          openLabel="Compare scenarios"
        />
      </div>
    </section>
  );
}
