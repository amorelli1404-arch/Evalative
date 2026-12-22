"use client";

/**
 * components/dashboard/AffordabilityCheck.tsx
 *
 * "Can you afford it?" for the home being analysed (lib/affordability.ts):
 * the user's income, debts and cash against the shared price and loan.
 * The personal figures are kept in this browser only and never sent anywhere.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { EMPTY_PROFILE, assessAffordability, readProfile, writeProfile, type AffordabilityLoan, type AffordabilityProfile } from "../../lib/affordability";
import { useAssumptions } from "./AssumptionsContext";
import { Card, Notice } from "./cards";
import { Disclosure, NumberField, SourceNote, StatRow, formatCurrency } from "./ui";
import { useDebouncedValue } from "./useDebouncedValue";

/** Read out once the figures have settled, not on every digit. */
const ANNOUNCE_DELAY_MS = 1000;

function browserStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

interface AssessedFitProps {
  result: Exclude<ReturnType<typeof assessAffordability>, { status: "insufficient_data" }>;
  profile: AffordabilityProfile;
  setField: (key: keyof AffordabilityProfile) => (value: number) => void;
}

function AssessedFit({ result, profile, setField }: AssessedFitProps) {
  return (
    <>
      <Notice tone={result.fits ? "positive" : "negative"} title={result.summary} className="mb-3">
        {result.shortfalls.length > 0 && (
          <ul className="list-disc pl-5 space-y-1">
            {result.shortfalls.map((line) => <li key={line}>{line}</li>)}
          </ul>
        )}
      </Notice>
      <StatRow label="Housing payment for this home" value={`${formatCurrency(result.housingPayment)}/mo`} />
      <StatRow label="Most the ratios allow" value={`${formatCurrency(result.maxHousingPayment)}/mo`} />
      <StatRow label="Housing as a share of income" value={`${result.frontRatioPercent}% (limit ${profile.frontRatioPercent}%)`} />
      <StatRow label="All debts as a share of income" value={`${result.backRatioPercent}% (limit ${profile.backRatioPercent}%)`} />
      <StatRow label="Cash needed on day one" value={formatCurrency(result.cashNeeded)} />
      <StatRow label="Highest price your income supports" value={formatCurrency(result.maxPriceByIncome)} />
      <StatRow label="Highest price your cash supports" value={result.maxPriceByCash === null ? "No cash needed" : formatCurrency(result.maxPriceByCash)} />
      <StatRow label="Highest price overall" value={formatCurrency(result.maxPrice)} strong />
      <Disclosure summary="Lender ratios and what is counted">
        <div className="grid grid-cols-2 gap-4 max-w-sm mb-3">
          <NumberField label="Housing limit (%)" value={profile.frontRatioPercent} step={1} min={1} max={100} onChange={setField("frontRatioPercent")} />
          <NumberField label="All-debt limit (%)" value={profile.backRatioPercent} step={1} min={1} max={100} onChange={setField("backRatioPercent")} />
        </div>
        <ul className="list-disc pl-5 space-y-1">
          {result.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      </Disclosure>
    </>
  );
}

export default function AffordabilityCheck() {
  const { assumptions } = useAssumptions();
  const [profile, setProfile] = useState<AffordabilityProfile>(EMPTY_PROFILE);

  // Read after mount so the server-rendered page and the first browser render agree.
  useEffect(() => {
    const store = browserStore();
    if (store) setProfile(readProfile(store));
  }, []);

  // Storage is written outside the state updater: an updater must stay free of side effects.
  const setField = useCallback(
    (key: keyof AffordabilityProfile) => (value: number) => {
      const next = { ...profile, [key]: value };
      setProfile(next);
      const store = browserStore();
      if (store) writeProfile(store, next);
    },
    [profile],
  );

  const loan: AffordabilityLoan = useMemo(
    () => ({
      price: assumptions.homeValue,
      downPaymentPercent: assumptions.downPaymentPercent,
      interestRatePercent: assumptions.interestRatePercent,
      loanTermYears: assumptions.loanTermYears,
      annualPropertyTaxPercent: assumptions.annualPropertyTaxPercent,
      annualInsurance: assumptions.annualInsurance,
      annualHoa: assumptions.annualHoa,
      closingCostPercent: assumptions.closingCostPercent,
    }),
    [assumptions],
  );
  const result = assessAffordability(profile, loan);
  const announcement = useDebouncedValue(result.status === "insufficient_data" ? "" : result.summary, ANNOUNCE_DELAY_MS);

  return (
    <Card
      titleId="affordability-title"
      title="Can you afford it?"
      description="Your income, debts and cash against this home's price and loan, the way a lender looks at it."
    >
      <p role="status" className="sr-only no-print">{announcement}</p>
      <div className="grid sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-4 mb-4 items-end">
        <NumberField label="Income before tax ($/year)" value={profile.annualIncome} step={1000} min={0} onChange={setField("annualIncome")} />
        <NumberField label="Other debt payments ($/month)" value={profile.monthlyDebts} step={50} min={0} onChange={setField("monthlyDebts")} />
        <NumberField label="Cash available ($)" value={profile.cashAvailable} step={1000} min={0} onChange={setField("cashAvailable")} />
      </div>
      {result.status === "insufficient_data" ? (
        <Notice title="Enter these to see whether this home fits">
          <ul className="list-disc pl-5">
            {result.missing.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </Notice>
      ) : (
        <AssessedFit result={result} profile={profile} setField={setField} />
      )}
      <div className="mt-3">
        <SourceNote>Your income, debts and cash are kept in this browser only. Price, rate, down payment, tax, insurance and closing costs come from the assumptions on this page.</SourceNote>
      </div>
    </Card>
  );
}
