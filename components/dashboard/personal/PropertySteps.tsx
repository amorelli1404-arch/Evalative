"use client";

/**
 * components/dashboard/personal/PropertySteps.tsx
 *
 * The setup's two steps about a home: what it is, then its figures. Both
 * save to the one home the setup creates. Anything left blank stays blank
 * for the user, and the step says what the analysis uses meanwhile.
 */

import { useId, useState } from "react";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, type LocalProperty } from "../../../lib/localPortfolio";
import { EMPTY_FIGURES_DRAFT, EMPTY_HOME_DRAFT, checkFiguresDraft, checkHomeDraft, figureChanges, figuresDraftFrom, homeDraftFrom, type FiguresDraft, type HomeDraft } from "../../../lib/onboarding";
import { PROPERTY_TYPE_OPTIONS } from "../../../lib/propertyFacts";
import { useConnectedProperty } from "../AssumptionsContext";
import ConnectPropertyCard from "../ConnectPropertyCard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { SelectField, TextField } from "./fields";
import { FIX_FIELDS, StepForm, type StepProps } from "./stepParts";
import { readConfirmedOf, readFactsOf, type SetupHome } from "./useSetup";

export const TYPE_OPTIONS = PROPERTY_TYPE_OPTIONS.map((value) => ({ value, label: value }));
const thisYear = () => new Date().getFullYear();
const NOTE = { ...TYPE.caption, color: COLORS.inkMuted } as const;

/** The existing address connection, for a home with synced data instead of typed figures. */
function AddressInstead() {
  const connectedProperty = useConnectedProperty();
  const { accountStatus } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  // Nothing can look an address up while the service is off, so it is not offered.
  if (accountStatus === "notSwitchedOn") return null;
  return (
    <div className="mt-6 pt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <button type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setIsOpen(!isOpen)} className="ws-link text-left" style={{ ...TYPE.body, color: COLORS.ink }}>Look up a US address instead</button>
      <p className="mt-1.5" style={NOTE}>This one sends the address to Evalative to find its estimated value and size. The form above keeps everything in this browser.</p>
      <div id={panelId} hidden={!isOpen}>
        {isOpen && (
          <div className="ws-enter mt-5">
            <ConnectPropertyCard connectedProperty={connectedProperty} />
          </div>
        )}
      </div>
      <p role="status" className={connectedProperty.property ? "mt-3" : "sr-only"} style={NOTE}>
        {connectedProperty.property ? `${connectedProperty.property.address_line1} is connected and open. Choose Skip this step to go on.` : ""}
      </p>
    </div>
  );
}

interface PropertyStepProps extends StepProps {
  home: LocalProperty | null;
  /** Homes there already are, not counting the one this setup made. */
  otherHomes: number;
  /** Held by the caller: this step starts afresh once its home exists, which must not lose the message. */
  problem: string | null;
  onProblem: (problem: string | null) => void;
  onSave: SetupHome["saveHome"];
  onSaved: () => void;
}

