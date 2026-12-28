"use client";

/**
 * components/dashboard/valuations/PropertyForm.tsx
 *
 * Step one: the home being valued, for which client and by which agent. A
 * saved property fills in what is known about it; everything can be typed.
 * In a valuation that exists, what is typed is saved as each field is left.
 */

import { useState } from "react";
import { clientOfProperty, type Client } from "../../../lib/clients";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { FIRST_YEAR_BUILT, MAX_ADDRESS_LENGTH, MAX_AGENT_LENGTH, MAX_LOCALITY_LENGTH, MAX_ROOMS, type ValuationDetails, type ValuationProperty } from "../../../lib/valuations";
import ReturnedNote from "../clients/ReturnedNote";
import { SQFT_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField, type SelectOption } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { useKeptDraft } from "../useKeptDraft";

export const ROOMS_RULE: AmountRule = { min: 0, max: MAX_ROOMS, message: "Enter a number, such as 3 or 2.5." };
const THIS_YEAR = new Date().getFullYear();
const YEAR_RULE: AmountRule = { min: FIRST_YEAR_BUILT, max: THIS_YEAR + 2, isWhole: true, message: "Enter the year with four digits." };

type FigureKey = "sqft" | "bedrooms" | "bathrooms" | "yearBuilt";
const RULES: Record<FigureKey, AmountRule> = { sqft: SQFT_RULE, bedrooms: ROOMS_RULE, bathrooms: ROOMS_RULE, yearBuilt: YEAR_RULE };
const FIGURE_KEYS = Object.keys(RULES) as FigureKey[];

type Draft = Record<FigureKey | "address" | "locality" | "agent" | "propertyId" | "clientId", string>;

const draftOf = ({ property, propertyId, clientId, agent }: ValuationDetails): Draft => ({
  address: property.address, locality: property.locality, agent, propertyId: propertyId ?? "", clientId: clientId ?? "",
  sqft: amountText(property.sqft), bedrooms: amountText(property.bedrooms), bathrooms: amountText(property.bathrooms), yearBuilt: property.yearBuilt === null ? "" : String(property.yearBuilt),
});

type DraftErrors = Partial<Record<keyof Draft, string>>;

function check(draft: Draft): { details: ValuationDetails; errors: DraftErrors } {
  const read = FIGURE_KEYS.map((key) => [key, readRuled(draft[key], RULES[key])] as const);
  const figures = read.reduce((all, [key, result]) => ({ ...all, [key]: "error" in result ? null : result.value }), {} as Pick<ValuationProperty, FigureKey>);
  const wrong = read.reduce<DraftErrors>((all, [key, result]) => ("error" in result ? { ...all, [key]: result.error } : all), {});
  return {
    details: { property: { address: draft.address.trim(), locality: draft.locality.trim(), ...figures }, propertyId: draft.propertyId || null, clientId: draft.clientId || null, agent: draft.agent.trim() },
    errors: { ...(draft.address.trim() === "" && { address: "Enter the address." }), ...wrong },
  };
}

/** What is chosen stays a choice when its other end is gone, or saving would quietly drop it. */
const withChosen = (options: readonly SelectOption[], value: string, label: string): readonly SelectOption[] =>
  value === "" || options.some((option) => option.value === value) ? options : [{ value, label }, ...options];

interface PropertyFormProps {
  start: ValuationDetails;
  records: readonly PropertyRecord[];
  clients: readonly Client[];
  submitLabel: string;
  cancelLabel: string;
  /** Returns what went wrong, in words for the user, or null. */
  onSave: (details: ValuationDetails) => string | null;
  onSaved: () => void;
  onCancel: () => void;
  /** Keeps what can be read whenever a field is left. */
  onAutosave?: (details: ValuationDetails) => string | null;
  isFocusedOnOpen?: boolean;
  /** For a form that does not save as it goes: what is typed is kept under this name until it is saved (useKeptDraft). */
  draftName?: string;
}

/** What is known about a saved property, for the fields. */
const fromRecord = (record: PropertyRecord) => ({
  address: record.title, locality: record.locality, sqft: amountText(record.livingAreaSqft), bedrooms: amountText(record.bedrooms), bathrooms: amountText(record.bathrooms), yearBuilt: "",
});

