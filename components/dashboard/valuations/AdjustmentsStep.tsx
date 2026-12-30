"use client";

/**
 * components/dashboard/valuations/AdjustmentsStep.tsx
 *
 * Step three: which homes count, and what is added to or taken off each
 * sale to allow for how it differs from the property. How they differ is
 * written beside each home; what that is worth is the agent's judgment,
 * entered by hand or once as a rate for every sale (RatesCard.tsx).
 */

import { useRef, useState } from "react";
import { MAX_ADJUSTMENTS, changeComparable, type Adjustment, type Valuation, type ValuationComparable, type ValuationProperty } from "../../../lib/valuations";
import { dueAt, featureKey, withFeature, type AdjustmentRates, type FeatureRate } from "../../../lib/adjustmentRates";
import { typeText } from "../../../lib/comparableSuggestions";
import { MIN_SALES, adjustedPrice, usedSales } from "../../../lib/valuationRange";
import { Card, SecondaryButton } from "../cards";
import { dayText, sqftText } from "../listings/listingText";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import { SelectField } from "../personal/fields";
import AdjustmentForm, { ExceptionForm, LeaveOutForm } from "./AdjustmentForm";
import RatesCard, { UnevenTreatment } from "./RatesCard";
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

/** "Condo against townhouse", where the home's type is known. */
function typeFacts(home: ValuationComparable, property: ValuationProperty): string[] {
  const text = typeText(home.propertyType, property.propertyType);
  return text === null ? [] : [`${text.charAt(0).toUpperCase()}${text.slice(1)}`];
}

const factsOf = (home: ValuationComparable, property: ValuationProperty): string[] => [
  home.kind === "asking" ? "For sale, not sold" : home.soldOn === null ? "Sale date not given" : `Sold ${dayText(home.soldOn)}`,
  ...(home.sqft === null ? ["Size not given"] : property.sqft === null ? [sqftText(home.sqft)] : difference(home.sqft, property.sqft, "sq ft", "sq ft")),
  ...difference(home.bedrooms, property.bedrooms, "bedroom", "bedrooms"),
  ...difference(home.bathrooms, property.bathrooms, "bathroom", "bathrooms"),
  ...typeFacts(home, property),
];

type Mode = { kind: "none" } | { kind: "add" } | { kind: "leaveOut" } | { kind: "edit"; id: string };
const NONE: Mode = { kind: "none" };

interface HomeProps {
  home: ValuationComparable;
  property: ValuationProperty;
  rates: AdjustmentRates | undefined;
  onChange: (change: (current: ValuationComparable) => Partial<ValuationComparable>, message: string) => string | null;
}

const FEATURE_OPTIONS = [{ value: "sold", label: "Only this sale" }, { value: "subject", label: "Only your client's home" }];

/** Which of the two homes has each named feature. The amount is the agent's rate for it. */
function Features({ home, features, onChoose }: { home: ValuationComparable; features: readonly FeatureRate[]; onChoose: (feature: FeatureRate, hasIt: boolean | null) => void }) {
  return (
    <div className="no-print grid sm:grid-cols-2 gap-x-6 gap-y-4">
      {features.map((feature) => {
        const hasIt = home.adjustments.find(({ rate }) => rate === featureKey(feature.id))?.hasIt;
        return <SelectField key={feature.id} label={`${feature.name}: who has it?`} value={hasIt === undefined ? "" : hasIt ? "sold" : "subject"} onChange={(value) => onChoose(feature, value === "" ? null : value === "sold")} options={FEATURE_OPTIONS} emptyLabel="Same, or not compared" />;
      })}
    </div>
  );
}

function RowText({ adjustment: { reason, rate, exception }, due }: { adjustment: Adjustment; due: number | null }) {
  if (rate === undefined) return <>{reason}</>;
  return (
    <>
      {reason}
      <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{exception === undefined ? "By your rate" : `${exception}. Your rate gives ${due === null ? "nothing" : formatSignedCurrency(due)}.`}</span>
    </>
  );
}

interface RowsProps extends Pick<HomeProps, "home" | "property" | "rates"> {
  onEdit: (id: string) => void;
  onRemove: (adjustment: Adjustment) => void;
  onUseRate: (adjustment: Adjustment) => void;
}

