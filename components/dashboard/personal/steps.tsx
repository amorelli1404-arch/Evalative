"use client";

/**
 * components/dashboard/personal/steps.tsx
 *
 * The setup's steps about the person: name, goals, the layout those goals
 * give, and a summary of what was really entered.
 */

import { useState } from "react";
import type { Property } from "../../../lib/api/client";
import type { LocalProperty } from "../../../lib/localPortfolio";
import { summariseSetup } from "../../../lib/onboarding";
import { MAX_PREFERRED_NAME, MAX_PROFILE_LOCATION, OBJECTIVES, OWNERSHIP, layoutForObjectives, tidyText, type Objective, type Ownership, type PropertyTypeOption } from "../../../lib/profile";
import { HOME_WIDGETS, ROLE_LABEL, visibleWidgets } from "../../../lib/workspacePrefs";
import HomeFound from "../addhome/HomeFound";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, StatRow } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { ObjectivePicker, SelectField, TextField, type SelectOption } from "./fields";
import { MissingFigures, TYPE_OPTIONS } from "./PropertySteps";
import { StepForm, type StepProps } from "./stepParts";
import { readConfirmedOf, readFactsOf } from "./useSetup";

export const OWNERSHIP_OPTIONS: readonly SelectOption[] = Object.entries(OWNERSHIP).map(([value, label]) => ({ value, label }));
const NOTE = { ...TYPE.caption, color: COLORS.inkMuted } as const;

export function NameStep(step: StepProps) {
  const { profile, name, updateProfile } = useProfile();
  const [draft, setDraft] = useState(profile.preferredName ?? "");
  const save = () => {
    updateProfile((current) => ({ ...current, preferredName: tidyText(draft, MAX_PREFERRED_NAME) }));
    return true;
  };
  return (
    <StepForm {...step} onSubmit={save}>
      <div className="max-w-sm">
        <TextField
          label="Your full name"
          value={draft}
          onChange={setDraft}
          maxLength={MAX_PREFERRED_NAME}
          autoComplete="name"
          hint={profile.preferredName === null && name ? `Leave this blank to use ${name}, the name on your account.` : "First and last. Shown at the top of your dashboard."}
        />
      </div>
    </StepForm>
  );
}

export function GoalsStep(step: StepProps) {
  const { profile, updateProfile } = useProfile();
  const [objectives, setObjectives] = useState<Objective[]>(profile.objectives);
  const [ownership, setOwnership] = useState<string>(profile.ownership ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [propertyType, setPropertyType] = useState<string>(profile.propertyType ?? "");
  const save = () => {
    updateProfile((current) => ({
      ...current,
      objectives,
      // Both come from selects that offer only these values.
      ownership: (ownership || null) as Ownership | null,
      propertyType: (propertyType || null) as PropertyTypeOption | null,
      location: tidyText(location, MAX_PROFILE_LOCATION),
    }));
    return true;
  };
  return (
    <StepForm {...step} onSubmit={save}>
      <ObjectivePicker value={objectives} onChange={setObjectives} />
      <div className="grid sm:grid-cols-3 gap-x-6 gap-y-5">
        <SelectField label="Where you stand" value={ownership} onChange={setOwnership} options={OWNERSHIP_OPTIONS} emptyLabel="Rather not say" />
        <TextField label="Area you are interested in (optional)" value={location} onChange={setLocation} maxLength={MAX_PROFILE_LOCATION} />
        <SelectField label="Property type (optional)" value={propertyType} onChange={setPropertyType} options={TYPE_OPTIONS} emptyLabel="Any" />
      </div>
    </StepForm>
  );
}

export function WorkspaceStep(step: StepProps) {
  const { profile } = useProfile();
  const { prefs, updatePrefs } = useWorkspace();
  const layout = layoutForObjectives(profile.objectives, prefs.role);
  const apply = () => {
    updatePrefs((current) => ({ ...current, layouts: { ...current.layouts, [current.role]: layoutForObjectives(profile.objectives, current.role) } }));
    return true;
  };
  return (
    <StepForm {...step} onSubmit={apply} submitLabel="Use this layout" skipLabel="Keep the layout I have">
      <div>
        <p className="mb-3 max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          {profile.objectives.length === 0
            ? `You have not chosen a goal, so this is the standard ${ROLE_LABEL[prefs.role].toLowerCase()} layout.`
            : `Arranged for: ${profile.objectives.map((key) => OBJECTIVES[key].short).join(", ")}.`}{" "}
          Sections appear in this order. You can change it at any time with Customize.
        </p>
        <ol className="grid sm:grid-cols-2 gap-x-8" aria-label="Sections in order">
          {visibleWidgets(layout).map((key, index) => (
            <li key={key} className="flex items-baseline gap-3 py-2" style={{ ...TYPE.body, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>
              <span aria-hidden="true" className="w-4" style={{ ...TYPE.figure, color: COLORS.inkFaint }}>{index + 1}</span>{HOME_WIDGETS[key].label}
            </li>
          ))}
        </ol>
      </div>
    </StepForm>
  );
}

interface OverviewStepProps {
  home: LocalProperty | null;
  /** The home looked up by its address, when none was typed in. */
  lookedUp: Property | null;
  onBack: () => void;
  onFixHome: () => void;
  onOpenHome: (id: string) => void;
  onDone: () => void;
}

export function OverviewStep({ home, lookedUp, onBack, onFixHome, onOpenHome, onDone }: OverviewStepProps) {
  const { profile, name } = useProfile();
  const summary = home ? summariseSetup(home, readFactsOf(home.id), readConfirmedOf(home.id)) : null;
  const homeId = home?.id ?? lookedUp?.id ?? null;
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-2xl">
        {name && <StatRow label="Name" value={name} />}
        <StatRow label="Goals" value={profile.objectives.length === 0 ? "None chosen" : profile.objectives.map((key) => OBJECTIVES[key].short).join(", ")} />
        {homeId !== null && <StatRow label="Property" value={home?.name ?? lookedUp?.address_line1 ?? ""} />}
        {summary?.entered.map((line) => <StatRow key={line.label} label={line.label} value={line.value} />)}
      </div>
      {summary ? (
        <div className="max-w-2xl flex flex-col gap-2">
          <MissingFigures missing={summary.missing} onFix={onFixHome} />
          {summary.startingNote && <p style={NOTE}>{summary.startingNote}</p>}
        </div>
      ) : lookedUp ? <HomeFound property={lookedUp} /> : (
        <p className="max-w-2xl" style={NOTE}>You did not add a property. You can add one from the dashboard at any time.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {homeId !== null && <PrimaryButton onClick={() => onOpenHome(homeId)}>Open my first overview</PrimaryButton>}
        {homeId !== null ? <SecondaryButton size="md" onClick={onDone}>Go to my dashboard</SecondaryButton> : <PrimaryButton onClick={onDone}>Go to my dashboard</PrimaryButton>}
        <SecondaryButton size="md" onClick={onBack}>Back</SecondaryButton>
      </div>
    </div>
  );
}
