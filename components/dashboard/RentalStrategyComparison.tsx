"use client";

/**
 * components/dashboard/RentalStrategyComparison.tsx
 *
 * Long-term let vs short-term let, side by side. The long-term column uses
 * the shared assumptions (rent, vacancy, management); the short-term column
 * is modeled purely from inputs the user types here -- no short-term
 * rental data source is connected, so the inputs start empty rather than
 * pretending to know local nightly rates or occupancy.
 */

import { useState } from "react";
import { calculateShortTermRental, compareRentalStrategies, type ShortTermRentalInput } from "../../lib/rentalAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, TONE, signTone } from "./cards";
import { COLORS, TYPE } from "./theme";
import { NumberField, SourceNote, formatCurrency, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import { useOpenProperty } from "./workspace/useOpenProperty";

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
  { key: "managementPercent", label: "Manager for short stays (%)", step: 1 },
  { key: "monthlyUtilities", label: "Utilities & supplies ($/mo)", step: 10 },
];

/** Money going out. Nothing going out is a plain $0, not a minus sign in front of it. */
const asCost = (amount: number): string => (Math.round(amount) > 0 ? `−${formatCurrency(amount)}` : formatCurrency(0));

const BLOCK = { backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" } as const;

interface StrategyProps {
  title: string;
  /** Where its figures come from. */
  source: string;
  rows: [string, string][];
  /** Null until there is enough to work it out. */
  cashFlow: number | null;
}

/** One way of letting the property: what comes in, what goes out, and what is left. Both sides list the same steps in the same order. */
function Strategy({ title, source, rows, cashFlow }: StrategyProps) {
  const isKnown = cashFlow !== null;
  return (
    <div className="flex flex-col p-4" style={BLOCK}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-2">
        <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h4>
        <span style={{ ...TYPE.source, color: COLORS.inkMuted }}>{source}</span>
      </div>
      <dl className="flex flex-1 flex-col">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2" style={{ ...TYPE.caption, borderBottom: `1px solid ${COLORS.hairline}`, color: COLORS.inkMuted }}>
            <dt>{label}</dt>
            <dd className="whitespace-nowrap" style={{ ...TYPE.figure, color: isKnown ? COLORS.ink : COLORS.inkFaint }}>{value}</dd>
          </div>
        ))}
        <div className="flex justify-between items-baseline gap-4 pt-3 mt-auto">
          <dt style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>Annual cash flow</dt>
          <dd style={{ ...TYPE.stat, color: isKnown ? TONE[signTone(cashFlow)].fg : COLORS.inkFaint }}>
            {isKnown ? <ChangingFigure value={cashFlow} format={formatSignedCurrency} /> : "Not yet"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function ShortLetInputs({ values, onChange }: { values: ShortTermRentalInput; onChange: (key: keyof ShortTermRentalInput, value: number) => void }) {
  return (
    <div>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Figures for short-term renting</h4>
      <p className="mt-1 mb-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        No short-term rental data source is connected, so Evalative does not guess local nightly rates or occupancy.
        Enter figures from your research to compare.
      </p>
      {/* Aligned at the bottom, so a label that wraps does not push its field out of the row. */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 items-end">
        {STR_FIELDS.map((field) => (
          <NumberField key={field.key} label={field.label} value={values[field.key]} step={field.step} min={0} onChange={(value) => onChange(field.key, value)} />
        ))}
      </div>
    </div>
  );
}

function StrategyComparison({ metrics }: { metrics: WorkspaceMetrics }) {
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
    <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
      <div className="lg:col-span-4 min-w-0">
        <ShortLetInputs values={str} onChange={(key, value) => setStr((current) => ({ ...current, [key]: value }))} />
      </div>

      <div className="lg:col-span-8 min-w-0 flex flex-col gap-4">
        <div className="grid md:grid-cols-2 gap-4">
          <Strategy
            title="Long-term renting"
            source="Your figures"
            rows={[
              ["Rent collected", `${formatCurrency(comparison.longTerm.revenue)}/yr`],
              ["Empty months assumed", `${assumptions.vacancyPercent}%`],
              ["Management", asCost(comparison.longTerm.strategyCosts)],
              ["Running costs & mortgage", asCost(shared)],
            ]}
            cashFlow={comparison.longTerm.annualCashFlow}
          />
          <Strategy
            title="Short-term renting"
            source="Estimated from your inputs"
            rows={[
              ["Booking revenue", strReady ? `${formatCurrency(shortTerm.grossRevenue)}/yr` : "—"],
              ["Nights booked", strReady ? `${Math.round(shortTerm.nightsBooked)} of 365` : "—"],
              ["Cleaning, fees, management, utilities", strReady ? asCost(comparison.shortTerm.strategyCosts) : "—"],
              ["Running costs & mortgage", asCost(shared)],
            ]}
            cashFlow={strReady ? comparison.shortTerm.annualCashFlow : null}
          />
        </div>

        <p role="status" style={{ ...TYPE.body, color: strReady ? COLORS.ink : COLORS.inkMuted }}>
          {strReady ? (
            <>
              With these figures, short-term renting would earn{" "}
              <span style={{ ...TYPE.figure, fontWeight: 600, color: TONE[signTone(comparison.difference)].fg }}>{formatCurrency(Math.abs(comparison.difference))}</span>{" "}
              a year {comparison.difference >= 0 ? "more" : "less"} than long-term renting.
            </>
          ) : (
            "Enter a nightly rate, occupancy and average stay to compare the two."
          )}
        </p>
        <SourceNote>
          Short-term renting is less predictable. Income changes with the season, reviews and local rules, and it takes
          furniture and more management time. Long-term renting may bring in less, but it is steadier. Check the local
          short-term rental rules first.
        </SourceNote>
      </div>
    </div>
  );
}

/** Keyed on the open property, so a nightly rate typed for one property is not applied to another. */
export default function RentalStrategyComparison(props: { metrics: WorkspaceMetrics }) {
  return <StrategyComparison key={useOpenProperty().id ?? "sample"} {...props} />;
}
