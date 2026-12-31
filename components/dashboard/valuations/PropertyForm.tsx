"use client";

/**
 * components/dashboard/valuations/PropertyForm.tsx
 *
 * Step one: the home being valued, for which client and by which agent. A
 * saved property fills in what is known about it; everything can be typed.
 * In a valuation that exists, what is typed is saved as each field is left.
 */

import { useRef, useState } from "react";
import { missingClientChoice } from "../../../lib/agency/workScope";
import { clientOfProperty, type Client } from "../../../lib/clients";
import { PROPERTY_TYPE_OPTIONS } from "../../../lib/propertyFacts";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { readPropertyType } from "../../../lib/propertyTypes";
import { isSameHome } from "../../../lib/sameHome";
import { FIRST_YEAR_BUILT, MAX_ADDRESS_LENGTH, MAX_AGENT_LENGTH, MAX_LOCALITY_LENGTH, MAX_ROOMS, type ValuationDetails, type ValuationProperty } from "../../../lib/valuations";
import { useCanBeElsewhere, useClientPeople } from "../agency/useWorkScope";
import ReturnedNote from "../clients/ReturnedNote";
import { SQFT_RULE, amountText, readRuled, type AmountRule } from "../listings/fields";
import { SelectField, TextField, type SelectOption } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { useKeptDraft, type Held } from "../useKeptDraft";
import HomeQuestion, { PUT_BACK } from "./HomeQuestion";
import { asNewHome, asOldHome, isFilledIn, lostFigures, withReadable } from "./homeChange";

/** "Other" is left out: nothing could be compared by it. */
export const TYPE_OPTIONS: readonly SelectOption[] = PROPERTY_TYPE_OPTIONS.filter((option) => option !== "Other").map((option) => ({ value: option, label: option }));
export const ROOMS_RULE: AmountRule = { min: 0, max: MAX_ROOMS, message: "Enter a number, such as 3 or 2.5." };
const THIS_YEAR = new Date().getFullYear();
const YEAR_RULE: AmountRule = { min: FIRST_YEAR_BUILT, max: THIS_YEAR + 2, isWhole: true, message: "Enter the year with four digits." };

type FigureKey = "sqft" | "bedrooms" | "bathrooms" | "yearBuilt";
const RULES: Record<FigureKey, AmountRule> = { sqft: SQFT_RULE, bedrooms: ROOMS_RULE, bathrooms: ROOMS_RULE, yearBuilt: YEAR_RULE };
const FIGURE_KEYS = Object.keys(RULES) as FigureKey[];

type Draft = Record<FigureKey | "address" | "locality" | "agent" | "propertyId" | "clientId" | "propertyType", string>;

const draftOf = ({ property, propertyId, clientId, agent }: ValuationDetails): Draft => ({
  address: property.address, locality: property.locality, agent, propertyId: propertyId ?? "", clientId: clientId ?? "", propertyType: property.propertyType ?? "",
  sqft: amountText(property.sqft), bedrooms: amountText(property.bedrooms), bathrooms: amountText(property.bathrooms), yearBuilt: property.yearBuilt === null ? "" : String(property.yearBuilt),
});

type DraftErrors = Partial<Record<keyof Draft, string>>;

function check(draft: Draft): { details: ValuationDetails; errors: DraftErrors } {
  const read = FIGURE_KEYS.map((key) => [key, readRuled(draft[key], RULES[key])] as const);
  const figures = read.reduce((all, [key, result]) => ({ ...all, [key]: "error" in result ? null : result.value }), {} as Pick<ValuationProperty, FigureKey>);
  const wrong = read.reduce<DraftErrors>((all, [key, result]) => ("error" in result ? { ...all, [key]: result.error } : all), {});
  const propertyType = readPropertyType(draft.propertyType);
  return {
    details: { property: { address: draft.address.trim(), locality: draft.locality.trim(), ...figures, ...(propertyType !== null && { propertyType }) }, propertyId: draft.propertyId || null, clientId: draft.clientId || null, agent: draft.agent.trim() },
    errors: { ...(draft.address.trim() === "" && { address: "Enter the address." }), ...wrong },
  };
}

