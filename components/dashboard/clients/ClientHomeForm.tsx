"use client";

/**
 * components/dashboard/clients/ClientHomeForm.tsx
 *
 * Adds a home for one client from the figures the agency has: the same
 * fields, limits and storage as the first-time setup. Nothing is looked up,
 * and a figure left blank is marked as not entered.
 */

import { useState } from "react";
import { confirmFigures } from "../../../lib/enteredFigures";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, readLocalProperties } from "../../../lib/localPortfolio";
import { EMPTY_FIGURES_DRAFT, checkFiguresDraft, figureChanges, type FiguresDraft } from "../../../lib/onboarding";
import { DEFAULT_ASSUMPTIONS } from "../../../lib/premiumTypes";
import { LoanFields } from "../personal/PropertySteps";
import { TextField } from "../personal/fields";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { FACTS_CHANGED_EVENT, factStore } from "../usePropertyFacts";

const NAME_MISSING = "Enter the home's address or a name for it.";
const NOT_KEPT = "This browser refused to keep the home, so it was not added. Its storage may be full or blocked.";

/** The portfolio lists a home for this visit even when the browser refused it. A client's home has to last. */
function isStored(propertyId: string): boolean {
  try {
    return readLocalProperties(window.localStorage).some((property) => property.id === propertyId);
  } catch {
    return false;
  }
}

interface ClientHomeFormProps {
  /** Files the new home under the client. Returns what went wrong, or null. */
  onAdded: (propertyId: string, name: string) => string | null;
  onCancel: () => void;
}

export default function ClientHomeForm({ onAdded, onCancel }: ClientHomeFormProps) {
  const portfolio = useLocalPortfolio();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [draft, setDraft] = useState<FiguresDraft>(EMPTY_FIGURES_DRAFT);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const checked = checkFiguresDraft(draft, new Date().getFullYear());
  const errors = hasTried ? checked.errors : {};
  const change = (next: Partial<FiguresDraft>) => setDraft((current) => ({ ...current, ...next }));

  const add = (): string | null => {
    if (name.trim() === "" || Object.keys(checked.errors).length > 0) return FIX_FIELDS;
    const { figures, confirmed } = figureChanges(EMPTY_FIGURES_DRAFT, draft, checked);
    const added = portfolio.add(name, location, { ...DEFAULT_ASSUMPTIONS, ...figures });
    if ("error" in added) return added.error;
    const wrong = isStored(added.id) ? onAdded(added.id, name.trim()) : NOT_KEPT;
    if (wrong !== null) {
      // Taken back whole, so that trying again does not find the name in use.
      portfolio.remove(added.id);
      return wrong;
    }
    confirmFigures(factStore, added.id, confirmed);
    // The list was announced before its notes were there.
    window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
    return null;
  };
  const save = (): boolean => {
    setHasTried(true);
    const wrong = add();
    setProblem(wrong);
    return wrong === null;
  };

  return (
    <StepForm isFocusedOnOpen submitLabel="Add this home" skipLabel="Cancel" onSubmit={save} onSaved={() => undefined} onNext={onCancel} onBack={null} problem={problem}>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        <TextField label="Street address or name" value={name} onChange={setName} error={hasTried && name.trim() === "" ? NAME_MISSING : undefined} maxLength={MAX_NAME_LENGTH} />
        <TextField label="City and state (optional)" value={location} onChange={setLocation} maxLength={MAX_LOCATION_LENGTH} />
        <TextField label="What it is worth ($)" value={draft.value} onChange={(value) => change({ value })} error={errors.value} inputMode="decimal" hint="Your own figure, such as your market analysis. It is never shown as a valuation." />
        <TextField label="Monthly rent ($)" value={draft.rent} onChange={(rent) => change({ rent })} error={errors.rent} inputMode="decimal" hint="What it earns, or could earn." />
      </div>
      <LoanFields draft={draft} errors={errors} onChange={change} />
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Only the address is needed. You can fill in the rest later.</p>
    </StepForm>
  );
}