export function withRecord(details: ValuationDetails, record: PropertyRecord | null): ValuationDetails {
  return record === null ? details : check({ ...draftOf({ ...details, propertyId: record.id }), ...fromRecord(record) }).details;
}

export default function PropertyForm({ start, records, clients, submitLabel, cancelLabel, onSave, onSaved, onCancel, onAutosave, isFocusedOnOpen, draftName }: PropertyFormProps) {
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<Draft>(draftName ?? null, () => draftOf(start));
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { details, errors: found } = check(draft);
  // A valuation that exists says at once what it could not keep.
  const errors = hasTried || onAutosave ? found : {};
  const isValid = Object.keys(found).length === 0;
  /** Every field that can be read is kept; one that cannot leaves the figure as it was. */
  const autosave = () => {
    if (!onAutosave) return;
    const unread = (Object.keys(found) as (FigureKey | "address")[]).reduce<Partial<ValuationProperty>>((all, key) => ({ ...all, [key]: start.property[key] }), {});
    setProblem(onAutosave({ ...details, property: { ...details.property, ...unread } }));
  };
  const set = (key: keyof Draft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const chooseProperty = (id: string) =>
    setDraft((current) => {
      const record = records.find((entry) => entry.id === id);
      const owner = clientOfProperty(clients, id)?.id;
      return { ...current, ...(record && fromRecord(record)), propertyId: id, clientId: owner ?? current.clientId };
    });
  const save = (): boolean => {
    setHasTried(true);
    const wrong = isValid ? onSave(details) : FIX_FIELDS;
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onCancel();
  };

  const propertyOptions = withChosen(records.map((record) => ({ value: record.id, label: [record.title, record.locality].filter(Boolean).join(", ") })), draft.propertyId, "Property no longer saved");
  const clientOptions = withChosen(clients.map((client) => ({ value: client.id, label: client.name })), draft.clientId, "Client no longer in your list");
  return (
    <div onBlur={autosave}>
      <StepForm submitLabel={submitLabel} skipLabel={cancelLabel} onSubmit={save} onSaved={onSaved} onNext={cancel} onBack={null} problem={problem} isFocusedOnOpen={isFocusedOnOpen && isFresh}>
        <ReturnedNote isShown={isReturned} cancelLabel={cancelLabel} />
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
          {propertyOptions.length > 0 && <SelectField label="Saved property (optional)" value={draft.propertyId} onChange={chooseProperty} options={propertyOptions} emptyLabel="None, type it in" hint="Fills in what you saved about it. Check the figures." />}
          <SelectField label="Client (optional)" value={draft.clientId} onChange={set("clientId")} options={clientOptions} emptyLabel="No client" hint={clientOptions.length === 0 ? "Add clients under Pipeline, then choose one here." : "Named on the listing presentation."} />
          <TextField label="Street address" value={draft.address} onChange={set("address")} error={errors.address} maxLength={MAX_ADDRESS_LENGTH} />
          <TextField label="City and state (optional)" value={draft.locality} onChange={set("locality")} maxLength={MAX_LOCALITY_LENGTH} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          <TextField label="Living area (sq ft)" value={draft.sqft} onChange={set("sqft")} error={errors.sqft} inputMode="decimal" />
          <TextField label="Bedrooms" value={draft.bedrooms} onChange={set("bedrooms")} error={errors.bedrooms} inputMode="decimal" />
          <TextField label="Bathrooms" value={draft.bathrooms} onChange={set("bathrooms")} error={errors.bathrooms} inputMode="decimal" />
          <TextField label="Year built" value={draft.yearBuilt} onChange={set("yearBuilt")} error={errors.yearBuilt} inputMode="numeric" />
        </div>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
          <TextField label="Agent" value={draft.agent} onChange={set("agent")} maxLength={MAX_AGENT_LENGTH} />
        </div>
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Only the address is needed. Without the living area the evidence cannot be rated above Limited.</p>
      </StepForm>
    </div>
  );
}