/** What is chosen stays a choice when its other end is gone, or saving would quietly drop it. */
const withChosen = (options: readonly SelectOption[], value: string, label: string): readonly SelectOption[] =>
  value === "" || options.some((option) => option.value === value) ? options : [{ value, label }, ...options];

const homeOf = ({ address, locality }: Pick<ValuationProperty, "address" | "locality">) => ({ title: address, locality });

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
  /** What is entered for the home in `start`, by name. With another home, the agent is asked about it before anything is saved. */
  figures?: readonly string[];
  /** Saves another home, without those figures or with them. */
  onChangeHome?: (details: ValuationDetails, isCleared: boolean) => string | null;
  isFocusedOnOpen?: boolean;
  /** What is typed and not saved is kept under this name (useKeptDraft). */
  draftName?: string;
}

/** What is known about a saved property, for the fields. */
const fromRecord = (record: PropertyRecord) => ({
  address: record.title, locality: record.locality, sqft: amountText(record.livingAreaSqft), bedrooms: amountText(record.bedrooms), bathrooms: amountText(record.bathrooms), yearBuilt: "", propertyType: readPropertyType(record.propertyType) ?? "",
});

export function withRecord(details: ValuationDetails, record: PropertyRecord | null): ValuationDetails {
  return record === null ? details : check({ ...draftOf({ ...details, propertyId: record.id }), ...fromRecord(record) }).details;
}

/** What was typed stays. Every other field is as it is saved now. */
function onTopOf(now: Draft, { opened, draft }: Held<Draft>): Held<Draft> {
  const typed = Object.entries(draft).filter(([key, value]) => value !== opened[key as keyof Draft]);
  return { opened: now, draft: { ...now, ...Object.fromEntries(typed) } };
}

