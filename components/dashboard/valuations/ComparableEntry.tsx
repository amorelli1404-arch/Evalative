"use client";

/**
 * components/dashboard/valuations/ComparableEntry.tsx
 *
 * One comparable home typed in, or changed. Whether it sold or is for sale
 * has to be chosen, and so does where it comes from: neither is assumed.
 */

import { useState } from "react";
import { MAX_ADDRESS_LENGTH, MAX_DISTANCE_MILES, MAX_SOURCE_LENGTH, addressKey, type NewComparable, type ValuationComparable } from "../../../lib/valuations";
import { totalAdjustment } from "../../../lib/valuationRange";
import { DateField, PRICE_RULE, SQFT_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { TextAction } from "../ui";
import { ROOMS_RULE } from "./PropertyForm";

const MILES_RULE: AmountRule = { min: 0, max: MAX_DISTANCE_MILES, message: "Enter the distance in miles, such as 0.4." };
export const KIND_OPTIONS = [{ value: "sold", label: "Sold" }, { value: "asking", label: "For sale, not sold" }];

const FIGURES = { price: PRICE_RULE, sqft: SQFT_RULE, bedrooms: ROOMS_RULE, bathrooms: ROOMS_RULE, distanceMiles: MILES_RULE } as const;
type FigureKey = keyof typeof FIGURES;
type Draft = Record<FigureKey | "address" | "kind" | "source", string> & { soldOn: string | null };
type DraftErrors = Partial<Record<keyof Draft, string>>;

const draftOf = (home: ValuationComparable | null, source: string): Draft => ({
  address: home?.address ?? "", kind: home?.kind ?? "", source: home?.source ?? source, soldOn: home?.soldOn ?? null,
  price: amountText(home?.price ?? null), sqft: amountText(home?.sqft ?? null), bedrooms: amountText(home?.bedrooms ?? null), bathrooms: amountText(home?.bathrooms ?? null), distanceMiles: amountText(home?.distanceMiles ?? null),
});

/** `adjusted` is what the home's adjustments add up to. */
function check(draft: Draft, today: string, adjusted: number, takenBy: (address: string) => string | null): { home: NewComparable | null; errors: DraftErrors } {
  const read = (key: FigureKey) => readRuled(draft[key], FIGURES[key]);
  const wrong = (Object.keys(FIGURES) as FigureKey[]).reduce<DraftErrors>((all, key) => { const result = read(key); return "error" in result ? { ...all, [key]: result.error } : all; }, {});
  const value = (key: FigureKey): number | null => { const result = read(key); return "error" in result ? null : result.value; };
  const address = draft.address.trim();
  const source = draft.source.trim();
  const price = value("price");
  const kind = draft.kind === "sold" || draft.kind === "asking" ? draft.kind : null;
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
  return { home: { address, kind, price, source, soldOn: kind === "sold" ? draft.soldOn : null, sqft: value("sqft"), bedrooms: value("bedrooms"), bathrooms: value("bathrooms"), distanceMiles: value("distanceMiles") }, errors };
}

interface ComparableEntryProps {
  /** The one being changed; null for a new one. */
  home: ValuationComparable | null;
  others: readonly ValuationComparable[];
  subjectAddress: string;
  /** Where the last one came from. */
  lastSource: string;
  today: string;
  /** Returns what went wrong, in words for the user, or null. */
  onSave: (home: NewComparable) => string | null;
  onClose: () => void;
}

export default function ComparableEntry({ home, others, subjectAddress, lastSource, today, onSave, onClose }: ComparableEntryProps) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(home, lastSource));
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
    const wrong = checked.home === null ? FIX_FIELDS : onSave(checked.home);
    setProblem(wrong);
    return wrong === null;
  };
  return (
    <StepForm isFocusedOnOpen submitLabel={home ? "Save changes" : "Add this home"} skipLabel="Cancel" onSubmit={save} onSaved={onClose} onNext={onClose} onBack={null} problem={problem}>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-5">
        <TextField label="Address" value={draft.address} onChange={set("address")} error={errors.address} maxLength={MAX_ADDRESS_LENGTH} />
        <SelectField label="Status" value={draft.kind} onChange={set("kind")} error={errors.kind} options={KIND_OPTIONS} emptyLabel="Choose one" />
        <TextField label={draft.kind === "asking" ? "Asking price ($)" : "Sold price ($)"} value={draft.price} onChange={set("price")} error={errors.price} inputMode="decimal" />
        {draft.kind !== "asking" && <DateField label="Sale date" value={draft.soldOn} onChange={(soldOn) => setDraft((current) => ({ ...current, soldOn }))} error={errors.soldOn} max={today} />}
        <TextField label="Living area (sq ft)" value={draft.sqft} onChange={set("sqft")} error={errors.sqft} inputMode="decimal" />
        <TextField label="Bedrooms" value={draft.bedrooms} onChange={set("bedrooms")} error={errors.bedrooms} inputMode="decimal" />
        <TextField label="Bathrooms" value={draft.bathrooms} onChange={set("bathrooms")} error={errors.bathrooms} inputMode="decimal" />
        <TextField label="Distance (miles)" value={draft.distanceMiles} onChange={set("distanceMiles")} error={errors.distanceMiles} inputMode="decimal" />
        <TextField label="Source" value={draft.source} onChange={set("source")} error={errors.source} maxLength={MAX_SOURCE_LENGTH} hint="Printed in the presentation's sources." />
      </div>
      {isTaken && <p><TextAction className="min-h-[44px] text-left" onClick={() => setAcceptedKey(addressKey(draft.address.trim()))}>It is a different home. Use this address.</TextAction></p>}
    </StepForm>
  );
}
