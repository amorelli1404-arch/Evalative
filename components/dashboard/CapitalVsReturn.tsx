"use client";

/**
 * components/dashboard/CapitalVsReturn.tsx
 *
 * Bars on one dollar scale: the cash invested, what the owner adds in years
 * the rent falls short, and what comes back by the end of the holding period. All figures and widths come from
 * summarizeCapitalReturn (lib/capitalReturn.ts).
 */

import type { CSSProperties } from "react";
import type { CapitalReturnSegment, CapitalReturnSummary } from "../../lib/capitalReturn";
import { Card } from "./cards";
import { COLORS, FONT_FAMILY } from "./theme";
import { SourceNote, formatCurrency, formatSignedCurrency } from "./ui";

const SEGMENT_LABEL: Record<CapitalReturnSegment["key"], string> = {
  sale_proceeds: "Sale proceeds, after the loan and selling costs",
  rental_cash_flow: "Left over from the rent, in years it covers the costs",
};

const segmentColor = (segment: CapitalReturnSegment) =>
  segment.isDeduction ? COLORS.clay : segment.key === "sale_proceeds" ? COLORS.accent : COLORS.moss;

function Bar({ label, value, widthPercent, color }: { label: string; value: string; widthPercent: number; color: string }) {
  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-4 mb-1.5">
        <span className="text-[14px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</span>
        <span className="text-sm tabular-nums shrink-0" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{value}</span>
      </div>
      <div aria-hidden="true" className="ws-print-band" style={{ height: 8, backgroundColor: COLORS.hairline }}>
        <div className="ws-grow-x ws-print-mark h-full" style={{ "--ws-p": widthPercent / 100, backgroundColor: color } as CSSProperties} />
      </div>
    </div>
  );
}

export default function CapitalVsReturn({ summary }: { summary: CapitalReturnSummary | null }) {
  if (summary === null) return null;
  const { holdingYears, cashInvested, cashAddedLater, netProfit, segments } = summary;
  return (
    <Card
      titleId="capital-return-title"
      title="Cash in, cash out"
      description={`${formatCurrency(cashInvested)} at the start, ${cashAddedLater > 0 ? `${formatCurrency(cashAddedLater)} added later, ` : ""}${formatCurrency(Math.abs(netProfit))} ${netProfit >= 0 ? "profit" : "loss"} after ${holdingYears} ${holdingYears === 1 ? "year" : "years"}.`}
    >
      <Bar label="Cash invested at the start" value={formatCurrency(cashInvested)} widthPercent={summary.investedWidthPercent} color={COLORS.ink} />
      {cashAddedLater > 0 && <Bar label="Added later, in years the rent falls short" value={formatCurrency(cashAddedLater)} widthPercent={summary.addedWidthPercent} color={COLORS.ink} />}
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
        <SourceNote>A model estimate from your inputs: the expected case, with the property sold at the end.</SourceNote>
      </div>
    </Card>
  );
}
