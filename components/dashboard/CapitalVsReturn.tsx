"use client";

/**
 * components/dashboard/CapitalVsReturn.tsx
 *
 * Bars on one dollar scale: the cash you put in, and what comes back by the
 * end of the holding period. All figures and widths come from
 * summarizeCapitalReturn (lib/capitalReturn.ts).
 */

import type { CSSProperties } from "react";
import type { CapitalReturnSegment, CapitalReturnSummary } from "../../lib/capitalReturn";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, formatCurrency, formatSignedCurrency } from "./ui";

const SEGMENT_LABEL: Record<CapitalReturnSegment["key"], string> = {
  sale_proceeds: "Sale proceeds, after the loan and selling costs",
  rental_cash_flow: "Rental cash flow over the hold",
};

const segmentColor = (segment: CapitalReturnSegment) =>
  segment.isDeduction ? COLORS.clay : segment.key === "sale_proceeds" ? COLORS.gold : COLORS.moss;

function Bar({ label, value, widthPercent, color }: { label: string; value: string; widthPercent: number; color: string }) {
  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-4 mb-1.5">
        <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</span>
        <span className="text-sm tabular-nums shrink-0" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{value}</span>
      </div>
      <div aria-hidden="true" style={{ height: 8, backgroundColor: COLORS.hairline }}>
        <div className="ws-grow-x h-full" style={{ "--ws-p": widthPercent / 100, backgroundColor: color } as CSSProperties} />
      </div>
    </div>
  );
}

export default function CapitalVsReturn({ summary }: { summary: CapitalReturnSummary | null }) {
  if (summary === null) return null;
  const { holdingYears, cashInvested, netProfit, segments } = summary;
  return (
    <section aria-labelledby="capital-return-title" className="mt-10">
      <Eyebrow className="mb-1">Cash in, cash out</Eyebrow>
      <h3 id="capital-return-title" className="mb-4" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.35rem", lineHeight: 1.2, color: COLORS.ink }}>
        {formatCurrency(cashInvested)} in, {formatCurrency(Math.abs(netProfit))} {netProfit >= 0 ? "profit" : "loss"} after {holdingYears} {holdingYears === 1 ? "year" : "years"}.
      </h3>
      <Bar label="Cash you put in" value={formatCurrency(cashInvested)} widthPercent={summary.investedWidthPercent} color={COLORS.ink} />
      {segments.map((segment) => (
        <Bar
          key={segment.key}
          label={`${SEGMENT_LABEL[segment.key]}${segment.isDeduction ? " (takes money away)" : ""}`}
          value={formatSignedCurrency(segment.amount)}
          widthPercent={segment.widthPercent}
          color={segmentColor(segment)}
        />
      ))}
      <div className="mt-2">
        <SourceNote>A model estimate from your inputs: the base case, sold at the end of the hold.</SourceNote>
      </div>
    </section>
  );
}
