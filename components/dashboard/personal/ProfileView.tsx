"use client";

/**
 * components/dashboard/personal/ProfileView.tsx
 *
 * "Your settings": the name, photo, goals and first home the dashboard is
 * arranged around. Each change is saved as it is made (text when its field
 * is left), announced, and confirmed in the card it was made in. All of it
 * is kept in this browser.
 */

import { useEffect, useState, type ReactNode } from "react";
import { FIRST_STEP, MAX_PREFERRED_NAME, MAX_PROFILE_LOCATION, layoutForObjectives, tidyText, workspaceTitle, type Ownership, type PropertyTypeOption, type WorkspaceProfile } from "../../../lib/profile";
import { MAX_PINNED } from "../../../lib/workspacePrefs";
import { viewOf } from "../../../lib/workspaceNav";
import { Card, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { Skeleton, StatusDot } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { PrimaryButton, SectionHeader } from "../ui";
import PhotoButton from "../workspace/PhotoButton";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import Avatar from "./Avatar";
import { ObjectivePicker, SelectField, TextField } from "./fields";
import { TYPE_OPTIONS } from "./PropertySteps";
import { OWNERSHIP_OPTIONS } from "./steps";
import { reopenSetup } from "./useSetupSession";

const AVATAR_PX = 88;
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;

type PartKey = "you" | "goals" | "first";
interface Saved {
  part: PartKey;
  text: string;
}

interface PartProps {
  title: string;
  description?: string;
  /** What was just saved here. The page announces it, so this copy is for the eye only. */
  saved?: string | null;
  children: ReactNode;
}

function Part({ title, description, saved = null, children }: PartProps) {
  return (
    <Card
      title={title}
      description={description}
      action={saved ? <p aria-hidden="true" className="ws-enter flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.moss }}><StatusDot color={COLORS.moss} />{saved}</p> : undefined}
    >
      <div className={SPACE.block}>{children}</div>
    </Card>
  );
}

/** Saved when the field is left or Enter is pressed, so half a word is never kept. */
function SavedText({ label, hint, stored, max, onSave }: { label: string; hint?: string; stored: string | null; max: number; onSave: (value: string | null) => void }) {
  const [draft, setDraft] = useState(stored ?? "");
  useEffect(() => setDraft(stored ?? ""), [stored]);
  const commit = () => {
    const value = tidyText(draft, max);
    setDraft(value ?? "");
    if (value !== stored) onSave(value);
  };
  return <TextField label={label} hint={hint} value={draft} onChange={setDraft} maxLength={max} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") commit(); }} />;
}

/** The button says itself that a photo was removed, so only the older "Photo saved." is taken away then. */
function PhotoPart({ onStatus }: { onStatus: (message: string | null) => void }) {
  const { name, photoUrl, setPhoto, removePhoto } = useProfile();
  const save = async (file: File) => {
    onStatus(null);
    const problem = await setPhoto(file);
    if (problem === null) onStatus("Photo saved.");
    return problem;
  };
  const remove = async () => {
    const problem = await removePhoto();
    if (problem === null) onStatus(null);
    return problem;
  };
  return (
    <div role="group" aria-label="Your photo" className="flex flex-wrap items-center gap-5">
      <Avatar name={name} photoUrl={photoUrl} size={AVATAR_PX} />
      <PhotoButton photo={{ url: photoUrl, save, remove }} title="you" />
    </div>
  );
}

type Save = (change: Partial<WorkspaceProfile>, message: string) => void;

function AboutPart({ profile, onSave }: { profile: WorkspaceProfile; onSave: Save }) {
  return (
    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
      <SavedText label="Full name" stored={profile.preferredName} max={MAX_PREFERRED_NAME} hint="First and last. Leave it blank to use the name on your account, if there is one." onSave={(preferredName) => onSave({ preferredName }, "Name saved.")} />
      <SavedText label="Location" stored={profile.location} max={MAX_PROFILE_LOCATION} hint="The area you live in or are interested in." onSave={(location) => onSave({ location }, "Location saved.")} />
      {/* Both selects offer only these values. */}
      <SelectField label="Where you stand" value={profile.ownership ?? ""} options={OWNERSHIP_OPTIONS} emptyLabel="Rather not say" onChange={(value) => onSave({ ownership: (value || null) as Ownership | null }, "Ownership saved.")} />
      <SelectField label="Property type" value={profile.propertyType ?? ""} options={TYPE_OPTIONS} emptyLabel="Any" onChange={(value) => onSave({ propertyType: (value || null) as PropertyTypeOption | null }, "Property type saved.")} />
    </div>
  );
}

function PrimaryHomeField({ profile, onSave }: { profile: WorkspaceProfile; onSave: Save }) {
  const { records } = useWorkspace();
  if (records.length === 0) return <p style={BODY}>Add a property and you can choose which one your dashboard shows first.</p>;
  const isListed = records.some((record) => record.id === profile.primaryPropertyId);
  return (
    <SelectField
      label="Property shown first"
      value={isListed ? profile.primaryPropertyId ?? "" : ""}
      options={records.map((record) => ({ value: record.id, label: record.title }))}
      emptyLabel="The one that is open"
      onChange={(value) => onSave({ primaryPropertyId: value || null }, "First property saved.")}
    />
  );
}

export default function ProfileView({ onNavigate }: PanelProps) {
  const { profile, isReady, accountId, name, updateProfile } = useProfile();
  const { prefs, updatePrefs } = useWorkspace();
  const [saved, setSaved] = useState<Saved | null>(null);

  if (!isReady) return <Skeleton label="Loading your workspace" variant="rows" rows={4} />;

  const saveIn = (part: PartKey): Save => (change, text) => {
    updateProfile((current) => ({ ...current, ...change }));
    setSaved({ part, text });
  };
  const savedIn = (part: PartKey) => (saved?.part === part ? saved.text : null);
  const arrange = () => {
    updatePrefs((current) => ({ ...current, layouts: { ...current.layouts, [current.role]: layoutForObjectives(profile.objectives, current.role) } }));
    setSaved({ part: "goals", text: profile.objectives.length === 0 ? "No goal is chosen, so your dashboard is back to the standard layout." : "Your dashboard is arranged for these goals." });
  };
  const restart = () => {
    reopenSetup(accountId);
    updateProfile((current) => ({ ...current, onboarding: { status: "started", step: FIRST_STEP } }));
    onNavigate("home");
  };
  const pinned = prefs.pinned.flatMap((key) => viewOf(key)?.label ?? []);

  return (
    <div className={SPACE.block}>
      <div>
        <SectionHeader level="view" className="" title={workspaceTitle(name)} description="What your dashboard is arranged around. Changes are saved as you make them." />
        <p className="mt-2 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          This is kept in this browser and does not follow you to another device. If your browser blocks storage, it lasts until you close the page.
        </p>
        <p role="status" className="sr-only">{saved?.text}</p>
      </div>

      <div className="grid xl:grid-cols-3 items-start gap-4">
        <div className={`xl:col-span-2 min-w-0 ${SPACE.stack}`}>
          <Part title="You" description="Shown at the top of your dashboard." saved={savedIn("you")}>
            <PhotoPart onStatus={(text) => setSaved(text === null ? null : { part: "you", text })} />
            <AboutPart profile={profile} onSave={saveIn("you")} />
          </Part>
          <Part title="Your goals" description="Choosing goals does not move anything on its own. Arrange the dashboard when you are ready." saved={savedIn("goals")}>
            <ObjectivePicker value={profile.objectives} onChange={(objectives) => saveIn("goals")({ objectives }, "Goals saved.")} />
            <div className="flex flex-wrap items-center gap-3">
              <PrimaryButton onClick={arrange}>Arrange my dashboard for these goals</PrimaryButton>
              <SecondaryButton size="md" onClick={() => onNavigate("home")}>See my dashboard</SecondaryButton>
            </div>
          </Part>
        </div>
        <div className={`min-w-0 ${SPACE.stack}`}>
          <Part title="First property" description="The one shown large at the top of your dashboard." saved={savedIn("first")}>
            <PrimaryHomeField profile={profile} onSave={saveIn("first")} />
          </Part>
          <Part title="Pinned tools">
            <p style={BODY}>
              In the sidebar on a wide screen, the pin beside a view keeps it at the top. You can pin up to {MAX_PINNED}.{" "}
              {pinned.length === 0 ? "Nothing is pinned yet." : `Pinned now: ${pinned.join(", ")}.`}
            </p>
          </Part>
          <Part title="Setup" description="Go through the first steps again. What you have saved stays, and you can skip any step.">
            <div><SecondaryButton onClick={restart}>Start the setup again</SecondaryButton></div>
          </Part>
        </div>
      </div>
    </div>
  );
}
