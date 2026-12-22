"use client";

/**
 * components/dashboard/personal/ProfileView.tsx
 *
 * "Your workspace": the name, photo, goals and first home the dashboard is
 * arranged around. Each change is saved as it is made (text when its field
 * is left) and announced. All of it is kept in this browser.
 */

import { useEffect, useState, type ReactNode } from "react";
import { MAX_PREFERRED_NAME, MAX_PROFILE_LOCATION, layoutForObjectives, tidyText, workspaceTitle, type Ownership, type PropertyTypeOption, type WorkspaceProfile } from "../../../lib/profile";
import { MAX_PINNED } from "../../../lib/workspacePrefs";
import { viewOf } from "../../../lib/workspaceNav";
import type { PanelProps } from "../PremiumDashboard";
import { Skeleton } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction } from "../ui";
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

function Part({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className={`${SPACE.split} pt-8`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="lg:col-span-4"><SectionHeader level="sub" title={title} description={description} className="" /></div>
      <div className="lg:col-span-8 min-w-0 flex flex-col gap-6">{children}</div>
    </section>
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

function PhotoPart({ onStatus }: { onStatus: (message: string) => void }) {
  const { name, photoUrl, setPhoto, removePhoto } = useProfile();
  const save = async (file: File) => {
    const problem = await setPhoto(file);
    if (problem === null) onStatus("Photo saved.");
    return problem;
  };
  return (
    <div role="group" aria-label="Your photo" className="flex flex-wrap items-center gap-5">
      <Avatar name={name} photoUrl={photoUrl} size={AVATAR_PX} />
      <PhotoButton photo={{ url: photoUrl, save, remove: removePhoto }} title="you" />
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
    <div className="max-w-md">
      <SelectField
        label="Property shown first"
        value={isListed ? profile.primaryPropertyId ?? "" : ""}
        options={records.map((record) => ({ value: record.id, label: record.title }))}
        emptyLabel="The one that is open"
        onChange={(value) => onSave({ primaryPropertyId: value || null }, "First property saved.")}
      />
    </div>
  );
}

export default function ProfileView({ onNavigate }: PanelProps) {
  const { profile, isReady, accountId, name, updateProfile } = useProfile();
  const { prefs, updatePrefs } = useWorkspace();
  const [status, setStatus] = useState("");

  if (!isReady) return <Skeleton label="Loading your workspace" variant="rows" rows={4} />;

  const save: Save = (change, message) => {
    updateProfile((current) => ({ ...current, ...change }));
    setStatus(message);
  };
  const arrange = () => {
    updatePrefs((current) => ({ ...current, layouts: { ...current.layouts, [current.role]: layoutForObjectives(profile.objectives, current.role) } }));
    setStatus(profile.objectives.length === 0 ? "No goal is chosen, so your dashboard is back to the standard layout." : "Your dashboard is arranged for these goals.");
  };
  const restart = () => {
    reopenSetup(accountId);
    updateProfile((current) => ({ ...current, onboarding: { status: "started", step: "name" } }));
    onNavigate("home");
  };
  const pinned = prefs.pinned.flatMap((key) => viewOf(key)?.label ?? []);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <SectionHeader level="view" className="" title={workspaceTitle(name)} description="What your dashboard is arranged around. Changes are saved as you make them." />
        <p className="mt-3 max-w-2xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          This is kept in this browser and does not follow you to another device yet. If your browser blocks storage, it lasts until you close the page.
        </p>
        <p role="status" className="mt-3" style={{ ...TYPE.caption, color: COLORS.moss, minHeight: `${TYPE.caption.lineHeight}em` }}>{status}</p>
      </div>

      <Part title="You" description="Shown at the top of your dashboard.">
        <PhotoPart onStatus={setStatus} />
        <AboutPart profile={profile} onSave={save} />
      </Part>

      <Part title="Your goals" description="Choosing goals does not move anything on its own. Arrange the dashboard when you are ready.">
        <ObjectivePicker value={profile.objectives} onChange={(objectives) => save({ objectives }, "Goals saved.")} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PrimaryButton onClick={arrange}>Arrange my dashboard for these goals</PrimaryButton>
          <TextAction onClick={() => onNavigate("home")}>See my dashboard</TextAction>
        </div>
      </Part>

      <Part title="First property" description="The one shown large at the top of your dashboard.">
        <PrimaryHomeField profile={profile} onSave={save} />
      </Part>

      <Part title="Pinned tools">
        <p style={BODY}>
          In the sidebar on a wide screen, the pin beside a view keeps it at the top. You can pin up to {MAX_PINNED}.{" "}
          {pinned.length === 0 ? "Nothing is pinned yet." : `Pinned now: ${pinned.join(", ")}.`}
        </p>
      </Part>

      <Part title="Setup">
        <p style={BODY}>Go through the first steps again. What you have saved stays, and you can skip any step.</p>
        <div><TextAction onClick={restart}>Start the setup again</TextAction></div>
      </Part>
    </div>
  );
}