export function PropertyStep({ home, otherHomes, problem, onProblem, onSave, ...step }: PropertyStepProps) {
  const [initial] = useState<HomeDraft>(() => (home ? homeDraftFrom(home, readFactsOf(home.id), readConfirmedOf(home.id)) : EMPTY_HOME_DRAFT));
  const [draft, setDraft] = useState(initial);
  const [hasTried, setHasTried] = useState(false);
  const checked = checkHomeDraft(draft, thisYear());
  const errors = hasTried ? checked.errors : {};
  const set = (key: keyof HomeDraft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));

  const save = () => {
    setHasTried(true);
    const wrong = Object.keys(checked.errors).length > 0 ? FIX_FIELDS : onSave(draft, checked, draft.livingArea !== initial.livingArea);
    onProblem(wrong);
    return wrong === null;
  };

  return (
    <>
      <StepForm {...step} onSubmit={save} problem={problem}>
        {otherHomes > 0 && <p style={NOTE}>You already have {otherHomes} {otherHomes === 1 ? "property" : "properties"} here. Fill this in to add another, or skip it.</p>}
        {home ? (
          <p style={{ ...TYPE.body, color: COLORS.ink }}>
            {home.name}{home.location && `, ${home.location}`}
            <span className="block" style={NOTE}>Saved in this browser. You can still change its details below.</span>
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
            <TextField label="Name or street address" value={draft.name} onChange={set("name")} error={errors.name} maxLength={MAX_NAME_LENGTH} hint="What you will see it called here." />
            <TextField label="City and state (optional)" value={draft.location} onChange={set("location")} maxLength={MAX_LOCATION_LENGTH} />
          </div>
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          <SelectField label="Property type" value={draft.propertyType} onChange={set("propertyType")} error={errors.propertyType} options={TYPE_OPTIONS} emptyLabel="Not entered" />
          <TextField label="Bedrooms" value={draft.bedrooms} onChange={set("bedrooms")} error={errors.bedrooms} inputMode="numeric" />
          <TextField label="Bathrooms" value={draft.bathrooms} onChange={set("bathrooms")} error={errors.bathrooms} inputMode="decimal" />
          <TextField label="Living area (sq ft)" value={draft.livingArea} onChange={set("livingArea")} error={errors.livingArea} inputMode="numeric" />
        </div>
        <p style={NOTE}>Only the name is needed. Leave anything else blank if you are not sure.</p>
      </StepForm>
      {!home && <AddressInstead />}
    </>
  );
}

export function LoanFields({ draft, errors, onChange }: { draft: FiguresDraft; errors: Partial<Record<keyof FiguresDraft, string>>; onChange: (change: Partial<FiguresDraft>) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Mortgage</legend>
      <label className="inline-flex items-center gap-2.5 mb-4 cursor-pointer" style={{ ...TYPE.body, color: COLORS.ink }}>
        <input type="checkbox" checked={draft.isPaidOff} onChange={(event) => onChange({ isPaidOff: event.target.checked })} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
        There is no mortgage on it
      </label>
      {!draft.isPaidOff && (
        <div className="grid sm:grid-cols-3 gap-x-6 gap-y-5">
          <TextField label="What you still owe ($)" value={draft.loanBalance} onChange={(loanBalance) => onChange({ loanBalance })} error={errors.loanBalance} inputMode="decimal" />
          <TextField label="Interest rate (%)" value={draft.rate} onChange={(rate) => onChange({ rate })} error={errors.rate} inputMode="decimal" />
          <TextField label="Years left" value={draft.yearsLeft} onChange={(yearsLeft) => onChange({ yearsLeft })} error={errors.yearsLeft} inputMode="numeric" />
        </div>
      )}
    </fieldset>
  );
}

export function FinancesStep({ home, onSave, ...step }: StepProps & { home: LocalProperty | null; onSave: SetupHome["saveFigures"] }) {
  const [initial] = useState<FiguresDraft>(() => (home ? figuresDraftFrom(home, readFactsOf(home.id), readConfirmedOf(home.id)) : EMPTY_FIGURES_DRAFT));
  const [draft, setDraft] = useState(initial);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const checked = checkFiguresDraft(draft, thisYear());
  const errors = hasTried ? checked.errors : {};
  const change = (next: Partial<FiguresDraft>) => setDraft((current) => ({ ...current, ...next }));

  const save = () => {
    setHasTried(true);
    const wrong = Object.keys(checked.errors).length > 0 ? FIX_FIELDS : onSave(figureChanges(initial, draft, checked), checked.purchasePrice);
    setProblem(wrong);
    return wrong === null;
  };

  return (
    <StepForm {...step} onSubmit={save} problem={problem}>
      <div className="grid sm:grid-cols-3 gap-x-6 gap-y-5">
        <TextField label="Price, or what you think it is worth ($)" value={draft.value} onChange={(value) => change({ value })} error={errors.value} inputMode="decimal" hint="Your own figure. It is never shown as a valuation." />
        <TextField label="What you paid ($)" value={draft.purchasePrice} onChange={(purchasePrice) => change({ purchasePrice })} error={errors.purchasePrice} inputMode="decimal" />
        <TextField label="Monthly rent ($)" value={draft.rent} onChange={(rent) => change({ rent })} error={errors.rent} inputMode="decimal" hint="What it earns, or could earn." />
      </div>
      <LoanFields draft={draft} errors={errors} onChange={change} />
      <p style={NOTE}>All of this is optional. A figure you leave blank is marked as not entered, and the analysis says when it uses a starting figure instead.</p>
    </StepForm>
  );
}

/** For the summary step: the way back to fill in what is missing. */
export function MissingFigures({ missing, onFix }: { missing: readonly string[]; onFix: () => void }) {
  if (missing.length === 0) return null;
  return (
    <p style={NOTE}>
      Not entered: {missing.join(", ").toLowerCase()}. <TextAction onClick={onFix}>Go back and add them</TextAction>
    </p>
  );
}
