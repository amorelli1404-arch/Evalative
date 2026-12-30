"use client";

/**
 * components/dashboard/valuations/ComparableEntry.tsx
 *
 * One comparable home typed in, or changed. Whether it sold or is for sale
 * has to be chosen, and so does where it comes from: neither is assumed.
 */

import { useState } from "react";
import { readPropertyType } from "../../../lib/propertyTypes";
import { MAX_ADDRESS_LENGTH, MAX_DISTANCE_MILES, MAX_SOURCE_LENGTH, addressKey, type NewComparable, type ValuationComparable } from "../../../lib/valuations";
import { totalAdjustment } from "../../../lib/valuationRange";
import ReturnedNote from "../clients/ReturnedNote";
import { DateField, PRICE_RULE, SQFT_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { TextAction } from "../ui";
import { useKeptDraft } from "../useKeptDraft";
import { ROOMS_RULE, TYPE_OPTIONS } from "./PropertyForm";

const MILES_RULE: AmountRule = { min: 0, max: MAX_DISTANCE_MILES, message: "Enter the distance in miles, such as 0.4." };
export const KIND_OPTIONS = [{ value: "sold", label: "Sold" }, { value: "asking", label: "For sale, not sold" }];

const FIGURES = { price: PRICE_RULE, sqft: SQFT_RULE, bedrooms: ROOMS_RULE, bathrooms: ROOMS_RULE, distanceMiles: MILES_RULE } as const;
type FigureKey = keyof typeof FIGURES;
type Draft = Record<FigureKey | "address" | "kind" | "source" | "propertyType", string> & { soldOn: string | null };
type DraftErrors = Partial<Record<keyof Draft, string>>;

const draftOf = (home: ValuationComparable | null, source: string): Draft => ({
  address: home?.address ?? "", kind: home?.kind ?? "", source: home?.source ?? source, soldOn: home?.soldOn ?? null, propertyType: home?.propertyType ?? "",
  price: amountText(home?.price ?? null), sqft: amountText(home?.sqft ?? null), bedrooms: amountText(home?.bedrooms ?? null), bathrooms: amountText(home?.bathrooms ?? null), distanceMiles: amountText(home?.distanceMiles ?? null),
});

/** The fields as values. What is not chosen, missing or cannot be read is null. */
type TypedHome = Omit<NewComparable, "kind" | "price"> & { kind: NewComparable["kind"] | null; price: number | null };

function typedHome(draft: Draft): TypedHome {
  const value = (key: FigureKey): number | null => { const result = readRuled(draft[key], FIGURES[key]); return "error" in result ? null : result.value; };
  const kind = draft.kind === "sold" || draft.kind === "asking" ? draft.kind : null;
  return {
    address: draft.address.trim(), kind, price: value("price"), source: draft.source.trim(), soldOn: kind === "sold" ? draft.soldOn : null,
    sqft: value("sqft"), bedrooms: value("bedrooms"), bathrooms: value("bathrooms"), distanceMiles: value("distanceMiles"),
    // Always there, so that taking the type out is an edit too.
    propertyType: readPropertyType(draft.propertyType) ?? undefined,
  };
}

/** Only what was edited: a colleague may have corrected the rest since the form opened. */
function editedValues(opened: Draft, home: NewComparable): Partial<NewComparable> {
  const before = typedHome(opened);
  const edits = (Object.keys(home) as (keyof NewComparable)[]).reduce<Partial<NewComparable>>((all, key) => (home[key] === before[key] ? all : { ...all, [key]: home[key] }), {});
  // The sale date only means something with its status.
  return edits.kind === undefined && edits.soldOn === undefined ? edits : { ...edits, kind: home.kind, soldOn: home.soldOn };
}

/** `adjusted` is what the home's adjustments add up to. */
function check(draft: Draft, today: string, adjusted: number, takenBy: (address: string) => string | null): { home: NewComparable | null; errors: DraftErrors } {
  const wrong = (Object.keys(FIGURES) as FigureKey[]).reduce<DraftErrors>((all, key) => { const result = readRuled(draft[key], FIGURES[key]); return "error" in result ? { ...all, [key]: result.error } : all; }, {});
  const typed = typedHome(draft);
  const { address, source, price, kind } = typed;
  const taken = address === "" ? "Enter the address." : takenBy(address);
  const errors: DraftErrors = {
    ...wrong,
    ...(taken !== null && { address: taken }),
    ...(kind === null && { kind: "Choose whether it sold." }),
    ...(price === null && { price: PRICE_RULE.message }),
    ...(kind === "sold" && price !== null && price + adjusted <= 0 && { price: "The adjustments on this home take off more than this price. Check the price or the adjustments." }),
    ...(source === "" && { source: "Enter where this comes from, such as the name of your MLS." }),
    ...(kind === "sold" && draft.soldOn !== null && (draft.soldOn > today || draft.soldOn < "1900") && { soldOn: draft.soldOn > today ? "The sale date is in the future." : "Check this date. The year needs four digits." }),
  };
  if (Object.keys(errors).length > 0 || kind === null || price === null) return { home: null, errors };
  return { home: { ...typed, kind, price }, errors };
}

interface ComparableEntryProps {
  /** What is typed is kept under this name until it is saved (useKeptDraft). */
  draftName: string;
  /** The one being changed; null for a new one. */
  home: ValuationComparable | null;
  others: readonly ValuationComparable[];
  subjectAddress: string;
  /** Where the last one came from. */
  lastSource: string;
  today: string;
  /** `edits` is what differs from what the form opened with. Returns what went wrong, in words for the user, or null. */
  onSave: (home: NewComparable, edits: Partial<NewComparable>) => string | null;
  onClose: () => void;
}

export default function ComparableEntry({ draftName, home, others, subjectAddress, lastSource, today, onSave, onClose }: ComparableEntryProps) {
  const { opened, draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<Draft>(draftName, () => draftOf(home, lastSource));
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The address the agent said to use although another home has it: a unit, or the same street in another city. */
  const [acceptedKey, setAcceptedKey] = useState<string | null>(null);
  const takenBy = (address: string): string | null => {
    const key = addressKey(address);
    if (key === acceptedKey || (home !== null && key === addressKey(home.address))) return null;
    if (key === addressKey(subjectAddress)) return "This street address matches the property being valued.";
    return others.some((other) => addressKey(other.address) === key) ? "A home with this street address is already in the valuation." : null;
  };
  const checked = check(draft, today, home === null ? 0 : totalAdjustment(home), takenBy);
  const errors = hasTried ? checked.errors : {};
  const set = (key: Exclude<keyof Draft, "soldOn">) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const isTaken = hasTried && draft.address.trim() !== "" && takenBy(draft.address.trim()) !== null;
  const save = (): boolean => {
    setHasTried(true);
    const wrong = checked.home === null ? FIX_FIELDS : onSave(checked.home, editedValues(opened, checked.home));
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onClose();
  };
  return (
    <StepForm isFocusedOnOpen={isFresh} submitLabel={home ? "Save changes" : "Add this home"} skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={cancel} onBack={null} problem={problem}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-5">
        <TextField label="Address" value={draft.address} onChange={set("address")} error={errors.address} maxLength={MAX_ADDRESS_LENGTH} />
        <SelectField label="Status" value={draft.kind} onChange={set("kind")} error={errors.kind} options={KIND_OPTIONS} emptyLabel="Choose one" />
        <TextField label={draft.kind === "asking" ? "Asking price ($)" : "Sold price ($)"} value={draft.price} onChange={set("price")} error={errors.price} inputMode="decimal" />
        {draft.kind !== "asking" && <DateField label="Sale date" value={draft.soldOn} onChange={(soldOn) => setDraft((current) => ({ ...current, soldOn }))} error={errors.soldOn} max={today} />}
        <TextField label="Living area (sq ft)" value={draft.sqft} onChange={set("sqft")} error={errors.sqft} inputMode="decimal" />
        <TextField label="Bedrooms" value={draft.bedrooms} onChange={set("bedrooms")} error={errors.bedrooms} inputMode="decimal" />
        <TextField label="Bathrooms" value={draft.bathrooms} onChange={set("bathrooms")} error={errors.bathrooms} inputMode="decimal" />
        <TextField label="Distance (miles)" value={draft.distanceMiles} onChange={set("distanceMiles")} error={errors.distanceMiles} inputMode="decimal" />
        <SelectField label="Property type (optional)" value={draft.propertyType ?? ""} onChange={set("propertyType")} options={TYPE_OPTIONS} emptyLabel="Not given" />
        <TextField label="Source" value={draft.source} onChange={set("source")} error={errors.source} maxLength={MAX_SOURCE_LENGTH} hint="Printed in the presentation's sources." />
      </div>
      {isTaken && <p><TextAction className="min-h-[44px] text-left" onClick={() => setAcceptedKey(addressKey(draft.address.trim()))}>It is a different home. Use this address.</TextAction></p>}
    </StepForm>
  );
}
