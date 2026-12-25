"use client";

/**
 * components/dashboard/FinancialOverview.tsx
 *
 * The money side of the analysis: where each month's rent goes, and what the
 * purchase adds up to, from its yields to the whole holding period -- each
 * figure once, with what it means here and how it was calculated.
 * Every number comes from useWorkspaceMetrics (the same engines the
 * Investment section uses); the only extra read is RentCast's real rent
 * estimate, shown purely as a comparison against the user's rent assumption
 * when it exists.
 */

import type { ReactNode } from "react";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { rentAndCostSentence } from "../../lib/growthCopy";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { useAssumptions } from "./AssumptionsContext";
import { Card, SecondaryButton, TONE, signTone, type Tone } from "./cards";
import CashFlowWaterfall from "./money/CashFlowWaterfall";
import ProvenanceTag from "./ProvenanceTag";
import { MissingLink } from "./verdict/MissingList";
import Term from "./Term";
import { COLORS, TYPE } from "./theme";
import { Disclosure, SectionHeader, SourceNote, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

function OutcomeRow({ label, figure, tone = "neutral", tag, context }: { label: ReactNode; figure: string; tone?: Tone; tag?: ReactNode; context: ReactNode }) {
  return (
    <div className="py-3 first:pt-0" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <dt style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums" style={{ ...TYPE.stat, color: TONE[tone].fg }}>{figure}{tag}</dd>
      <dd className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{context}</dd>
    </div>
  );
}

/** What the purchase comes to: the two yields, the cash return, the equity on day one, and the whole holding period. */
function Outcomes({ metrics, onNavigate, className }: { metrics: WorkspaceMetrics; onNavigate: (tab: TabKey) => void; className?: string }) {
  const { assumptions } = useAssumptions();
  const { yields, baseCase, dayOneEquity, annualReturnPercent } = metrics;
  return (
    <Card title="The results" titleId="outcomes-title" tag="Estimate" className={className}>
      <dl>
        <OutcomeRow label={<Term term="grossYield">Return before costs</Term>} figure={formatPercent(yields.grossYieldPercent)} context="A year's rent against the price." />
        <OutcomeRow label={<Term term="netYield">Return after costs</Term>} figure={formatPercent(yields.netYieldPercent)} context="After running costs, before the mortgage." />
        <OutcomeRow
          label="Yearly return on your cash"
          figure={annualReturnPercent === null ? "—" : formatSignedPercent(annualReturnPercent)}
          tone={annualReturnPercent === null ? "neutral" : signTone(annualReturnPercent)}
          context={annualReturnPercent === null
            ? "No cash goes in at these numbers, so there is no return on it to show."
            : `${formatSignedCurrency(baseCase.monthlyCashFlow * 12)} a year on ${formatCurrency(baseCase.totalCashInvested)} of cash, before any change in value.`}
        />
        <OutcomeRow
          label="The part you own on day one"
          figure={dayOneEquity === null ? "—" : formatCurrency(roundEstimate(dayOneEquity.equity))}
          tone={dayOneEquity !== null && dayOneEquity.equity < 0 ? "negative" : "neutral"}
          context={dayOneEquity === null ? "Needs a value estimate." : dayOneEquity.equity < 0 ? `The ${formatCurrency(dayOneEquity.loanBalance)} loan would be larger than the estimated value.` : `${dayOneEquity.equitySharePercent.toFixed(0)}% of the estimated value, after a ${formatCurrency(dayOneEquity.loanBalance)} loan.`}
        />
        <OutcomeRow
          label={`Potential return over ${assumptions.holdingYears} years`}
          figure={formatSignedPercent(baseCase.roiPercent, 0)}
          tone={baseCase.netProfit < 0 ? "negative" : "neutral"}
          tag={<ProvenanceTag kind="estimate" label="Projection" />}
          context={`Expected case: a projected ${formatSignedCurrency(baseCase.netProfit)} net profit before tax on ${formatCurrency(baseCase.totalCashInvested)} of cash invested${baseCase.cashAddedLater > 0 ? ` and ${formatCurrency(baseCase.cashAddedLater)} added along the way` : ""}, assuming ${formatPercent(assumptions.annualAppreciationPercent)} a year home price growth and a sale at the end. Not a guaranteed outcome.`}
        />
      </dl>
      <div className="no-print mt-4 flex flex-wrap gap-2">
        <SecondaryButton size="md" onClick={() => onNavigate("simulator")}>Compare scenarios</SecondaryButton>
        <SecondaryButton size="md" onClick={() => onNavigate("financial")}>See all the figures</SecondaryButton>
      </div>
    </Card>
  );
}

/** How every figure on this part of the page is worked out, in one place. */
function Methods({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { financing, evidence } = metrics;
  const entries: { term: string; text: string }[] = [
    {
      term: "Estimated value",
      text: evidence.usingRealAvm
        ? "RentCast's computer estimate for this address, based on nearby market activity and property records. It is an estimate, not an appraisal."
        : "The average price per square foot of the similar homes you've included, multiplied by this home's living area.",
    },
    {
      term: "Gross and net yield",
      text: `Return before costs = 12 months of rent ÷ purchase price. Return after costs = rent left after running costs (rent less ${assumptions.vacancyPercent}% empty months, ${assumptions.managementPercent}% management, property tax, insurance, HOA and maintenance) ÷ total cost to buy (price, closing costs and renovation). Neither includes the mortgage.`,
    },
    {
      term: "Money left each month",
      text: `Rent minus the monthly mortgage payment (${formatCurrency(financing.monthlyMortgagePayment)}), property tax (${formatCurrency(financing.monthlyPropertyTax)}), insurance (${formatCurrency(financing.monthlyInsurance)}), HOA (${formatCurrency(financing.monthlyHoa)}), maintenance (${formatCurrency(financing.monthlyMaintenance)}), empty months (${formatCurrency(financing.monthlyVacancyLoss)}) and management (${formatCurrency(financing.monthlyManagement)}).`,
    },
    {
      term: "Yearly return on your cash",
      text: "Twelve months of cash flow ÷ the cash you put in (down payment, closing costs and renovation). Investors call this cash-on-cash return. It leaves out home price growth and the loan you pay down.",
    },
    { term: "The part you own on day one", text: "Estimated market value minus the loan on the day you buy. It moves with the estimate, so it is only as reliable as the valuation." },
    {
      term: `Return over ${assumptions.holdingYears} years`,
      text: `Sale proceeds after selling costs and paying off the remaining loan, plus all rental cash flow over the hold, minus the cash you put in (down payment, closing costs and renovation). Divided by that cash, plus any money you add in years the rent does not cover the costs. ${rentAndCostSentence(assumptions)} See Scenarios for the conservative and optimistic cases.`,
    },
  ];
  return (
    <Disclosure summary="How each figure is calculated">
      <dl className="grid gap-y-4">
        {entries.map((entry) => (
          <div key={entry.term}>
            <dt style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>{entry.term}</dt>
            <dd className="mt-0.5">{entry.text}</dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}

interface FinancialOverviewProps {
  metrics: WorkspaceMetrics;
  realRent: number | null;
  onNavigate: (tab: TabKey) => void;
  /** Leads to the one list of what is missing. */
  onShowMissing: () => void;
}

export default function FinancialOverview({ metrics, realRent, onNavigate, onShowMissing }: FinancialOverviewProps) {
  const { assumptions } = useAssumptions();
  const rentNote = realRent === null
    ? assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent ? "The rent is the model's starting figure." : "The rent is your own figure."
    : `RentCast estimates a rent of ${formatCurrency(realRent)} for this address.`;
  return (
    <section aria-labelledby="financial-overview-title">
      <SectionHeader
        id="financial-overview-title"
        title="What this home brings in, and what it costs."
        description="Worked out from your price, rent and loan. Change any of them and these figures change too."
        action={<TextAction onClick={() => onNavigate("financial")} className="no-print">Adjust rent and costs</TextAction>}
        className="mb-4"
      />
      <div className="grid items-start gap-4 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        <CashFlowWaterfall financing={metrics.financing} monthlyRent={assumptions.monthlyRent} className="lg:col-span-7" />
        <Outcomes metrics={metrics} onNavigate={onNavigate} className="lg:col-span-5 lg:row-span-2" />
        <div className="flex flex-col gap-1 lg:col-span-7">
        <SourceNote>
          {rentNote} {assumptions.downPaymentPercent}% down · {assumptions.interestRatePercent.toFixed(2)}% over {assumptions.loanTermYears} years · {assumptions.holdingYears}-year hold. {metrics.evidence.sourceLabel}
        </SourceNote>
        <MissingLink metrics={metrics} onShow={onShowMissing} />
          <Methods metrics={metrics} />
        </div>
      </div>
    </section>
  );
}
