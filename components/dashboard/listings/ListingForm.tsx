"use client";

/**
 * components/dashboard/listings/ListingForm.tsx
 *
 * Adds a listing or changes one. Only the property is needed. A property
 * that is not saved yet is typed in first, with the same form a client's
 * property is added with; what was entered for the listing stays.
 */

import { useEffect, useId, useRef, useState } from "react";
import { missingClientChoice } from "../../../lib/agency/workScope";
import { clientOfProperty, type Client } from "../../../lib/clients";
import {
  EMPTY_LISTING, LISTING_DATES, LISTING_DATE_KEYS, LISTING_STAGES, MAX_AGENT_LENGTH, MAX_LISTING_NOTES_LENGTH, MAX_NEXT_TASK_LENGTH,
  listingErrors, propertyFigures, type Listing, type ListingDetails, type ListingErrors, type ListingStage,
} from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useCanBeElsewhere, useClientPeople } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import ClientHomeForm from "../clients/ClientHomeForm";
import ReturnedNote from "../clients/ReturnedNote";
import { SelectField, TextField, type SelectOption } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";
import { useDraftShelf, useKeptDraft } from "../useKeptDraft";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { DateField, LABEL_STYLE, PRICE_RULE, amountText, readRuled } from "./fields";
import { missingTitle } from "./listingText";
import { STAGE_OPTIONS } from "./StageControl";

/** What is chosen stays a choice when its other end is gone, or saving would quietly drop it. */
function withChosen(options: readonly SelectOption[], value: string | null, label: string): readonly SelectOption[] {
  return value === null || value === "" || options.some((option) => option.value === value) ? options : [{ value, label }, ...options];
}

