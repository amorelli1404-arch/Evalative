"use client";

/**
 * components/dashboard/MonthlyRentSplit.tsx
 *
 * One month's rent as a single bar: the mortgage, running costs, management
 * and vacancy laid end to end, with a line where the rent runs out. Amounts
 * are the monthly figures from calculateFinancing via useWorkspaceMetrics.
 */

import { allocateMonthlyRent, type OutgoingKey } from "../../lib/rentAllocation";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, formatCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const OUTGOING_COPY: Record<OutgoingKey, { label: string; color: string }> = {
  mortgage: { label: "Mortgage", color: COLORS.ink },
  runningCosts: { label: "Tax, insurance, HOA, upkeep", color: COLORS.inkMuted },
  management: { label: "Management", color: COLORS.ochre },
  vacancy: { label: "Vacancy", color: COLORS.inkFaint },
};

export default function MonthlyRentSplit({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { financing } = metrics;
  const allocation = allocateMonthlyRent({
    monthlyRent: assumptions.monthlyRent,
    mortgage: financing.monthlyMortgagePayment,
    runningCosts: financing.monthlyHoa + financing.monthlyInsurance + financing.monthlyMaintenance + financing.monthlyPropertyTax,
    management: financing.monthlyManagement,
    vacancy: financing.monthlyVacancyLoss,
  });
  if (!allocation) return null;

  const isShort = allocation.shortfall > 0;
  const summary = isShort
    ? `Outgoings of ${formatCurrency(allocation.totalOutgoings)} against ${formatCurrency(assumptions.monthlyRent)} of rent: ${formatCurrency(allocation.shortfall)} short each month.`
    : `Outgoings of ${formatCurrency(allocation.totalOutgoings)} against ${formatCurrency(assumptions.monthlyRent)} of rent: ${formatCurrency(allocation.surplus)} left each month.`;

  return (
    <section aria-label="Where a month's rent goes" className="py-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <Eyebrow>Where a month&apos;s rent goes</Eyebrow>
      <div className="relative mt-5" role="img" aria-label={summary}>
        <div className="flex" style={{ height: 14 }}>
          {allocation.segments.map((segment) => (
            <div key={segment.key} className="ws-grow" style={{ width: `${segment.share * 100}%`, backgroundColor: OUTGOING_COPY[segment.key].color, borderRight: `2px solid ${COLORS.canvas}` }} />
          ))}
          {!isShort && <div className="ws-grow" style={{ width: `${(allocation.surplus / allocation.scale) * 100}%`, backgroundColor: COLORS.moss }} />}
        </div>
        {isShort && (
          <>
            <div className="absolute" style={{ left: `${allocation.rentShare * 100}%`, top: -8, bottom: -8, width: 2, backgroundColor: COLORS.clay }} />
            <span className="absolute text-[10.5px] uppercase whitespace-nowrap" style={{ right: `${(1 - allocation.rentShare) * 100}%`, top: -22, paddingRight: 6, fontFamily: FONT_FAMILY.body, letterSpacing: "0.1em", color: COLORS.clay }}>
              Rent ends here
            </span>
          </>
        )}
      </div>
      <dl className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
        {allocation.segments.map((segment) => (
          <div key={segment.key}>
            <dt className="flex items-center gap-1.5 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <span aria-hidden="true" className="inline-block shrink-0" style={{ width: 8, height: 8, backgroundColor: OUTGOING_COPY[segment.key].color }} />
              {OUTGOING_COPY[segment.key].label}
            </dt>
            <dd className="mt-0.5 text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatCurrency(segment.amount)}</dd>
          </div>
        ))}
        <div>
          <dt className="flex items-center gap-1.5 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            <span aria-hidden="true" className="inline-block shrink-0" style={{ width: 8, height: 8, backgroundColor: isShort ? COLORS.clay : COLORS.moss }} />
            {isShort ? "Short each month" : "Left each month"}
          </dt>
          <dd className="mt-0.5 text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: isShort ? COLORS.clay : COLORS.moss }}>{formatCurrency(isShort ? allocation.shortfall : allocation.surplus)}</dd>
        </div>
      </dl>
    </section>
  );
}
