"use client";

/**
 * components/dashboard/PropertyFactsEditor.tsx
 *
 * Where the user records facts the sync did not give for the property that
 * is open: property type, bedrooms, bathrooms, year built, lot size, what the
 * owner paid, and a link to the listing kept as a reference. Saved in this browser only
 * (lib/propertyFacts.ts); nothing is sent to Evalative and the listing link
 * is never fetched -- it is only shown back as a link the user can follow.
 *
 * It works for a synced property and for one kept in this browser, which has
 * no sync to fill anything in. The sample property cannot be edited: the form
 * is replaced by one sentence. Living area is not a field here because it is
 * one of the workspace's own figures.
 */

import { useState, type FormEvent } from "react";
import { useIsShared } from "./agency/AgencyAccountProvider";
import { useWorkScope } from "./agency/useWorkScope";
import {
  EMPTY_FACTS_DRAFT,
  FACT_LIMITS,
  PROPERTY_TYPE_OPTIONS,
  describeFacts,
  draftFromFacts,
  listingHostname,
  mergeFacts,
  normalizeListingUrl,
  validateFactsDraft,
  type EnteredFactKey,
  type EnteredFacts,
  type FactsDraft,
  type MergedFactKey,
  type SyncedFacts,
} from "../../lib/propertyFacts";
import { LoadingState } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { SecondaryButton } from "./cards";
import { INPUT_STYLE, SectionHeader, TextAction } from "./ui";
import { usePropertyFacts } from "./usePropertyFacts";

const SECTION_TITLE_ID = "property-facts-title";
const SAVED_MESSAGE = "Saved.";
const CLEARED_MESSAGE = "Your entries for this property were removed.";
const STORAGE_REFUSED_MESSAGE = "Not saved: this browser is blocking storage for this site.";
const FIX_FIELDS_MESSAGE = "Not saved yet. Fix the marked fields and save again.";

interface FieldSpec {
  key: EnteredFactKey;
  label: string;
  hint: string;
  inputMode?: "numeric" | "decimal" | "url";
}

const FIELDS: readonly FieldSpec[] = [
  { key: "propertyType", label: "Property type", hint: "Leave on “Not entered” if you are not sure." },
  { key: "bedrooms", label: "Bedrooms", hint: `A whole number, ${FACT_LIMITS.minRooms} to ${FACT_LIMITS.maxRooms}.`, inputMode: "numeric" },
  { key: "bathrooms", label: "Bathrooms", hint: "Count a half bath as 0.5, for example 2.5.", inputMode: "decimal" },
  { key: "yearBuilt", label: "Year built", hint: `Four digits, ${FACT_LIMITS.minYearBuilt} or later.`, inputMode: "numeric" },
  { key: "lotSizeSqft", label: "Lot size (sq ft)", hint: "The land, not the living area. One acre is 43,560 sq ft.", inputMode: "decimal" },
  { key: "purchasePrice", label: "Purchase price paid ($)", hint: "What the owner paid. Compared with the value today under All properties. Never used in the analysis.", inputMode: "decimal" },
  { key: "listingUrl", label: "Listing link", hint: "Kept as a reference for you. Evalative does not read or import the listing.", inputMode: "url" },
];

interface FactFieldProps {
  spec: FieldSpec;
  value: string;
  error: string | undefined;
  /** What the sync supplied for this fact, as text, when it did. */
  syncedText: string | undefined;
  onChange: (value: string) => void;
}

