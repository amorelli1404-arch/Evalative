"use client";

/**
 * components/dashboard/agency/AgencyNotice.tsx
 *
 * One line above the open page about the agency's workspace, and only when
 * there is something to know or do: work that is not saved, a colleague who
 * changed the same thing, a workspace that is almost full or that the service
 * would not open just now, older work that may be somebody else's, an
 * invitation, or earlier work to bring in. The most pressing one is shown, never two.
 */

import Link from "next/link";
import { describeWork } from "../../../lib/agency/browserImport";
import { roomWarning, type RoomWarning } from "../../../lib/agency/room";
import { BOOK_DEMO } from "../../../lib/plan";
import { Notice, SecondaryButton } from "../cards";
import { COLORS } from "../theme";
import { TextAction } from "../ui";
import { useAgencyAccount, useSyncStatus } from "./AgencyAccountProvider";
import { useBrowserWork } from "./useBrowserWork";
import { useOwnQuestion, type OwnQuestion } from "./useOwnQuestion";
import { usePutOff } from "./usePutOff";

export const NOT_CHECKED = "Whether you work in an agency's workspace could not be checked.";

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

/** For owners: the server tells nobody else how much room is used. Almost full is said on the Dashboard, full on every page. */
function useRoomWarning(isHome: boolean): RoomWarning | null {
  const { state } = useAgencyAccount();
  const warning = state?.role === "owner" ? roomWarning(state.room) : null;
  return warning !== null && (warning.isFull || isHome) ? warning : null;
}

function RoomNotice({ title, isFull }: RoomWarning) {
  return (
    <Notice role={isFull ? "alert" : "status"} tone={isFull ? "negative" : "warning"} title={title} className="no-print mb-4">
      {isFull && "New work may not be saved, and new leads may not become clients. "}
      Remove what you no longer need, or <Link href={BOOK_DEMO.href} className="underline underline-offset-4" style={{ color: COLORS.ink }}>ask us for more room</Link>.
    </Notice>
  );
}

/** The service refused to say whether the person works in an agency. Without a word, an agency's records would look as if they were gone. */
function RefusedNotice() {
  const { problem, retry } = useAgencyAccount();
  return (
    <Notice role="alert" tone="warning" title={NOT_CHECKED} className="no-print mb-4" actions={<SecondaryButton onClick={retry}>Try again</SecondaryButton>}>
      {problem} What you save now is kept in this browser.
    </Notice>
  );
}

/** On every page until it is answered: what it is about is missing from the lists meanwhile. */
function OwnQuestionNotice({ question, onOpenSettings, onUsed }: Pick<AgencyNoticeProps, "onOpenSettings" | "onUsed"> & { question: OwnQuestion }) {
  return (
    <Notice
      title="Some properties or tasks in this browser may be yours."
      className="no-print mb-4"
      actions={<><SecondaryButton onClick={onOpenSettings}>See which</SecondaryButton><TextAction onClick={() => (question.answer(new Set()) ? onUsed : onOpenSettings)()}>None are mine</TextAction></>}
    >
      Another account has used this browser too. Say which are yours, and they are in your workspace again.
    </Notice>
  );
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
    return <Notice title={`${invitation.agency_name} invited you to its workspace.`} className="no-print mb-4" actions={<SecondaryButton onClick={onOpenSettings}>Open the invitation</SecondaryButton>}>Your clients, listings and reports are then kept with the agency.</Notice>;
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
  const warning = useRoomWarning(isHome);
  const question = useOwnQuestion();
  const { isRefused } = useAgencyAccount();
  if (hasSyncNotice) return <SyncNotice onUsed={onUsed} />;
  if (warning !== null) return <RoomNotice {...warning} />;
  // Settings says it in its own place.
  if (isRefused && !isSettings) return <RefusedNotice />;
  if (question.asked.length > 0 && !isSettings) return <OwnQuestionNotice question={question} onOpenSettings={onOpenSettings} onUsed={onUsed} />;
  return isSettings ? null : <StartNotice isHome={isHome} onOpenSettings={onOpenSettings} onUsed={onUsed} />;
}
