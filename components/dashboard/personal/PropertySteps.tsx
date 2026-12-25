"use client";

/**
 * components/dashboard/personal/PropertySteps.tsx
 *
 * The setup's two steps about a home: what it is, then its figures. A home
 * looked up by its address brings most of them (../addhome); one typed in by
 * hand is the setup's own, and both steps save to it. Anything left blank stays blank
 * for the user, and the step says what the analysis uses meanwhile.
 */

import { useRef, useState } from "react";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, type LocalProperty } from "../../../lib/localPortfolio";
import { EMPTY_FIGURES_DRAFT, EMPTY_HOME_DRAFT, checkFiguresDraft, checkHomeDraft, figureChanges, figuresDraftFrom, homeDraftFrom, type FiguresDraft, type HomeDraft } from "../../../lib/onboarding";
import { PROPERTY_TYPE_OPTIONS } from "../../../lib/propertyFacts";
import type { Property } from "../../../lib/api/client";
import AddressFirst from "../addhome/AddressFirst";
import HomeNumbers from "../addhome/HomeNumbers";
import { focusAddressForm } from "../ConnectPropertyCard";
import LoanFields from "../addhome/LoanFields";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { SelectField, TextField } from "./fields";
import { FIX_FIELDS, StepForm, type StepProps } from "./stepParts";
import { readConfirmedOf, readFactsOf, type SetupHome } from "./useSetup";

export const TYPE_OPTIONS = PROPERTY_TYPE_OPTIONS.map((value) => ({ value, label: value }));
const thisYear = () => new Date().getFullYear();
const NOTE = { ...TYPE.caption, color: COLORS.inkMuted } as const;

interface PropertyStepProps extends TypedHomeProps {
  /** The home looked up by its address, once its figures are here. */
  lookedUp: Property | null;
}

/** The address first. Typing a home in by hand is the second choice, or the only one while addresses cannot be looked up. */
export function PropertyStep({ lookedUp, ...typed }: PropertyStepProps) {
  const { canConnect } = useWorkspace();
  const [isByHand, setIsByHand] = useState(false);
  const { home, onNext, onBack } = typed;
  const typedRef = useRef<HTMLDivElement>(null);
  const returnToAddress = () => {
    setIsByHand(false);
    focusAddressForm();
  };
  const enterByHand = () => {
    setIsByHand(true);
    window.requestAnimationFrame(() => typedRef.current?.querySelector("input")?.focus());
  };
  if (home !== null || !canConnect || isByHand) return <div ref={typedRef}><TypedHome {...typed} onUseAddress={home === null && canConnect ? returnToAddress : null} /></div>;
  const back = onBack && <SecondaryButton size="md" onClick={onBack}>Back</SecondaryButton>;
  return (
    <AddressFirst
      canLookUpAnother
      whileAsking={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {back}
          <TextAction onClick={enterByHand}>Enter it by hand instead</TextAction>
          <TextAction onClick={onNext}>Skip this step</TextAction>
        </div>
      }
    >
      {lookedUp && <div className="flex flex-wrap items-center gap-3"><PrimaryButton onClick={onNext}>Next: add your numbers</PrimaryButton>{back}</div>}
    </AddressFirst>
  );
}

interface TypedHomeProps extends StepProps {
  home: LocalProperty | null;
  /** Homes there already are, not counting the one this setup made. */
  otherHomes: number;
  /** Held by the caller: this step starts afresh once its home exists, which must not lose the message. */
  problem: string | null;
  onProblem: (problem: string | null) => void;
  onSave: SetupHome["saveHome"];
  onSaved: () => void;
}

function TypedHome({ home, otherHomes, problem, onProblem, onSave, onUseAddress, ...step }: TypedHomeProps & { onUseAddress: (() => void) | null }) {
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
      {onUseAddress && <p className="mb-5"><TextAction onClick={onUseAddress}>Look it up by its address instead</TextAction></p>}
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
    </>
  );
}

/** The same step for a home looked up by its address: its value and rent are filled in already. */
export function LookedUpFinancesStep({ property, onNext, onBack }: StepProps & { property: Property }) {
  return (
    <HomeNumbers property={property} submitLabel="Save and continue" onSaved={onNext}>
      {onBack && <SecondaryButton size="md" onClick={onBack}>Back</SecondaryButton>}
      <TextAction onClick={onNext}>Skip this step</TextAction>
    </HomeNumbers>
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
