"use client";

/**
 * components/dashboard/agency/AgencyNotice.tsx
 *
 * One line above the open page about the agency's workspace, and only when
 * there is something to know or do: work that is not saved, a colleague who
 * changed the same thing, an invitation, or earlier work to bring in. The
 * most pressing one is shown, never two.
 */

import { describeWork } from "../../../lib/agency/browserImport";
import { Notice, SecondaryButton } from "../cards";
import { TextAction } from "../ui";
import { useAgencyAccount, useSyncStatus } from "./AgencyAccountProvider";
import { useBrowserWork } from "./useBrowserWork";
import { usePutOff } from "./usePutOff";

interface AgencyNoticeProps {
  isHome: boolean;
  isSettings: boolean;
  onOpenSettings: () => void;
  /** The button that was pressed goes with the notice, so the page takes the focus. */
  onUsed: () => void;
}

function SyncNotice({ onUsed }: Pick<AgencyNoticeProps, "onUsed">) {
  const { session } = useAgencyAccount();
  const { unsaved, problem, refused, clash, isBehind } = useSyncStatus(session);
  if (session === null) return null;
  const close = (what: "clash" | "refused") => () => { session.dismiss(what); onUsed(); };
  if (refused) return <Notice role="alert" tone="negative" title="A change could not be saved to your agency." className="no-print mb-4" actions={<SecondaryButton onClick={close("refused")}>Close</SecondaryButton>}>{refused} Your colleagues do not see it, and it is lost when you close this page.</Notice>;
  if (problem && unsaved > 0) {
    return (
      <Notice role="alert" tone="warning" title={`${unsaved} ${unsaved === 1 ? "change is" : "changes are"} not saved yet. Keep this page open.`} className="no-print mb-4" actions={<SecondaryButton onClick={() => void session.sync()}>Save now</SecondaryButton>}>
        {problem} It is tried again by itself.
      </Notice>
    );
  }
  if (clash) return <Notice role="status" tone="warning" title={clash} className="no-print mb-4" actions={<SecondaryButton onClick={close("clash")}>Close</SecondaryButton>} />;
  if (isBehind) {
    return <Notice role="status" tone="warning" title="Changes from your colleagues are not coming in right now." className="no-print mb-4" actions={<SecondaryButton onClick={() => void session.sync()}>Try again</SecondaryButton>}>{problem}</Notice>;
  }
  return null;
}

function useHasSyncNotice(): boolean {
  const { unsaved, problem, refused, clash, isBehind } = useSyncStatus(useAgencyAccount().session);
  return refused !== null || clash !== null || (problem !== null && unsaved > 0) || isBehind === true;
}

function StartNotice({ isHome, onOpenSettings, onUsed }: Omit<AgencyNoticeProps, "isSettings">) {
  const { state } = useAgencyAccount();
  const work = useBrowserWork();
  const agency = state?.agency ?? null;
  const { isPutOff, putOff } = usePutOff(agency?.id ?? "none");
  if (state === null) return null;
  const later = <TextAction onClick={() => { putOff(); onUsed(); }}>Not now</TextAction>;
  const [invitation] = state.invitations_for_you;
  if (agency === null && invitation) {
    return <Notice title={`${invitation.agency_name} invited you to its workspace.`} className="no-print mb-4" actions={<SecondaryButton onClick={onOpenSettings}>Open the invitation</SecondaryButton>}>Work on the same clients, listings and reports as your colleagues.</Notice>;
  }
  if (isPutOff || !isHome) return null;
  if (agency === null) {
    return <Notice title="Set up your agency's workspace." className="no-print mb-4" actions={<><SecondaryButton onClick={onOpenSettings}>Set it up</SecondaryButton>{later}</>}>Put your logo on your reports, invite your agents, and work on the same clients and listings. Until then, your clients, listings and valuations are kept in this browser only.</Notice>;
  }
  if (work === null || (work.waiting.length === 0 && work.homesWaiting === 0)) return null;
  return (
    <Notice title={`Bring your earlier work into ${agency.agency_name}.`} className="no-print mb-4" actions={<><SecondaryButton onClick={onOpenSettings}>See what there is</SecondaryButton>{later}</>}>
      {work.waiting.length > 0 ? `This browser still holds ${describeWork(work.waiting)} that your colleagues cannot see.` : "The properties you looked up earlier are still only yours."}
    </Notice>
  );
}

export default function AgencyNotice({ isHome, isSettings, onOpenSettings, onUsed }: AgencyNoticeProps) {
  const hasSyncNotice = useHasSyncNotice();
  if (hasSyncNotice) return <SyncNotice onUsed={onUsed} />;
  return isSettings ? null : <StartNotice isHome={isHome} onOpenSettings={onOpenSettings} onUsed={onUsed} />;
}
