"use client";

/**
 * components/dashboard/RentalStrategyComparison.tsx
 *
 * Long-term let vs short-term let, side by side. The long-term column uses
 * the shared assumptions (rent, vacancy, management); the short-term column
 * is modelled purely from inputs the user types here -- no short-term
 * rental data source is connected, so the inputs start empty rather than
 * pretending to know local nightly rates or occupancy.
 */

import { useState } from "react";
import { calculateShortTermRental, compareRentalStrategies, type ShortTermRentalInput } from "../../lib/rentalAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, NumberField, SourceNote, formatCurrency, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const EMPTY_STR: ShortTermRentalInput = {
  nightlyRate: 0,
  occupancyPercent: 0,
  averageStayNights: 0,
  cleaningCostPerStay: 0,
  platformFeePercent: 0,
  managementPercent: 0,
  monthlyUtilities: 0,
};

const STR_FIELDS: { key: keyof ShortTermRentalInput; label: string; step: number }[] = [
  { key: "nightlyRate", label: "Average nightly rate ($)", step: 5 },
  { key: "occupancyPercent", label: "Occupancy (% of nights)", step: 1 },
  { key: "averageStayNights", label: "Average stay (nights)", step: 0.5 },
  { key: "cleaningCostPerStay", label: "Cleaning per stay ($)", step: 5 },
  { key: "platformFeePercent", label: "Platform fee (% of revenue)", step: 0.5 },
  { key: "managementPercent", label: "Short-let management (%)", step: 1 },
  { key: "monthlyUtilities", label: "Utilities & supplies ($/mo)", step: 10 },
];

function Column({
  title, tag, rows, cashFlow, muted = false,
}: { title: string; tag: string; rows: [string, string][]; cashFlow: number | null; muted?: boolean }) {
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <span className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{title}</span>
        <span className="text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>{tag}</span>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2 text-sm" style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          <span>{label}</span>
          <span style={{ fontFamily: FONT_FAMILY.mono, color: muted ? COLORS.inkFaint : COLORS.ink }}>{value}</span>
        </div>
      ))}
      <div className="flex justify-between items-baseline gap-4 pt-4">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>Annual cash flow</span>
        <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: cashFlow === null ? COLORS.inkFaint : cashFlow >= 0 ? COLORS.moss : COLORS.clay }}>
          {cashFlow === null ? "—" : formatSignedCurrency(cashFlow)}
        </span>
      </div>
    </div>
  );
}

export default function RentalStrategyComparison({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const [str, setStr] = useState<ShortTermRentalInput>(EMPTY_STR);
  const { yields } = metrics;

  const shortTerm = calculateShortTermRental(str);
  const comparison = compareRentalStrategies({
    longTerm: { annualRent: yields.annualRent, vacancyPercent: assumptions.vacancyPercent, managementPercent: assumptions.managementPercent },
    shortTerm,
    annualOwnershipCosts: yields.annualOperatingCosts,
    annualDebtService: yields.annualDebtService,
  });
  const strReady = str.nightlyRate > 0 && str.occupancyPercent > 0 && str.averageStayNights > 0;
  const shared = yields.annualOperatingCosts + yields.annualDebtService;

  return (
    <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
      <div className="lg:col-span-4">
        <Eyebrow>Short-let inputs</Eyebrow>
        <p className="text-sm mb-5 leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          No short-term rental data source is connected, so Evalative does not guess local nightly rates or occupancy.
          Enter figures from your own research to compare.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {STR_FIELDS.map((f) => (
            <NumberField key={f.key} label={f.label} value={str[f.key]} step={f.step} min={0} onChange={(v) => setStr((prev) => ({ ...prev, [f.key]: v }))} />
          ))}
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="grid md:grid-cols-2 gap-x-10">
          <Column
            title="Long-term let"
            tag="Your assumptions"
            rows={[
              ["Rent collected", `${formatCurrency(comparison.longTerm.revenue)}/yr`],
              [`Vacancy assumed`, `${assumptions.vacancyPercent}%`],
              ["Management", `−${formatCurrency(comparison.longTerm.strategyCosts)}`],
              ["Running costs & mortgage", `−${formatCurrency(shared)}`],
            ]}
            cashFlow={comparison.longTerm.annualCashFlow}
          />
          <Column
            title="Short-term let"
            tag="Modelled from your inputs"
            muted={!strReady}
            rows={[
              ["Booking revenue", strReady ? `${formatCurrency(shortTerm.grossRevenue)}/yr` : "—"],
              ["Nights booked", strReady ? `${Math.round(shortTerm.nightsBooked)} of 365` : "—"],
              ["Cleaning, fees, management, utilities", strReady ? `−${formatCurrency(comparison.shortTerm.strategyCosts)}` : "—"],
              ["Running costs & mortgage", `−${formatCurrency(shared)}`],
            ]}
            cashFlow={strReady ? comparison.shortTerm.annualCashFlow : null}
          />
        </div>

        <div className="mt-8 pt-5" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
          {strReady ? (
            <p className="text-base leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              At these inputs a short let would earn{" "}
              <span style={{ fontFamily: FONT_FAMILY.mono, color: comparison.difference >= 0 ? COLORS.moss : COLORS.clay }}>
                {formatCurrency(Math.abs(comparison.difference))}
              </span>{" "}
              a year {comparison.difference >= 0 ? "more" : "less"} than a long-term let.
            </p>
          ) : (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Enter a nightly rate, occupancy and average stay to compare the two strategies.
            </p>
          )}
          <div className="mt-4">
            <SourceNote>
              Risk differs as much as return: short-let income swings with season, reviews and local licensing rules,
              and needs furnishing and more of your time; a long-term let trades upside for steadier income. Check local
              short-term rental regulations before relying on this.
            </SourceNote>
          </div>
        </div>
      </div>
    </div>
  );
}
