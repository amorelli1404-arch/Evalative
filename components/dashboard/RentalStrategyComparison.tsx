"use client";

/**
 * components/dashboard/RentalStrategyComparison.tsx
 *
 * Long-term against short-term rental, side by side. The long-term column uses
 * the shared assumptions (rent, vacancy, management); the short-term column
 * is modelled purely from inputs the user types here: no short-term
 * rental data source is connected, so the inputs start empty rather than
 * pretending to know local nightly rates or occupancy.
 */

import { useState } from "react";
import { calculateShortTermRental, compareRentalStrategies, type ShortTermRentalInput } from "../../lib/rentalAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { NumberField, SectionTitle, SourceNote, StatRow, Text, formatCurrency, formatSignedCurrency } from "./ui";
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
  { key: "managementPercent", label: "Management (%)", step: 1 },
  { key: "monthlyUtilities", label: "Utilities and supplies ($/mo)", step: 10 },
];

/** A cost is subtracted; none at all has no sign. */
function cost(value: number): string {
  return formatSignedCurrency(-value).replace(/^\+/, "");
}

function Column({
  title, tag, rows, cashFlow, muted = false,
}: { title: string; tag: string; rows: [string, string][]; cashFlow: number | null; muted?: boolean }) {
  return (
    <div>
      <SectionTitle className="">{title}</SectionTitle>
      <p className="mb-2 mt-0.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{tag}</p>
      {rows.map(([label, value]) => (
        <StatRow key={label} label={label} value={value} color={muted ? COLORS.inkFaint : COLORS.ink} />
      ))}
      <div className="flex items-baseline justify-between gap-4 pt-4">
        <span className="text-[15px] font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>Annual cash flow</span>
        <span className="text-[30px] leading-none" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, color: cashFlow === null ? COLORS.inkFaint : cashFlow >= 0 ? COLORS.moss : COLORS.clay }}>
          {cashFlow === null ? "Not yet" : formatSignedCurrency(cashFlow)}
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
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-4">
        <SectionTitle className="mb-2">Short-term inputs</SectionTitle>
        <Text className="mb-5">
          No short-term rental data source is connected, so Evalative does not guess local nightly rates or occupancy.
          Enter figures from your own research to compare.
        </Text>
        <div className="grid grid-cols-2 gap-3">
          {STR_FIELDS.map((f) => (
            <NumberField key={f.key} label={f.label} value={str[f.key]} step={f.step} min={0} onChange={(v) => setStr((prev) => ({ ...prev, [f.key]: v }))} />
          ))}
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          <Column
            title="Long-term rental"
            tag="From your assumptions"
            rows={[
              ["Rent collected", `${formatCurrency(comparison.longTerm.revenue)}/yr`],
              ["Vacancy assumed", `${assumptions.vacancyPercent}%`],
              ["Management", cost(comparison.longTerm.strategyCosts)],
              ["Running costs and mortgage", cost(shared)],
            ]}
            cashFlow={comparison.longTerm.annualCashFlow}
          />
          <Column
            title="Short-term rental"
            tag="Modeled from your inputs"
            muted={!strReady}
            rows={[
              ["Booking revenue", strReady ? `${formatCurrency(shortTerm.grossRevenue)}/yr` : "—"],
              ["Nights booked", strReady ? `${Math.round(shortTerm.nightsBooked)} of 365` : "—"],
              ["Cleaning, fees, management, utilities", strReady ? cost(comparison.shortTerm.strategyCosts) : "—"],
              ["Running costs and mortgage", cost(shared)],
            ]}
            cashFlow={strReady ? comparison.shortTerm.annualCashFlow : null}
          />
        </div>

        <div className="mt-8 pt-5" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }} aria-live="polite">
          {strReady ? (
            <p className="text-lg leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              At these inputs a short-term rental would earn{" "}
              <strong style={{ fontWeight: 600, color: comparison.difference >= 0 ? COLORS.moss : COLORS.clay }}>
                {formatCurrency(Math.abs(comparison.difference))}
              </strong>{" "}
              a year {comparison.difference >= 0 ? "more" : "less"} than a long-term rental.
            </p>
          ) : (
            <Text tone="ink">Enter a nightly rate, occupancy and average stay to compare the two strategies.</Text>
          )}
        </div>
        <div className="mt-4">
          <SourceNote>
            Risk differs as much as return: short-term income swings with season, reviews and local licensing rules,
            and needs furnishing and more of your time; a long-term rental trades upside for steadier income. Check local
            short-term rental regulations before relying on this.
          </SourceNote>
        </div>
      </div>
    </div>
  );
}