function FactField({ spec, value, error, syncedText, onChange }: FactFieldProps) {
  const inputId = `property-fact-${spec.key}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const shared = {
    id: inputId,
    value,
    "aria-describedby": error ? `${hintId} ${errorId}` : hintId,
    "aria-invalid": error ? true : undefined,
    className: "ws-input w-full min-h-[44px] px-3 border",
    style: { ...INPUT_STYLE, ...TYPE.body, lineHeight: 1.4, borderColor: error ? COLORS.clay : INPUT_STYLE.borderColor },
  } as const;

  return (
    <div className={spec.key === "listingUrl" ? "sm:col-span-2 lg:col-span-3" : ""}>
      <label htmlFor={inputId} className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.ink }}>
        {spec.label}
      </label>
      {spec.key === "propertyType" ? (
        <select {...shared} onChange={(event) => onChange(event.target.value)}>
          <option value="">Not entered</option>
          {PROPERTY_TYPE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input
          {...shared}
          type="text"
          inputMode={spec.inputMode}
          autoComplete="off"
          spellCheck={false}
          maxLength={spec.key === "listingUrl" ? FACT_LIMITS.maxListingUrlLength : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      <p id={hintId} className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {spec.hint}
        {syncedText && ` The update already supplies “${syncedText}”, and that is what the analysis shows.`}
      </p>
      {error && (
        <p id={errorId} className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>
          <span aria-hidden="true">! </span>{error}
        </p>
      )}
    </div>
  );
}

/** The saved listing link, shown by hostname. A link that is not plain http(s) is never rendered. */
function ListingReference({ url }: { url: string | undefined }) {
  const href = normalizeListingUrl(url);
  const hostname = listingHostname(url);
  if (href === null || hostname === null) return null;
  return (
    <p className="mt-5 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      Saved listing link:{" "}
      <a href={href} target="_blank" rel="noopener noreferrer" className="ws-link" style={{ color: COLORS.ink }}>
        {hostname}<span className="sr-only"> (opens in a new tab)</span>
      </a>
      . It opens the listing site in a new tab. Evalative does not read or import anything from it.
    </p>
  );
}

interface FactsFormProps {
  savedFacts: EnteredFacts;
  synced: SyncedFacts;
  /** False where another form on the page asks what the owner paid (addhome/HomeNumbers.tsx); this one then leaves the answer alone. */
  asksPrice: boolean;
  onSave: (facts: EnteredFacts) => boolean;
  onClear: () => boolean;
}

function FactsForm({ savedFacts, synced, asksPrice, onSave, onClear }: FactsFormProps) {
  const [draft, setDraft] = useState<FactsDraft>(() => draftFromFacts(savedFacts));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null);

  const validation = validateFactsDraft(draft, new Date().getFullYear());
  const errors = hasTriedToSave ? validation.errors : {};
  const syncedText = new Map<MergedFactKey, string>(describeFacts(mergeFacts(synced, {})).map((line) => [line.key, line.text]));
  const hasSomethingToClear = Object.keys(savedFacts).length > 0 || Object.values(draft).some((text) => text !== "");

  const changeField = (key: EnteredFactKey, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasTriedToSave(true);
    if (!validation.isValid) {
      setMessage({ text: FIX_FIELDS_MESSAGE, isProblem: true });
      return;
    }
    const next = asksPrice ? validation.facts : { ...validation.facts, purchasePrice: savedFacts.purchasePrice };
    const isSaved = onSave(next);
    if (isSaved) setDraft(draftFromFacts(next));
    setMessage(isSaved ? { text: SAVED_MESSAGE, isProblem: false } : { text: STORAGE_REFUSED_MESSAGE, isProblem: true });
  };

  const handleClear = () => {
    const isCleared = onClear();
    if (isCleared) {
      setDraft(EMPTY_FACTS_DRAFT);
      setHasTriedToSave(false);
    }
    setMessage(isCleared ? { text: CLEARED_MESSAGE, isProblem: false } : { text: STORAGE_REFUSED_MESSAGE, isProblem: true });
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby={SECTION_TITLE_ID}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-5">
        {FIELDS.filter(({ key }) => asksPrice || key !== "purchasePrice").map((spec) => (
          <FactField
            key={spec.key}
            spec={spec}
            value={draft[spec.key]}
            error={errors[spec.key]}
            syncedText={spec.key === "listingUrl" || spec.key === "purchasePrice" ? undefined : syncedText.get(spec.key)}
            onChange={(value) => changeField(spec.key, value)}
          />
        ))}
      </div>

      <div className="no-print mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <SecondaryButton type="submit">Save details</SecondaryButton>
        {hasSomethingToClear && <TextAction onClick={handleClear}>Clear my entries</TextAction>}
        <p role="status" style={{ ...TYPE.caption, color: message?.isProblem ? COLORS.clay : COLORS.moss }}>
          {message && <><span aria-hidden="true">{message.isProblem ? "! " : "✓ "}</span>{message.text}</>}
        </p>
      </div>

      <ListingReference url={savedFacts.listingUrl} />
    </form>
  );
}

interface PropertyFactsEditorProps {
  /** The open property, synced or kept in this browser; null for the sample property, which cannot be edited. */
  propertyId: string | null;
  /** The property's street address, to say which property the details belong to. */
  propertyLabel?: string | null;
  /** What the sync supplied, so the form can say when an entry would not be used. */
  synced?: SyncedFacts;
  /** The property is kept in this browser, so there is no sync to speak of. */
  isOwnHome?: boolean;
  /** False where HomeNumbers asks what the owner paid. */
  asksPrice?: boolean;
}

const NO_SYNCED_FACTS: SyncedFacts = {};
const KEPT_HERE = "saved in this browser only: they are not sent to Evalative, do not follow you to another device, and are marked “Your figure” wherever they appear.";
const KEPT_SHARED = "saved with your agency for the whole team, and are marked “Your figure” wherever they appear.";
const KEPT_APART = "saved with your agency for everybody who can open this property, and are marked “Your figure” wherever they appear.";
const describe = (kept: string) => ({
  own: `Add what you know about the property. These details are ${kept} To change the living area, open Investment returns and look under Purchase, Advanced settings.`,
  synced: `Fill in what the update did not give. These details are ${kept} A loaded value always takes the place of yours.`,
});

export default function PropertyFactsEditor({ propertyId, propertyLabel = null, synced = NO_SYNCED_FACTS, isOwnHome = false, asksPrice = true }: PropertyFactsEditorProps) {
  const { facts, isLoaded, save, clear } = usePropertyFacts(propertyId);
  const isShared = useIsShared();
  const isApart = useWorkScope() !== null;
  const description = describe(isApart ? KEPT_APART : isShared ? KEPT_SHARED : KEPT_HERE);

  return (
    <div className={`ws-panel ${SPACE.panel}`}>
      <SectionHeader
        id={SECTION_TITLE_ID}
        className="mb-5"
        title={propertyLabel ? `Property details: ${propertyLabel}` : "Property details"}
        description={propertyId ? description[isOwnHome ? "own" : "synced"] : undefined}
      />
      {!propertyId ? (
        <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          The sample property&apos;s details are fixed. Open a property you saved to record its details here.
        </p>
      ) : !isLoaded ? (
        <LoadingState label="Loading the saved details" lines={2} />
      ) : (
        <FactsForm key={propertyId} savedFacts={facts} synced={synced} asksPrice={asksPrice} onSave={save} onClear={clear} />
      )}
    </div>
  );
}