function NotesField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block mb-1.5" style={LABEL_STYLE}>Notes (optional)</label>
      <textarea id={id} value={value} rows={3} maxLength={MAX_LISTING_NOTES_LENGTH} aria-describedby={`${id}-hint`} onChange={(event) => onChange(event.target.value)} className="ws-input w-full px-3 py-2 border" style={{ ...INPUT_STYLE, ...TYPE.body }} />
      <p id={`${id}-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>For your agency only, never printed.</p>
    </div>
  );
}

/** The step before the listing itself, for a property that is not saved yet. */
function NewProperty({ draftName, onAdded, onCancel }: { draftName: string; onAdded: (propertyId: string) => void; onCancel: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>First, the property</h4>
        <p className="mt-1 max-w-2xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>It is saved with your properties. The details of the listing come next.</p>
      </div>
      <ClientHomeForm draftName={draftName} onCancel={onCancel} onAdded={(propertyId) => { onAdded(propertyId); return null; }} />
    </div>
  );
}

type OldFigures = "" | "remove" | "keep";
const OLD_FIGURES: readonly SelectOption[] = [
  { value: "remove", label: "Remove it: this is a different property" },
  { value: "keep", label: "Keep it: this is the same property" },
];

interface Typed {
  details: ListingDetails;
  priceText: string;
  hasTypedAgent: boolean;
  /** What happens to the figures of the property before. Neither is assumed. */
  oldFigures: OldFigures;
}

interface ListingFormProps {
  /** What is typed is kept under this name until it is saved (useKeptDraft). */
  draftName: string;
  listings: readonly Listing[];
  /** The listing being changed; null for a new one. */
  listing: Listing | null;
  /** The properties and clients to choose from. */
  records: readonly PropertyRecord[];
  clients: readonly Client[];
  /** The name on the agency's own reports; empty when it is not entered. */
  defaultAgent: string;
  /** The client and property a new listing opens with. */
  start?: Partial<Pick<ListingDetails, "clientId" | "propertyId">>;
  /** A property can be typed in here. */
  canAddProperty: boolean;
  /** Opens on typing in a property, because there is none to choose. */
  startsWithProperty?: boolean;
  today: string;
  /** Returns what went wrong, in words for the user, or null. */
  onSave: (draft: ListingDetails, opened: ListingDetails, isCleared: boolean) => string | null;
  onCancel: () => void;
}

export default function ListingForm({ draftName, listings, listing, records, clients, defaultAgent, start, canAddProperty, startsWithProperty = false, today, onSave, onCancel }: ListingFormProps) {
  const workspace = useWorkspace();
  const shelf = useDraftShelf();
  const { scope, labelOf } = useClientPeople();
  const canBeElsewhere = useCanBeElsewhere();
  const { opened: { details: opened }, draft: { details: draft, priceText, hasTypedAgent, oldFigures }, setDraft: setTyped, isReturned, isFresh, forget } = useKeptDraft<Typed>(draftName, () => {
    const details = listing ?? { ...EMPTY_LISTING, agent: defaultAgent, ...start };
    return { details, priceText: amountText(details.listPrice), hasTypedAgent: listing !== null, oldFigures: "" };
  });
  const setDraft = (change: (current: ListingDetails) => ListingDetails) => setTyped((current) => ({ ...current, details: change(current.details) }));
  // The agent's name can arrive after the form opens, so it is followed until one is typed.
  const agent = hasTypedAgent ? draft.agent : defaultAgent;
  const propertyDraftName = `${draftName}/property`;
  const [isAddingProperty, setIsAddingProperty] = useState(() => canAddProperty && (startsWithProperty || shelf.find(propertyDraftName) !== null));
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fieldsRef = useRef<HTMLDivElement>(null);
  // The property comes first, and its field is where the step for a new one returns to.
  const shouldFocus = useRef(isFresh);
  useEffect(() => {
    if (shouldFocus.current && !isAddingProperty) fieldsRef.current?.querySelector<HTMLElement>("select")?.focus();
    shouldFocus.current = true;
  }, [isAddingProperty]);

  const price = readRuled(priceText, PRICE_RULE);
  const details: ListingDetails = { ...draft, agent, listPrice: "error" in price ? null : price.value };
  const found: ListingErrors = { ...listingErrors(listings, details, listing?.id ?? null, today), ...("error" in price && { listPrice: price.error }) };
  // The figures of the old property, once another is chosen here. Moved there in another tab already, they are the new one's.
  const isMoving = listing !== null && draft.propertyId !== "" && draft.propertyId !== opened.propertyId && draft.propertyId !== listing.propertyId;
  const figures = isMoving ? propertyFigures(listing) : [];
  const isUndecided = figures.length > 0 && oldFigures === "";
  const errors: ListingErrors = hasTried ? found : {};
  const set = <Key extends keyof ListingDetails>(key: Key) => (value: ListingDetails[Key]) => setDraft((current) => ({ ...current, [key]: value }));

  const chooseProperty = (propertyId: string) => {
    // The answer was given about the property chosen before.
    if (propertyId !== draft.propertyId) setTyped((current) => ({ ...current, oldFigures: "" }));
    setDraft((current) => {
      const owner = clientOfProperty(clients, propertyId)?.id ?? null;
      // A client that only came with the property before goes with it.
      const cameAlong = current.clientId !== null && current.clientId === clientOfProperty(clients, current.propertyId)?.id;
      return { ...current, propertyId, clientId: owner ?? (cameAlong ? null : current.clientId) };
    });
  };
  const save = (): boolean => {
    setHasTried(true);
    const wrong = Object.keys(found).length > 0 || isUndecided ? found.list ?? FIX_FIELDS : onSave(details, opened, figures.length > 0 && oldFigures === "remove");
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };
  const cancel = () => {
    forget();
    onCancel();
  };

  if (isAddingProperty) return <NewProperty draftName={propertyDraftName} onCancel={() => setIsAddingProperty(false)} onAdded={(id) => { chooseProperty(id); setIsAddingProperty(false); }} />;

  const propertyOptions = withChosen(records.map((record) => ({ value: record.id, label: [record.title, record.locality].filter(Boolean).join(", ") })), draft.propertyId, missingTitle(draft.propertyId, workspace, canBeElsewhere));
  const clientOptions = withChosen(clients.map((client) => ({ value: client.id, label: labelOf(client) })), draft.clientId, missingClientChoice(scope));
  return (
    // A saved form is closed by whoever opened it.
    <StepForm submitLabel={listing ? "Save changes" : "Add listing"} skipLabel="Cancel" onSubmit={save} onSaved={() => undefined} onNext={cancel} onBack={null} problem={problem}>
      <ReturnedNote isShown={isReturned} />
      <div ref={fieldsRef} className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <div className="min-w-0">
          <SelectField label="Property" value={draft.propertyId} onChange={chooseProperty} options={propertyOptions} emptyLabel="Choose the property" error={errors.propertyId} />
          {canAddProperty && <div className="mt-2"><SecondaryButton onClick={() => setIsAddingProperty(true)}>Type in a new property</SecondaryButton></div>}
        </div>
        <SelectField label="Client" value={draft.clientId ?? ""} onChange={(value) => set("clientId")(value || null)} options={clientOptions} emptyLabel="No client" hint={clientOptions.length === 0 ? "You have no clients yet. Add one under Clients and choose it here later." : undefined} />
        <TextField label="Agent" value={agent} onChange={(value) => setTyped((current) => ({ ...current, hasTypedAgent: true, details: { ...current.details, agent: value } }))} maxLength={MAX_AGENT_LENGTH} />
        <SelectField label="Stage" value={draft.stage === "lead" ? "" : draft.stage} onChange={(value) => set("stage")((value || "lead") as ListingStage)} options={STAGE_OPTIONS} emptyLabel={LISTING_STAGES.lead} />
        <TextField label="List price ($, optional)" value={priceText} onChange={(value) => setTyped((current) => ({ ...current, priceText: value }))} inputMode="decimal" error={errors.listPrice} />
      </div>
      {figures.length > 0 && (
        <SelectField
          label="What was entered for the old property"
          value={oldFigures}
          onChange={(value) => setTyped((current) => ({ ...current, oldFigures: value as OldFigures }))}
          options={OLD_FIGURES}
          emptyLabel="Choose one"
          error={hasTried && isUndecided ? "Choose whether to remove or keep it." : undefined}
          hint={`This listing has: ${figures.join(", ")}. The list price, commission, dates, next task and notes stay either way, so check them.`}
        />
      )}
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <TextField label="Next task (optional)" value={draft.nextTask} onChange={set("nextTask")} maxLength={MAX_NEXT_TASK_LENGTH} hint="For example: send the net sheet, book the photographer." />
        {draft.nextTask.trim() !== "" && <DateField label="Due (optional)" value={draft.nextTaskOn} onChange={set("nextTaskOn")} error={errors.nextTaskOn} hint="It shows on your Dashboard on this day." />}
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Dates (optional)</legend>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-5">
          {LISTING_DATE_KEYS.map((key) => (
            <DateField
              key={key}
              label={LISTING_DATES[key]}
              value={draft[key]}
              onChange={set(key)}
              error={errors[key]}
              hint={key === "listedOn" && draft.stage === "active" && draft.listedOn === null ? "An active listing needs this to count its days on market." : undefined}
            />
          ))}
        </div>
      </fieldset>
      <NotesField value={draft.notes} onChange={set("notes")} />
    </StepForm>
  );
}
