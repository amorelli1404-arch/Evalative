"use client";

/**
 * components/dashboard/clients/ClientHomeForm.tsx
 *
 * Adds a property from the figures the agent has, for a client or on its own
 * in All properties. Nothing is looked up, and a figure left blank is marked
 * as not entered. The rules and limits are in lib/onboarding.ts.
 */

import { useState } from "react";
import { workspaceStorage } from "../../../lib/agency/workspaceStorage";
import { confirmFigures } from "../../../lib/enteredFigures";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, readLocalProperties } from "../../../lib/localPortfolio";
import { EMPTY_FIGURES_DRAFT, EMPTY_HOME_DRAFT, checkFiguresDraft, checkHomeDraft, figureChanges, withLivingArea, type FiguresDraft, type HomeDraft } from "../../../lib/onboarding";
import { DEFAULT_ASSUMPTIONS } from "../../../lib/premiumTypes";
import { PROPERTY_TYPE_OPTIONS, clearPropertyFacts, writePropertyFacts } from "../../../lib/propertyFacts";
import { removePropertySlots } from "../../../lib/propertySlots";
import LoanFields from "../addhome/LoanFields";
import { SelectField, TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { FACTS_CHANGED_EVENT, factStore } from "../usePropertyFacts";

const NOT_KEPT = "This browser refused to keep the property, so it was not added. Its storage may be full or blocked.";
const TYPE_OPTIONS = PROPERTY_TYPE_OPTIONS.map((value) => ({ value, label: value }));

/** The portfolio lists a property for this visit even when the browser refused it. A client's property has to last. */
function isStored(propertyId: string): boolean {
  try {
    return readLocalProperties(workspaceStorage).some((property) => property.id === propertyId);
  } catch {
    return false;
  }
}

/** Files the new property where it belongs. Returns what went wrong, or null. */
type OnAdded = (propertyId: string, name: string) => string | null;

/** Keeps what was typed: the property, its figures and its details, or none of it. Returns what went wrong, or null. */
function useAddTyped(onAdded: OnAdded) {
  const portfolio = useLocalPortfolio();
  return (home: HomeDraft, draft: FiguresDraft): string | null => {
    const year = new Date().getFullYear();
    const { facts, livingAreaSqft } = checkHomeDraft(home, year);
    const { figures, confirmed } = figureChanges(EMPTY_FIGURES_DRAFT, draft, checkFiguresDraft(draft, year));
    const added = portfolio.add(home.name, home.location, withLivingArea({ ...DEFAULT_ASSUMPTIONS, ...figures }, livingAreaSqft));
    if ("error" in added) return added.error;
    const isKept =
      isStored(added.id) &&
      confirmFigures(factStore, added.id, { ...confirmed, livingAreaSqft: livingAreaSqft === DEFAULT_ASSUMPTIONS.livingAreaSqft }) &&
      writePropertyFacts(factStore, added.id, facts, year);
    const wrong = isKept ? onAdded(added.id, home.name.trim()) : NOT_KEPT;
    if (wrong !== null) {
      // Taken back whole, so that trying again does not find the name in use.
      portfolio.remove(added.id);
      removePropertySlots(factStore, added.id);
      clearPropertyFacts(factStore, added.id);
      return wrong;
    }
    // The list was announced before its details were there.
    window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
    return null;
  };
}

interface ClientHomeFormProps {
  onAdded: OnAdded;
  onCancel: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  /** Puts the cursor in the first field as the form opens. */
  isFocusedOnOpen?: boolean;
}

export default function ClientHomeForm({ onAdded, onCancel, submitLabel = "Add this property", cancelLabel = "Cancel", isFocusedOnOpen = true }: ClientHomeFormProps) {
  const addTyped = useAddTyped(onAdded);
  const [home, setHome] = useState<HomeDraft>(EMPTY_HOME_DRAFT);
  const [draft, setDraft] = useState<FiguresDraft>(EMPTY_FIGURES_DRAFT);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const year = new Date().getFullYear();
  const foundInHome = checkHomeDraft(home, year).errors;
  const foundInFigures = checkFiguresDraft(draft, year).errors;
  const homeErrors = hasTried ? foundInHome : {};
  const errors = hasTried ? foundInFigures : {};
  const set = (key: keyof HomeDraft) => (value: string) => setHome((current) => ({ ...current, [key]: value }));
  const change = (next: Partial<FiguresDraft>) => setDraft((current) => ({ ...current, ...next }));

  const save = (): boolean => {
    setHasTried(true);
    const wrong = Object.keys({ ...foundInHome, ...foundInFigures }).length > 0 ? FIX_FIELDS : addTyped(home, draft);
    setProblem(wrong);
    return wrong === null;
  };

  return (
    <StepForm isFocusedOnOpen={isFocusedOnOpen} submitLabel={submitLabel} skipLabel={cancelLabel} onSubmit={save} onSaved={() => undefined} onNext={onCancel} onBack={null} problem={problem}>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <TextField label="Street address or name" value={home.name} onChange={set("name")} error={homeErrors.name} maxLength={MAX_NAME_LENGTH} />
        <TextField label="City and state (optional)" value={home.location} onChange={set("location")} maxLength={MAX_LOCATION_LENGTH} />
        <TextField label="Value ($)" value={draft.value} onChange={(value) => change({ value })} error={errors.value} inputMode="decimal" hint="Your own figure, such as from your CMA. It is never shown as a valuation." />
        <TextField label="Monthly rent ($)" value={draft.rent} onChange={(rent) => change({ rent })} error={errors.rent} inputMode="decimal" hint="Current rent, or the market rent you expect." />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
        <SelectField label="Property type" value={home.propertyType} onChange={set("propertyType")} error={homeErrors.propertyType} options={TYPE_OPTIONS} emptyLabel="Not entered" />
        <TextField label="Bedrooms" value={home.bedrooms} onChange={set("bedrooms")} error={homeErrors.bedrooms} inputMode="numeric" />
        <TextField label="Bathrooms" value={home.bathrooms} onChange={set("bathrooms")} error={homeErrors.bathrooms} inputMode="decimal" />
        <TextField label="Living area (sq ft)" value={home.livingArea} onChange={set("livingArea")} error={homeErrors.livingArea} inputMode="numeric" />
      </div>
      <LoanFields draft={draft} errors={errors} onChange={change} />
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Only the address is needed. A figure you leave blank is marked as not entered, and you can add it later.</p>
    </StepForm>
  );
}
