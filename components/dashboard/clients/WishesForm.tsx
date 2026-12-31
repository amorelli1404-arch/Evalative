"use client";

/**
 * components/dashboard/clients/WishesForm.tsx
 *
 * What a client is looking for: price, areas by name, size, rooms and type of
 * home. Nothing about the people who will live there is asked, because homes
 * must not be chosen for anybody by that.
 */

import { useId, useState } from "react";
import { EMPTY_WISHES, MAX_WISH_AREAS, MAX_WISH_AREA_LENGTH, isWithoutWishes, type BuyerWishes } from "../../../lib/buyerWishes";
import type { Client } from "../../../lib/clients";
import { areaName } from "../../../lib/marketRecords";
import { PROPERTY_TYPE_OPTIONS } from "../../../lib/propertyFacts";
import { readPropertyType, type PropertyType } from "../../../lib/propertyTypes";
import { DateField, LABEL_STYLE, PRICE_RULE, SQFT_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { TextField } from "../personal/fields";
import { Tick } from "../personal/leads/controls";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { ROOMS_RULE } from "../valuations/PropertyForm";
import { draftKey, useKeptDraft } from "../useKeptDraft";
import ReturnedNote from "./ReturnedNote";

const RULES = { minPrice: PRICE_RULE, maxPrice: PRICE_RULE, minBedrooms: ROOMS_RULE, minBathrooms: ROOMS_RULE, minSqft: SQFT_RULE } satisfies Record<string, AmountRule>;
type FigureKey = keyof typeof RULES;
const FIGURE_KEYS = Object.keys(RULES) as FigureKey[];
/** "Other" says nothing a home could be found by. */
const TYPES = PROPERTY_TYPE_OPTIONS.filter((type) => readPropertyType(type) !== null);

type Draft = Record<FigureKey | "areas", string> & { propertyTypes: PropertyType[]; notedOn: string | null };
type Errors = Partial<Record<FigureKey | "areas" | "notedOn", string>>;

const draftOf = (wishes: Omit<BuyerWishes, "notedOn">, today: string): Draft => ({
  ...FIGURE_KEYS.reduce((all, key) => ({ ...all, [key]: amountText(wishes[key]) }), {} as Record<FigureKey, string>),
  areas: wishes.areas.join("; "), propertyTypes: wishes.propertyTypes, notedOn: today,
});

/** A comma parts two areas too, except before the state: "Austin, TX" or "Austin, TX 78704". */
const BETWEEN_AREAS = /[;\n]|,(?!\s*[A-Za-z]{2}(?:\s+\d{5}(?:-\d{4})?)?\s*(?:[,;\n]|$))/;
/** The areas as they were typed, at their full length. */
const typedAreas = (text: string): string[] => (/^[\d\s,;-]+$/.test(text) ? text.split(/[,;\s]+/) : text.split(BETWEEN_AREAS)).map((part) => part.trim()).filter((part) => part !== "");

/** `typed` is measured, because areaName cuts a long one short. */
function areasError(areas: readonly string[], typed: readonly string[]): string | undefined {
  if (areas.length > MAX_WISH_AREAS) return `Enter up to ${MAX_WISH_AREAS} areas.`;
  return typed.some((area) => area.length > MAX_WISH_AREA_LENGTH) ? `An area can have up to ${MAX_WISH_AREA_LENGTH} characters. Put a semicolon between two.` : undefined;
}

function check(draft: Draft, today: string): { wishes: BuyerWishes; errors: Errors } {
  const read = FIGURE_KEYS.map((key) => [key, readRuled(draft[key], RULES[key])] as const);
  const figures = read.reduce((all, [key, result]) => ({ ...all, [key]: "error" in result ? null : result.value }), {} as Pick<BuyerWishes, FigureKey>);
  const wrong = read.reduce<Errors>((all, [key, result]) => ("error" in result ? { ...all, [key]: result.error } : all), {});
  const typed = typedAreas(draft.areas);
  const areas = Array.from(new Set(typed.map(areaName)));
  const wrongAreas = areasError(areas, typed);
  const isReversed = figures.minPrice !== null && figures.maxPrice !== null && figures.minPrice > figures.maxPrice;
  return {
    wishes: { ...figures, areas, propertyTypes: draft.propertyTypes, notedOn: draft.notedOn ?? today },
    errors: {
      ...(isReversed && { maxPrice: "The highest price is below the lowest one." }),
      ...wrong,
      ...(wrongAreas !== undefined && { areas: wrongAreas }),
      ...((draft.notedOn === null || draft.notedOn > today) && { notedOn: "Enter the day they told you, up to today." }),
    },
  };
}

interface WishesFormProps {
  client: Client;
  today: string;
  /** Returns what went wrong, in words for the user, or null. */
  onSave: (wishes: BuyerWishes) => string | null;
  onCancel: () => void;
}

export default function WishesForm({ client, today, onSave, onCancel }: WishesFormProps) {
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<Draft>(draftKey("wishes", client.id), () => draftOf(client.buying ?? EMPTY_WISHES, today));
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const typesId = useId();
  const { wishes, errors: found } = check(draft, today);
  const errors = hasTried ? found : {};
  const set = <Key extends keyof Draft>(key: Key) => (value: Draft[Key]) => setDraft((current) => ({ ...current, [key]: value }));
  const tick = (type: PropertyType) => (isOn: boolean) => set("propertyTypes")(TYPES.filter((option) => (option === type ? isOn : draft.propertyTypes.includes(option))));

  const save = (): boolean => {
    setHasTried(true);
    const wrong = Object.keys(found).length > 0 ? FIX_FIELDS : isWithoutWishes(wishes) ? "Fill in at least one field. All of them are optional." : onSave(wishes);
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onCancel();
  };

  return (
    // The section it stands in closes it.
    <StepForm isFocusedOnOpen={isFresh} submitLabel="Save what they are looking for" skipLabel="Cancel" onSubmit={save} onSaved={() => undefined} onNext={cancel} onBack={null} problem={problem}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <TextField label="Lowest price (optional)" value={draft.minPrice} onChange={set("minPrice")} error={errors.minPrice} inputMode="decimal" />
        <TextField label="Highest price (optional)" value={draft.maxPrice} onChange={set("maxPrice")} error={errors.maxPrice} inputMode="decimal" />
        <div className="sm:col-span-2"><TextField label="Areas they named (optional)" value={draft.areas} onChange={set("areas")} error={errors.areas} hint="ZIP codes or towns, with a semicolon between them. For example: 78704; Round Rock, TX. Only areas your client named." /></div>
        <TextField label="Bedrooms, at least (optional)" value={draft.minBedrooms} onChange={set("minBedrooms")} error={errors.minBedrooms} inputMode="decimal" />
        <TextField label="Bathrooms, at least (optional)" value={draft.minBathrooms} onChange={set("minBathrooms")} error={errors.minBathrooms} inputMode="decimal" />
        <TextField label="Living area in sq ft, at least (optional)" value={draft.minSqft} onChange={set("minSqft")} error={errors.minSqft} inputMode="decimal" />
        <DateField label="Noted on" value={draft.notedOn} onChange={set("notedOn")} error={errors.notedOn} max={today} />
      </div>
      <div role="group" aria-labelledby={typesId}>
        <p id={typesId} className="mb-1.5" style={LABEL_STYLE}>Property type (optional)</p>
        <div className="flex flex-wrap gap-x-6">{TYPES.map((type) => <Tick key={type} label={type} isOn={draft.propertyTypes.includes(type)} onChange={tick(type)} />)}</div>
      </div>
    </StepForm>
  );
}