function AdjustmentRows({ home, property, rates, onEdit, onRemove, onUseRate }: RowsProps) {
  return (
    <dl style={BODY}>
      <div className="flex justify-between gap-4 py-2" style={{ borderTop: RULE }}><dt>Sold for</dt><dd className="tabular-nums">{formatCurrency(home.price)}</dd></div>
      {home.adjustments.map((adjustment) => (
        <div key={adjustment.id} className="flex flex-wrap items-center justify-between gap-x-4" style={{ borderTop: RULE }}>
          <dt className="min-w-0 flex-1 basis-40 break-words py-2"><RowText adjustment={adjustment} due={adjustment.rate === undefined ? null : dueAt(home, property, rates, adjustment.rate)} /></dt>
          <dd className="ml-auto flex items-center gap-x-4">
            <TextAction className="min-h-[44px] no-print" onClick={() => onEdit(adjustment.id)}>{adjustment.rate === undefined || adjustment.exception !== undefined ? "Edit" : "Change here"}<span className="sr-only">: {adjustment.reason}</span></TextAction>
            {adjustment.exception !== undefined && <TextAction className="min-h-[44px] no-print" onClick={() => onUseRate(adjustment)}>Use the rate<span className="sr-only">: {adjustment.reason}</span></TextAction>}
            {adjustment.rate === undefined && <TextAction className="min-h-[44px] no-print" onClick={() => onRemove(adjustment)}>Remove<span className="sr-only">: {adjustment.reason}</span></TextAction>}
            <span className="tabular-nums text-right" style={{ minWidth: "5.5rem" }}>{adjustment.amount === 0 ? "None" : formatSignedCurrency(adjustment.amount)}</span>
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 py-2" style={{ borderTop: `1px solid ${COLORS.lineStrong}`, fontWeight: 600 }}><dt>Adjusted price</dt><dd className="tabular-nums">{formatCurrency(adjustedPrice(home))}</dd></div>
    </dl>
  );
}

function Home({ home, property, rates, onChange }: HomeProps) {
  const [mode, setMode] = useState<Mode>(NONE);
  const [problem, setProblem] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSold = home.kind === "sold";
  const editing = mode.kind === "edit" ? home.adjustments.find(({ id }) => id === mode.id) ?? null : null;
  // What was being changed is gone: a rate was taken out, or a colleague removed it.
  if (mode.kind === "edit" && editing === null) setMode(NONE);
  const isRated = editing?.rate !== undefined;
  const isAdjusting = mode.kind === "add" || (editing !== null && !isRated);
  const ownCount = home.adjustments.filter(({ rate }) => rate === undefined).length;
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
  const useRate = (adjustment: Adjustment) => {
    const without = ({ exception: _exception, ...entry }: Adjustment): Adjustment => entry;
    setProblem(onChange((current) => ({ adjustments: current.adjustments.map((entry) => (entry.id === adjustment.id ? without(entry) : entry)) }), `Your rate applies to ${home.address} again.`));
    settle();
  };
  const chooseFeature = (feature: FeatureRate, hasIt: boolean | null) => {
    const adjustments = withFeature(home, feature, hasIt);
    setProblem(adjustedPrice({ ...home, adjustments }) <= 0 ? "That would take off more than the price of this home." : onChange((current) => ({ adjustments: withFeature(current, feature, hasIt) }), `${feature.name} saved for ${home.address}.`));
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
            {isSold && home.isIncluded && ownCount < MAX_ADJUSTMENTS && <SecondaryButton size="md" onClick={() => setMode({ kind: "add" })}>Add an adjustment</SecondaryButton>}
            {home.isIncluded ? <SecondaryButton size="md" onClick={() => setMode({ kind: "leaveOut" })}>Leave out</SecondaryButton> : <SecondaryButton size="md" onClick={include}>Include</SecondaryButton>}
          </div>
        )}
      </header>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {!home.isIncluded && <p style={BODY}><span style={{ fontWeight: 600, color: COLORS.ochre }}>Left out.</span> {home.leftOutReason || "No reason given."}</p>}
      {mode.kind === "leaveOut" && <LeaveOutForm onClose={settle} onSave={(reason) => onChange(() => ({ isIncluded: false, leftOutReason: reason }), `${home.address} is left out.`)} />}
      {isAdjusting && <AdjustmentForm key={editing?.id ?? "new"} adjustment={editing} priceWithoutIt={adjustedPrice(home) - (editing?.amount ?? 0)} onSave={saveAdjustment} onClose={settle} />}
      {editing !== null && isRated && (
        <ExceptionForm
          key={editing.id} adjustment={editing} due={dueAt(home, property, rates, editing.rate ?? "")} priceWithoutIt={adjustedPrice(home) - editing.amount} onClose={settle}
          onSave={(change) => onChange((current) => ({ adjustments: current.adjustments.map((entry) => (entry.id === editing.id ? { ...entry, ...change } : entry)) }), `Adjustment saved for ${home.address}.`)}
        />
      )}
      {home.isIncluded && isSold && rates?.features !== undefined && <Features home={home} features={rates.features} onChoose={chooseFeature} />}
      {home.isIncluded && (isSold ? <AdjustmentRows home={home} property={property} rates={rates} onUseRate={useRate} onEdit={(id) => setMode({ kind: "edit", id })} onRemove={remove} /> : <p style={BODY}>Asking {formatCurrency(home.price)}. Shown to your client as competition, never counted in the range.</p>)}
    </section>
  );
}

export default function AdjustmentsStep({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const { comparables, property, rates } = valuation;
  if (comparables.length === 0) return <Card><EmptyState title="No homes to adjust yet">Add comparable homes in the step before this one.</EmptyState></Card>;
  const count = usedSales(valuation).length;
  const groups = [{ title: "Sold homes", homes: comparables.filter(({ kind }) => kind === "sold") }, { title: "Homes for sale", homes: comparables.filter(({ kind }) => kind === "asking") }];
  return (
    <div className="flex flex-col gap-5">
      <p role="status" style={BODY}>{count} sold {count === 1 ? "home is" : "homes are"} included.{count < MIN_SALES && ` The value range needs at least ${MIN_SALES}.`}</p>
      <RatesCard valuation={valuation} onPatch={onPatch} />
      <UnevenTreatment valuation={valuation} />
      {groups.filter(({ homes }) => homes.length > 0).map(({ title, homes }) => (
        <div key={title} className="flex flex-col gap-3">
          <h3 style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{title}</h3>
          <div className="grid gap-4 xl:grid-cols-2 items-start">
            {homes.map((home) => (
              <Home key={home.id} home={home} property={property} rates={rates} onChange={(change, message) => onPatch((current) => ({ comparables: changeComparable(current.comparables, home.id, change) }), message)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
