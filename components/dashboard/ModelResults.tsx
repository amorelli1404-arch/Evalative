"use client";

/**
 * components/dashboard/ModelResults.tsx
 *
 * What the inputs add up to, on one card that stays in view beside them.
 * Every figure is read from useWorkspaceMetrics or a tested helper in lib/;
 * nothing is computed here. All results are before tax.
 */

import { useMemo, type ReactNode } from "react";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { breakEvenSaleYear, breakEvenSaleYearBeyondHold } from "../../lib/holdingProjection";
import { toInvestmentScenarioInputs, type InvestmentScenarioOutput } from "../../lib/premiumTypes";
import { breakEvenSalePrice } from "../../lib/salePrice";
import { useAssumptions } from "./AssumptionsContext";
import { Card, ChangingFigure, TONE, signTone, type Tone } from "./cards";
import { COLORS, TYPE } from "./theme";
import { Disclosure, StatRow, formatCurrency, formatSignedCurrency } from "./ui";
import { useDebouncedValue } from "./useDebouncedValue";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

/** Long enough that a moving slider is announced once, when it rests. */
const ANNOUNCE_DELAY_MS = 800;

export const yearCount = (years: number) => `${years} ${years === 1 ? "year" : "years"}`;
export const formatPayback = (years: number | null) => (years === null ? "Never" : `${years.toFixed(1)} yrs`);
const formatSaleYear = (year: number) => `Year ${Number(year.toFixed(1))}`;

function breakEvenPriceSentence(price: number | null, hold: string): string {
  if (price === null) return `No sale price covers it after ${hold}`;
  if (price === 0) return `After ${hold} the rent already covers it`;
  return `Or a sale at ${formatCurrency(price)} after ${hold}`;
}

function ResultRow({ label, detail, tone = "neutral", children }: { label: string; detail: string; tone?: Tone; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <dt className="min-w-0">
        <span className="block" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>{label}</span>
        <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{detail}</span>
      </dt>
      <dd className="shrink-0 text-right tabular-nums" style={{ ...TYPE.subTitle, fontSize: "1.1875rem", color: TONE[tone].fg }}>{children}</dd>
    </div>
  );
}

function BreakEvenYear({ inHold, later }: { inHold: number | null; later: number | null }) {
  if (inHold === 0) return <>From day one</>;
  const year = inHold ?? later;
  return year === null ? <>Not reached</> : <ChangingFigure value={year} format={formatSaleYear} />;
}

/** The first year at which selling gets the cash back, looked for past the hold when it does not come within it. */
function useBreakEvenYears(metrics: WorkspaceMetrics): { inHold: number | null; later: number | null } {
  const { assumptions } = useAssumptions();
  const inHold = useMemo(() => breakEvenSaleYear(metrics.holdingProjection), [metrics.holdingProjection]);
  const later = useMemo(() => (inHold === null ? breakEvenSaleYearBeyondHold(toInvestmentScenarioInputs(assumptions)) : null), [inHold, assumptions]);
  return { inHold, later };
}

function KeyResults({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { baseCase } = metrics;
  const { inHold, later } = useBreakEvenYears(metrics);
  const hold = yearCount(assumptions.holdingYears);
  const breakEvenPrice = breakEvenPriceSentence(breakEvenSalePrice(baseCase, assumptions.sellingCostPercent), hold);
  return (
    <dl className="mt-4">
      <ResultRow label="Expected profit" detail={`If sold after ${hold}, before tax`} tone={signTone(baseCase.netProfit)}>
        <ChangingFigure value={baseCase.netProfit} format={formatSignedCurrency} />
      </ResultRow>
      <ResultRow label="Cash you put in" detail="Down payment, closing costs and renovation">
        <ChangingFigure value={baseCase.totalCashInvested} format={formatCurrency} />
      </ResultRow>
      <ResultRow label="When a sale gets your money back" detail={later === null ? breakEvenPrice : `After you plan to sell. ${breakEvenPrice}`}>
        <BreakEvenYear inHold={inHold} later={later} />
      </ResultRow>
    </dl>
  );
}

/** The rest of the results. The two returns on the cash cover different times, so each is named by its own. */
function MoreResults({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { baseCase, yields } = metrics;
  return (
    <>
      <p className="mt-1" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>Return on the money you put in</p>
      <StatRow label={`Total over ${yearCount(assumptions.holdingYears)}`} value={formatSignedPercent(baseCase.roiPercent)} color={TONE[signTone(baseCase.roiPercent ?? 0)].fg} />
      {baseCase.cashAddedLater > 0 && (
        <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          Counts the {formatCurrency(baseCase.totalCashInvested)} at the start and the {formatCurrency(baseCase.cashAddedLater)} you would add along the way to cover the costs.
        </p>
      )}
      <StatRow label="First year" value={formatSignedPercent(baseCase.cashOnCashReturnPercent)} color={TONE[signTone(baseCase.cashOnCashReturnPercent ?? 0)].fg} />
      <p className="mt-3" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>Rent against the price</p>
      <StatRow label="Return before costs" value={formatPercent(yields.grossYieldPercent)} />
      <StatRow label="Return after costs" value={formatPercent(yields.netYieldPercent)} />
      <StatRow label="Years for rent to pay you back" value={formatPayback(baseCase.breakevenYears)} />
      <p className="mt-3">
        Cash flow, yields and payback use the first year&apos;s figures. Break-even counts selling costs, the loan and the cash
        flow up to the sale. All of it follows from your figures.
      </p>
    </>
  );
}

/** `footer`: a line of the page's own under the figures, e.g. whether these numbers are saved. */
export default function ModelResults({ metrics, footer }: { metrics: WorkspaceMetrics; footer?: ReactNode }) {
  const { assumptions } = useAssumptions();
  const { baseCase } = metrics;
  return (
    <Card titleId="model-results-title" title="Results" tag="Estimate">
      <p style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.inkMuted }}>Money left each month, after the mortgage</p>
      <p className="mt-1" style={{ ...TYPE.heroFigure, color: TONE[signTone(baseCase.monthlyCashFlow)].fg }}>
        <ChangingFigure value={baseCase.monthlyCashFlow} format={formatSignedCurrency} />
      </p>
      <p className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {formatCurrency(assumptions.monthlyRent)} rent − {formatCurrency(assumptions.monthlyRent - baseCase.monthlyCashFlow)} of mortgage, running
        costs, empty months and management. {formatSignedCurrency(baseCase.annualCashFlow)} a year.
      </p>
      <KeyResults metrics={metrics} />
      <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>A model estimate, not a forecast.</p>
      {footer && <div className="mt-3">{footer}</div>}
      <Disclosure summary="Returns, and how this is worked out" isOpenInPrint><MoreResults metrics={metrics} /></Disclosure>
    </Card>
  );
}

/** Reads the headline results out once the inputs have rested. Silent until something changes. */
export function ResultAnnouncement({ output, holdingYears }: { output: InvestmentScenarioOutput; holdingYears: number }) {
  const sentence = `Monthly cash flow: ${formatSignedCurrency(output.monthlyCashFlow)}. Expected profit if sold after ${yearCount(holdingYears)}: ${formatSignedCurrency(output.netProfit)}. Return on all the money you put in: ${formatSignedPercent(output.roiPercent)}.`;
  return <p role="status" aria-live="polite" className="sr-only no-print">{useDebouncedValue(sentence, ANNOUNCE_DELAY_MS)}</p>;
}
