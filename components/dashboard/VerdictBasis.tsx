"use client";

/**
 * components/dashboard/VerdictBasis.tsx
 *
 * What the verdict rests on, under the verdict itself: the one next step
 * worth taking, what is still missing or unchecked, and every input it used
 * with where that input came from. All of it is derived in
 * lib/verdictSensitivity.ts from the current assumptions and evidence, so it
 * changes whenever they do.
 */

import type { AssumptionOrigin, MissingInformationItem, NextAction, NextActionKind, VerdictAssumption } from "../../lib/verdictSensitivity";
import { ASSUMPTION_FIELDS } from "./AssumptionsContext";
import type { TabKey } from "./PremiumDashboard";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, Eyebrow, PrimaryButton, TextAction, formatCurrency } from "./ui";

const ORIGIN_COPY: Record<AssumptionOrigin, { label: string; color: string }> = {
  live: { label: "Live data", color: COLORS.moss },
  entered: { label: "You entered", color: COLORS.ink },
  default: { label: "Starting value", color: COLORS.ochre },
};

const ACTION_LABEL: Record<NextActionKind, string> = {
  connect_property: "Connect a property",
  wait_for_sync: "See the property",
  retry_sync: "Open My Properties",
  check_valuation: "Check the valuation",
  negotiate_price: "Try another price",
  verify_rent: "Check the rent",
  review_financing: "Review the financing",
  stress_test: "Test the downside",
  fill_gap: "Fill this in",
  review_assumptions: "Review the inputs",
};

function formatAssumption({ value, unit }: VerdictAssumption): string {
  if (unit === "percent") return `${Number(value.toFixed(3))}%`;
  if (unit === "years") return `${value} years`;
  const suffix = unit === "currency_per_month" ? "/mo" : unit === "currency_per_year" ? "/yr" : "";
  return `${formatCurrency(value)}${suffix}`;
}

/** The field's name without its unit, which the value already carries. */
const assumptionLabel = (key: VerdictAssumption["key"]) => ASSUMPTION_FIELDS[key].label.replace(/ \([^)]*\)$/, "");

function MissingList({ items, onNavigate }: { items: MissingInformationItem[]; onNavigate: (tab: TabKey) => void }) {
  if (items.length === 0) {
    return <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Nothing the verdict needs is missing.</p>;
  }
  return (
    <ul style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {items.map((item) => (
        <li key={item.key} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <span className="min-w-0 flex-1 basis-64">
            <span className="block text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{item.label}</span>
            <span className="block text-xs mt-0.5 leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{item.whyItMatters}</span>
          </span>
          <TextAction onClick={() => onNavigate(item.tab)} className="no-print">
            Review<span className="sr-only">: {item.label}</span>
          </TextAction>
        </li>
      ))}
    </ul>
  );
}

function AssumptionList({ assumptions }: { assumptions: VerdictAssumption[] }) {
  return (
    <dl className="grid sm:grid-cols-2 gap-x-8">
      {assumptions.map((assumption) => {
        const origin = ORIGIN_COPY[assumption.origin];
        return (
          <div key={assumption.key} className="flex items-baseline justify-between gap-4 py-2" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <dt className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{assumptionLabel(assumption.key)}</dt>
            <dd className="text-right">
              <span className="text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatAssumption(assumption)}</span>
              <span className="block text-[10.5px]" style={{ fontFamily: FONT_FAMILY.body, color: origin.color }}>{origin.label}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

interface VerdictBasisProps {
  nextAction: NextAction;
  missing: MissingInformationItem[];
  assumptions: VerdictAssumption[];
  onNavigate: (tab: TabKey) => void;
}

export default function VerdictBasis({ nextAction, missing, assumptions, onNavigate }: VerdictBasisProps) {
  const untouched = assumptions.filter((a) => a.origin === "default").length;
  return (
    <section aria-label="What the verdict rests on" className="mt-12 pt-10 grid lg:grid-cols-12 gap-10 lg:gap-14" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="lg:col-span-5">
        <Eyebrow>Next step</Eyebrow>
        <p className="max-w-md" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.35rem", lineHeight: 1.25, color: COLORS.ink }}>
          {nextAction.text}
        </p>
        <div className="no-print mt-5">
          <PrimaryButton onClick={() => onNavigate(nextAction.tab)}>{ACTION_LABEL[nextAction.kind]}</PrimaryButton>
        </div>
      </div>
      <div className="lg:col-span-7">
        <Eyebrow className="mb-3">Missing or unchecked</Eyebrow>
        <MissingList items={missing} onNavigate={onNavigate} />
        <div className="mt-6">
          <Disclosure summary={`The ${assumptions.length} inputs behind this verdict${untouched > 0 ? ` · ${untouched} still at starting values` : ""}`}>
            <AssumptionList assumptions={assumptions} />
            <TextAction onClick={() => onNavigate("financial")} className="no-print mt-4">Change these</TextAction>
          </Disclosure>
        </div>
      </div>
    </section>
  );
}
