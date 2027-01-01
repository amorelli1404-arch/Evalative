"use client";

/**
 * components/dashboard/personal/ProfileView.tsx
 *
 * "Settings": who the agent is in the workspace, what they are told about,
 * and the agency details printed on every report. Each change is saved as it is made (the name when
 * its field is left), announced, and confirmed in the card it was made in.
 */

import { useEffect, useState } from "react";
import type { AgencyState } from "../../../lib/api/agency";
import { whenServiceIsOn } from "../../../lib/api/config";
import { MAX_PREFERRED_NAME, tidyText } from "../../../lib/profile";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { NOT_CHECKED } from "../agency/AgencyNotice";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useBrowserWork } from "../agency/useBrowserWork";
import { SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { DataTag, ErrorState, Skeleton } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { SectionHeader, TextAction } from "../ui";
import PhotoButton from "../workspace/PhotoButton";
import { useProfile } from "../workspace/ProfileProvider";
import AgencyDetails from "./AgencyDetails";
import Avatar from "./Avatar";
import ExportPart from "./ExportPart";
import { TextField } from "./fields";
import NotificationsPart from "./NotificationsPart";
import Part from "./Part";
import AgencyPart from "./agency/AgencyPart";
import DeleteAgencyPart from "./agency/DeleteAgencyPart";
import ImportPart from "./agency/ImportPart";
import InvitedElsewhere from "./agency/InvitedElsewhere";
import JoinAgencyPart from "./agency/JoinAgencyPart";
import MyContactPart from "./agency/MyContactPart";
import OwnWorkPart from "./agency/OwnWorkPart";
import PlanPart from "./agency/PlanPart";
import PrivacyPart from "./agency/PrivacyPart";
import TeamPart from "./agency/TeamPart";
import TeamsPart from "./agency/TeamsPart";
import LeadSettingsPart from "./leads/LeadSettingsPart";
import MyLeadsPart from "./leads/MyLeadsPart";

const AVATAR_PX = 88;
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;

type PartKey = "agent" | "notifications" | "agency" | "me" | "team" | "teams" | "privacy" | "leads" | "import" | "export" | "deletion";
interface Saved {
  part: PartKey;
  text: string;
}

/** Saved when the field is left or Enter is pressed, so half a name is never kept. */
function NameField({ onSaved }: { onSaved: (text: string) => void }) {
  const { profile, updateProfile } = useProfile();
  const stored = profile.preferredName;
  const [draft, setDraft] = useState(stored ?? "");
  useEffect(() => setDraft(stored ?? ""), [stored]);
  const commit = () => {
    const preferredName = tidyText(draft, MAX_PREFERRED_NAME);
    setDraft(preferredName ?? "");
    if (preferredName === stored) return;
    updateProfile((current) => ({ ...current, preferredName }));
    onSaved(preferredName === null ? "Name removed." : "Name saved.");
  };
  return (
    <TextField
      label="Full name"
      hint="Shown in your workspace. Leave it blank to use the name on your account."
      value={draft}
      onChange={setDraft}
      maxLength={MAX_PREFERRED_NAME}
      autoComplete="name"
      onBlur={commit}
      onKeyDown={(event) => { if (event.key === "Enter") commit(); }}
    />
  );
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

/** Below the fields, so it leaves without moving the one being typed in. */
function SampleDetailsNote() {
  const { branding, isSample } = useAgencyIdentity();
  if (!isSample || branding === null) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <DataTag kind="Sample data" />
      <p className="min-w-0 flex-1 basis-64" style={BODY}>
        Until you fill in your own details, the reports here print a made-up agency, {branding.agency_name}.
      </p>
    </div>
  );
}

function DataPart() {
  const { state } = useAgencyAccount();
  if (state?.agency) {
    return (
      <Part title="Where this is kept">
        <p style={BODY}>Clients, listings, valuations, market records, tasks, properties and reports are saved with {state.agency.agency_name}. {state.is_private ? "An agent sees and can change their own, a manager their team's, and an owner everything" : "Everyone on the team sees and can change them"}, on any computer. They stay with the agency when somebody leaves.</p>
        <p style={BODY}>Photos, your own name and picture, and how your screen is arranged stay in this browser.</p>
      </Part>
    );
  }
  return (
    <Part title="Where this is kept">
      <p style={BODY}>
        These settings, your clients and your listings are kept in this browser, on this computer. They do not follow you to another device, and clearing this site&apos;s data removes them.
        {whenServiceIsOn(" Properties you look up by address are saved in your account.", "")}
      </p>
      <p style={BODY}>On a shared computer, use a browser profile of your own.</p>
    </Part>
  );
}

/** Somebody an agency is waiting for. The link in the invitation's email leads here. */
const isInvited = ({ agency, invitations_for_you: invitations }: AgencyState): boolean => agency === null && invitations.length > 0;

/** The agency's own parts for somebody who works in one; otherwise the details kept here, and the way into an agency. */
function AgencyParts({ savedIn, sayIn, onOpenReport }: { savedIn: (part: PartKey) => string | null; sayIn: (part: PartKey) => (text: string | null) => void; onOpenReport: () => void }) {
  const { state, problem, retry } = useAgencyAccount();
  const work = useBrowserWork();
  if (state?.agency) {
    return (
      <>
        {work && <ImportPart work={work} agencyName={state.agency.agency_name} isPrivate={state.is_private} saved={savedIn("import")} onStatus={sayIn("import")} />}
        <AgencyPart state={state} saved={savedIn("agency")} onStatus={sayIn("agency")} />
        <MyContactPart state={state} saved={savedIn("me")} onStatus={sayIn("me")} />
        <TeamPart state={state} saved={savedIn("team")} onStatus={sayIn("team")} />
        <TeamsPart state={state} saved={savedIn("teams")} onStatus={sayIn("teams")} />
        <PrivacyPart state={state} saved={savedIn("privacy")} onStatus={sayIn("privacy")} />
        {/* Below the team's cards, because it grows once its settings arrive and would push those away from whoever was sent to it. */}
        {state.role === "owner"
          ? <LeadSettingsPart agencyId={state.agency.id} agencyName={state.agency.agency_name} saved={savedIn("leads")} onStatus={sayIn("leads")} />
          : <MyLeadsPart agencyId={state.agency.id} saved={savedIn("leads")} onStatus={sayIn("leads")} />}
        {state.billing && <PlanPart billing={state.billing} seatLimit={state.seat_limit} />}
        <div><SecondaryButton size="md" onClick={onOpenReport}>Open the property report</SecondaryButton></div>
        <DeleteAgencyPart state={state} saved={savedIn("deletion")} onStatus={sayIn("deletion")} />
      </>
    );
  }
  return (
    <>
      <OwnWorkPart saved={savedIn("import")} onStatus={sayIn("import")} />
      {state && !isInvited(state) && <JoinAgencyPart state={state} />}
      {problem && <ErrorState message={NOT_CHECKED} onRetry={retry}>{problem} What you save now is kept in this browser.</ErrorState>}
      <Part title="Agency details on reports" description="Who your clients see as the author. A field left blank prints nothing." saved={savedIn("agency")}>
        <AgencyDetails onStatus={sayIn("agency")} />
        <SampleDetailsNote />
        <div><SecondaryButton size="md" onClick={onOpenReport}>Open the property report</SecondaryButton></div>
      </Part>
    </>
  );
}

export default function ProfileView({ onNavigate }: PanelProps) {
  const { isReady } = useProfile();
  const { state } = useAgencyAccount();
  const [saved, setSaved] = useState<Saved | null>(null);

  if (!isReady) return <Skeleton label="Loading your settings" variant="rows" rows={4} />;

  const sayIn = (part: PartKey) => (text: string | null) => setSaved(text === null ? null : { part, text });
  const savedIn = (part: PartKey) => (saved?.part === part ? saved.text : null);

  return (
    <div className={SPACE.block}>
      <SectionHeader
        level="view"
        className=""
        title="Settings"
        description="Your name in the workspace, and the agency details on the reports you give to clients."
        action={<TextAction onClick={() => onNavigate("help")} className="inline-flex items-center min-h-[44px]">Help</TextAction>}
      />
      <p role="status" className="sr-only">{saved?.text}</p>

      <div className="grid xl:grid-cols-3 items-start gap-4">
        <div className={`xl:col-span-2 min-w-0 ${SPACE.block}`}>
          {/* First, because it is what they came for. */}
          {state && isInvited(state) && <JoinAgencyPart state={state} />}
          {state && <InvitedElsewhere state={state} />}
          <Part title="Agent" saved={savedIn("agent")}>
            <PhotoPart onStatus={sayIn("agent")} />
            <div className="max-w-md"><NameField onSaved={sayIn("agent")} /></div>
          </Part>
          <AgencyParts savedIn={savedIn} sayIn={sayIn} onOpenReport={() => onNavigate("export")} />
        </div>
        <div className={`min-w-0 ${SPACE.block}`}>
          {/* In this column, because it comes a moment later and would push the team's card away from whoever was sent to it. */}
          <NotificationsPart saved={savedIn("notifications")} onStatus={sayIn("notifications")} />
          <DataPart />
          <ExportPart saved={savedIn("export")} onStatus={sayIn("export")} />
        </div>
      </div>
    </div>
  );
}
