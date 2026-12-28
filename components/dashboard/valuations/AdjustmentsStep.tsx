"use client";

/**
 * components/dashboard/valuations/AdjustmentsStep.tsx
 *
 * Step three: which homes count, and what is added to or taken off each
 * sale to allow for how it differs from the property. How they differ is
 * written beside each home; what that is worth is the agent's judgment.
 */

import { useRef, useState } from "react";
import { MAX_ADJUSTMENTS, changeComparable, type Adjustment, type Valuation, type ValuationComparable, type ValuationProperty } from "../../../lib/valuations";
import { MIN_SALES, adjustedPrice, usedSales } from "../../../lib/valuationRange";
import { Card, SecondaryButton } from "../cards";
import { dayText, sqftText } from "../listings/listingText";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import AdjustmentForm, { LeaveOutForm } from "./AdjustmentForm";
import type { PatchValuation } from "./useValuationDesk";

const RULE = `1px solid ${COLORS.hairline}`;
const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

/** "2 bedrooms, 1 fewer". Nothing is said about a figure that is missing on the home itself. */
function difference(value: number | null, subject: number | null, one: string, many: string): string[] {
  if (value === null) return [];
  const shown = `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;
  if (subject === null) return [shown];
  const gap = value - subject;
  return [gap === 0 ? `${shown}, the same` : `${shown}, ${Math.abs(gap).toLocaleString("en-US")} ${gap > 0 ? "more" : "fewer"}`];
}

const factsOf = (home: ValuationComparable, property: ValuationProperty): string[] => [
  home.kind === "asking" ? "For sale, not sold" : home.soldOn === null ? "Sale date not given" : `Sold ${dayText(home.soldOn)}`,
  ...(home.sqft === null ? ["Size not given"] : property.sqft === null ? [sqftText(home.sqft)] : difference(home.sqft, property.sqft, "sq ft", "sq ft")),
  ...difference(home.bedrooms, property.bedrooms, "bedroom", "bedrooms"),
  ...difference(home.bathrooms, property.bathrooms, "bathroom", "bathrooms"),
];

type Mode = { kind: "none" } | { kind: "add" } | { kind: "leaveOut" } | { kind: "edit"; id: string };
const NONE: Mode = { kind: "none" };

interface HomeProps {
  home: ValuationComparable;
  property: ValuationProperty;
  onChange: (change: (current: ValuationComparable) => Partial<ValuationComparable>, message: string) => string | null;
}

function AdjustmentRows({ home, onEdit, onRemove }: { home: ValuationComparable; onEdit: (id: string) => void; onRemove: (adjustment: Adjustment) => void }) {
  return (
    <dl style={BODY}>
      <div className="flex justify-between gap-4 py-2" style={{ borderTop: RULE }}><dt>Sold for</dt><dd className="tabular-nums">{formatCurrency(home.price)}</dd></div>
      {home.adjustments.map((adjustment) => (
        <div key={adjustment.id} className="flex flex-wrap items-center justify-between gap-x-4" style={{ borderTop: RULE }}>
          <dt className="min-w-0 flex-1 basis-40 break-words py-2">{adjustment.reason}</dt>
          <dd className="flex items-center gap-x-4">
            <TextAction className="min-h-[44px] no-print" onClick={() => onEdit(adjustment.id)}>Edit<span className="sr-only">: {adjustment.reason}</span></TextAction>
            <TextAction className="min-h-[44px] no-print" onClick={() => onRemove(adjustment)}>Remove<span className="sr-only">: {adjustment.reason}</span></TextAction>
            <span className="tabular-nums text-right" style={{ minWidth: "5.5rem" }}>{formatSignedCurrency(adjustment.amount)}</span>
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 py-2" style={{ borderTop: `1px solid ${COLORS.lineStrong}`, fontWeight: 600 }}><dt>Adjusted price</dt><dd className="tabular-nums">{formatCurrency(adjustedPrice(home))}</dd></div>
    </dl>
  );
}

function Home({ home, property, onChange }: HomeProps) {
  const [mode, setMode] = useState<Mode>(NONE);
  const [problem, setProblem] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSold = home.kind === "sold";
  const editing = mode.kind === "edit" ? home.adjustments.find(({ id }) => id === mode.id) ?? null : null;
  const isAdjusting = mode.kind === "add" || editing !== null;
  // The button that was pressed may be gone, so the focus goes to the home it was about.
  const settle = () => { setMode(NONE); headingRef.current?.focus(); };
  const saveAdjustment = (values: Omit<Adjustment, "id">) => onChange(
    (current) => ({ adjustments: editing === null ? [...current.adjustments, { ...values, id: crypto.randomUUID() }] : current.adjustments.map((entry) => (entry.id === editing.id ? { ...entry, ...values } : entry)) }),
    `Adjustment saved for ${home.address}.`,
  );
  const remove = (adjustment: Adjustment) => {
    setProblem(onChange((current) => ({ adjustments: current.adjustments.filter(({ id }) => id !== adjustment.id) }), `Adjustment removed from ${home.address}.`));
    settle();
  };
  const include = () => {
    setProblem(onChange(() => ({ isIncluded: true, leftOutReason: "" }), `${home.address} is included.`));
    settle();
  };
  return (
    <section className="ws-panel min-w-0 p-4 md:p-5 flex flex-col gap-4" aria-label={home.address}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <h4 ref={headingRef} tabIndex={-1} className="break-words" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{home.address}</h4>
          <p className="mt-1" style={MUTED}>{factsOf(home, property).join(" \u00b7 ")}</p>
        </div>
        {mode.kind === "none" && (
          <div className="no-print flex flex-wrap items-center gap-2">
            {isSold && home.isIncluded && home.adjustments.length < MAX_ADJUSTMENTS && <SecondaryButton size="md" onClick={() => setMode({ kind: "add" })}>Add an adjustment</SecondaryButton>}
            {home.isIncluded ? <SecondaryButton size="md" onClick={() => setMode({ kind: "leaveOut" })}>Leave out</SecondaryButton> : <SecondaryButton size="md" onClick={include}>Include</SecondaryButton>}
          </div>
        )}
      </header>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {!home.isIncluded && <p style={BODY}><span style={{ fontWeight: 600, color: COLORS.ochre }}>Left out.</span> {home.leftOutReason || "No reason given."}</p>}
      {mode.kind === "leaveOut" && <LeaveOutForm onClose={settle} onSave={(reason) => onChange(() => ({ isIncluded: false, leftOutReason: reason }), `${home.address} is left out.`)} />}
      {isAdjusting && <AdjustmentForm key={editing?.id ?? "new"} adjustment={editing} priceWithoutIt={adjustedPrice(home) - (editing?.amount ?? 0)} onSave={saveAdjustment} onClose={settle} />}
      {home.isIncluded && (isSold ? <AdjustmentRows home={home} onEdit={(id) => setMode({ kind: "edit", id })} onRemove={remove} /> : <p style={BODY}>Asking {formatCurrency(home.price)}. Shown to your client as competition, never counted in the range.</p>)}
    </section>
  );
}

export default function AdjustmentsStep({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const { comparables, property } = valuation;
  if (comparables.length === 0) return <Card><EmptyState title="No homes to adjust yet">Add comparable homes in the step before this one.</EmptyState></Card>;
  const count = usedSales(valuation).length;
  const groups = [{ title: "Sold homes", homes: comparables.filter(({ kind }) => kind === "sold") }, { title: "Homes for sale", homes: comparables.filter(({ kind }) => kind === "asking") }];
  return (
    <div className="flex flex-col gap-5">
      <p role="status" style={BODY}>{count} sold {count === 1 ? "home is" : "homes are"} included.{count < MIN_SALES && ` The value range needs at least ${MIN_SALES}.`}</p>
      {groups.filter(({ homes }) => homes.length > 0).map(({ title, homes }) => (
        <div key={title} className="flex flex-col gap-3">
          <h3 style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{title}</h3>
          <div className="grid gap-4 xl:grid-cols-2 items-start">
            {homes.map((home) => (
              <Home key={home.id} home={home} property={property} onChange={(change, message) => onPatch((current) => ({ comparables: changeComparable(current.comparables, home.id, change) }), message)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