export default function PropertyForm({ start, records, clients, submitLabel, cancelLabel, onSave, onSaved, onCancel, onAutosave, figures = [], onChangeHome, isFocusedOnOpen, draftName }: PropertyFormProps) {
  /** With figures entered, the address is another home's than the one they were entered for. */
  const isAnother = ({ address, locality }: Draft): boolean => figures.length > 0 && address.trim() !== "" && !isSameHome(homeOf(start.property), homeOf({ address, locality }));
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<Draft>(draftName ?? null, () => draftOf(start), (typed) => !onAutosave || isAnother(typed), (held) => (onAutosave ? onTopOf(draftOf(start), held) : held));
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The address was left as another home's. Not while it is being typed: every change of one starts as a wrong address. */
  const [isAsking, setIsAsking] = useState(isReturned);
  const [answer, setAnswer] = useState("");
  const answerRef = useRef<HTMLParagraphElement>(null);
  const { details, errors: found } = check(draft);
  const isMoving = isAnother(draft);
  const unread = Object.keys(found) as (FigureKey | "address")[];
  // A valuation that exists says at once what it could not keep.
  const errors: DraftErrors = { ...(isAsking && isMoving && { address: "Not saved yet. Answer the question below first." }), ...(hasTried || onAutosave ? found : {}) };
  const isValid = Object.keys(found).length === 0;
  /** Every field that can be read is kept; one that cannot leaves the figure as it was. */
  const autosave = () => {
    if (!onAutosave) return;
    setIsAsking(isMoving);
    if (isMoving) return;
    const kept = withReadable(details, start, unread);
    // The old address is back after a question: what another saved property filled in must not stay.
    const old = isAsking ? asOldHome(kept, start) : kept;
    if (old !== kept) setDraft(draftOf(old));
    setProblem(onAutosave(old));
  };
  const set = (key: keyof Draft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const chooseProperty = (id: string) => {
    const record = records.find((entry) => entry.id === id);
    setIsAsking(record ? isAnother({ ...draft, ...fromRecord(record) }) : isMoving);
    setDraft((current) => {
      const owner = clientOfProperty(clients, id)?.id;
      return { ...current, ...(record && fromRecord(record)), propertyId: id, clientId: owner ?? current.clientId };
    });
  };
  const showAnswer = (text: string) => {
    setIsAsking(false);
    setAnswer(text);
    // The button that was pressed is gone.
    window.requestAnimationFrame(() => answerRef.current?.focus());
  };
  const changeHome = (isCleared: boolean) => {
    const next = isCleared ? asNewHome(details, start) : withReadable(details, start, unread);
    const wrong = onChangeHome?.(next, isCleared) ?? null;
    setProblem(wrong);
    if (wrong !== null) return;
    if (isCleared) setDraft(draftOf(next));
    showAnswer(isCleared ? `Saved. What was entered for ${start.property.address} was removed.${isFilledIn(details, start) ? "" : " Enter the size and rooms of the new home."}` : "Saved. The figures were kept.");
  };
  const putBack = () => {
    setDraft(draftOf(start));
    setProblem(null);
    showAnswer(`Nothing was changed. This is still the valuation of ${start.property.address}.`);
  };
  const save = (): boolean => {
    setHasTried(true);
    setIsAsking(isMoving);
    const wrong = isValid && !isMoving ? onSave(details) : FIX_FIELDS;
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    // A form that saves as it goes is only left, so what waits for an answer stays.
    if (!onAutosave) forget();
    onCancel();
  };

  const { scope, labelOf } = useClientPeople();
  const canBeElsewhere = useCanBeElsewhere();
  const propertyOptions = withChosen(records.map((record) => ({ value: record.id, label: [record.title, record.locality].filter(Boolean).join(", ") })), draft.propertyId, canBeElsewhere ? "Property not available" : "Property no longer saved");
  const clientOptions = withChosen(clients.map((client) => ({ value: client.id, label: labelOf(client) })), draft.clientId, missingClientChoice(scope));
  return (
    <div onBlur={autosave}>
      <StepForm submitLabel={submitLabel} skipLabel={cancelLabel} onSubmit={save} onSaved={onSaved} onNext={cancel} onBack={null} problem={problem} isFocusedOnOpen={isFocusedOnOpen && isFresh}>
        <ReturnedNote isShown={isReturned && (!onAutosave || isMoving)} cancelLabel={onAutosave ? PUT_BACK : cancelLabel} />
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
          {propertyOptions.length > 0 && <SelectField label="Saved property (optional)" value={draft.propertyId} onChange={chooseProperty} options={propertyOptions} emptyLabel="None, type it in" hint="Fills in what you saved about it. Check the figures." />}
          <SelectField label="Client (optional)" value={draft.clientId} onChange={set("clientId")} options={clientOptions} emptyLabel="No client" hint={clientOptions.length === 0 ? "Add clients under Pipeline, then choose one here." : "Named on the listing presentation."} />
          <TextField label="Street address" value={draft.address} onChange={set("address")} error={errors.address} maxLength={MAX_ADDRESS_LENGTH} />
          <TextField label="City, state and ZIP code (optional)" value={draft.locality} onChange={set("locality")} maxLength={MAX_LOCALITY_LENGTH} hint="Such as Austin, TX 78704. It finds the sales near the property in your records." />
        </div>
        {isAsking && isMoving && <HomeQuestion oldAddress={start.property.address} figures={lostFigures(figures, details, start)} onAnswer={changeHome} onPutBack={putBack} />}
        <p ref={answerRef} role="status" tabIndex={-1} className={answer === "" || isMoving ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink }}>{isMoving ? "" : answer}</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          <TextField label="Living area (sq ft)" value={draft.sqft} onChange={set("sqft")} error={errors.sqft} inputMode="decimal" />
          <TextField label="Bedrooms" value={draft.bedrooms} onChange={set("bedrooms")} error={errors.bedrooms} inputMode="decimal" />
          <TextField label="Bathrooms" value={draft.bathrooms} onChange={set("bathrooms")} error={errors.bathrooms} inputMode="decimal" />
          <TextField label="Year built" value={draft.yearBuilt} onChange={set("yearBuilt")} error={errors.yearBuilt} inputMode="numeric" />
        </div>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
          <SelectField label="Property type (optional)" value={draft.propertyType ?? ""} onChange={set("propertyType")} options={TYPE_OPTIONS} emptyLabel="Not given" hint="Homes known to be another type are not suggested." />
          <TextField label="Agent" value={draft.agent} onChange={set("agent")} maxLength={MAX_AGENT_LENGTH} />
        </div>
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Only the address is needed. Without the living area the evidence cannot be rated above Limited.</p>
      </StepForm>
    </div>
  );
}
