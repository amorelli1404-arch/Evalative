"use client";

/**
 * components/dashboard/MonthlyRentSplit.tsx
 *
 * One month's rent as a single bar: the mortgage, running costs, management
 * and vacancy laid end to end, with a line where the rent runs out. Amounts
 * are the monthly figures from calculateFinancing via useWorkspaceMetrics.
 */

import type { CSSProperties } from "react";
import { allocateMonthlyRent, type OutgoingKey, type RentAllocation } from "../../lib/rentAllocation";
import { useAssumptions } from "./AssumptionsContext";
import { Card } from "./cards";
import { COLORS, TYPE, inkFill } from "./theme";
import { formatCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

/** Each part has a gray of its own for paper. */
const OUTGOING_COPY: Record<OutgoingKey, { label: string; color: string; ink: string }> = {
  mortgage: { label: "Mortgage", color: COLORS.ink, ink: "#111" },
  runningCosts: { label: "Tax, insurance, HOA, upkeep", color: COLORS.slate, ink: "#555" },
  management: { label: "Management", color: COLORS.ochre, ink: "#888" },
  vacancy: { label: "Empty months", color: COLORS.lineStrong, ink: "#b4b4b4" },
};
const LEFT_INK = "#d6d6d6";
const SHORT_INK = "#111";

const segmentStyle = (share: number, { color, ink }: { color: string; ink: string }): CSSProperties => ({ width: `${share * 100}%`, ...inkFill(color, ink), borderRight: `2px solid ${COLORS.paper}` });

function RentBar({ allocation, summary }: { allocation: RentAllocation; summary: string }) {
  const isShort = allocation.shortfall > 0;
  return (
    <div className={`relative ${isShort ? "pt-6" : ""}`} role="img" aria-label={summary}>
      <div className="flex overflow-hidden" style={{ height: 16, borderRadius: 4 }}>
        {allocation.segments.map((segment) => (
          <div key={segment.key} className="ws-grow ws-print-ink" style={segmentStyle(segment.share, OUTGOING_COPY[segment.key])} />
        ))}
        {!isShort && <div className="ws-grow ws-print-ink" style={{ width: `${(allocation.surplus / allocation.scale) * 100}%`, ...inkFill(COLORS.moss, LEFT_INK) }} />}
      </div>
      {isShort && (
        <>
          <div className="ws-print-ink absolute" style={{ left: `${allocation.rentShare * 100}%`, top: 4, bottom: -6, width: 2, ...inkFill(COLORS.clay, SHORT_INK) }} />
          <span className="absolute top-0 whitespace-nowrap" style={{ ...TYPE.source, right: `${(1 - allocation.rentShare) * 100}%`, paddingRight: 6, color: COLORS.clay }}>
            Rent ends here
          </span>
        </>
      )}
    </div>
  );
}

function Amount({ label, color, ink, amount, isResult = false }: { label: string; color: string; ink: string; amount: number; isResult?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2" style={{ borderTop: `1px solid ${isResult ? COLORS.lineStrong : COLORS.hairline}` }}>
      <dt className="flex items-center gap-2" style={{ ...TYPE.caption, fontWeight: isResult ? 600 : 400, color: isResult ? COLORS.ink : COLORS.inkMuted }}>
        <span aria-hidden="true" className="ws-print-ink inline-block shrink-0" style={{ width: 9, height: 9, borderRadius: 2, ...inkFill(color, ink) }} />
        {label}
      </dt>
      <dd className="tabular-nums" style={{ ...TYPE.caption, fontWeight: isResult ? 600 : 500, color: isResult ? color : COLORS.ink }}>{formatCurrency(amount)}</dd>
    </div>
  );
}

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
  const outcome = isShort ? `${formatCurrency(allocation.shortfall)} short each month.` : `${formatCurrency(allocation.surplus)} left each month.`;
  const summary = `Outgoings of ${formatCurrency(allocation.totalOutgoings)} against ${formatCurrency(assumptions.monthlyRent)} of rent: ${outcome}`;

  return (
    <Card titleId="rent-split-title" title="Where a month's rent goes" description={summary}>
      <RentBar allocation={allocation} summary={summary} />
      <dl className="mt-4">
        {allocation.segments.map((segment) => (
          <Amount key={segment.key} {...OUTGOING_COPY[segment.key]} amount={segment.amount} />
        ))}
        <Amount
          isResult
          label={isShort ? "Short each month" : "Left each month"}
          color={isShort ? COLORS.clay : COLORS.moss}
          ink={isShort ? SHORT_INK : LEFT_INK}
          amount={isShort ? allocation.shortfall : allocation.surplus}
        />
      </dl>
    </Card>
  );
}
