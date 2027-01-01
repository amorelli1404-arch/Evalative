"use client";

/**
 * components/dashboard/removed/RecentlyDeleted.tsx
 *
 * The clients, listings or valuations removed in the last 30 days, under
 * their list and folded away. Each can be brought back, or deleted for good
 * after a second question.
 */

import { useContext, useEffect, useRef, useState, type RefObject } from "react";
import { AccountServiceContext } from "../../../lib/api/accountService";
import { KEEP_DAYS, type RemovableKind, type RemovedRecord } from "../../../lib/removedRecords";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import Fold from "../Fold";
import { missingTitle } from "../listings/listingText";
import ConfirmStep from "../personal/agency/ConfirmStep";
import { EmptyState, ErrorState, Skeleton } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useRemovedRecords, type RemovedRecords } from "./useRemovedRecords";

const KIND_TEXT: Record<RemovableKind, { one: string; many: string }> = {
  client: { one: "client", many: "clients" },
  listing: { one: "listing", many: "listings" },
  valuation: { one: "valuation", many: "valuations" },
};

const dayOf = (time: string): string => new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

interface Naming {
  /** What the row is headed with: the name the record goes by in its own list. */
  title: string;
  /** For a sentence, as "the listing for 18 Sample Lane". Only the listing goes, never the property. */
  subject: string;
}

function useNamingOf(): (record: RemovedRecord) => Naming {
  const { recordOf } = useAgencyProperties();
  const workspace = useWorkspace();
  const canBeElsewhere = useCanBeElsewhere();
  return (record) => {
    if (record.kind === "client") return { title: record.data.name, subject: record.data.name };
    if (record.kind === "valuation") return { title: record.data.property.address, subject: `the valuation of ${record.data.property.address}` };
    const property = recordOf(record.data.propertyId)?.title;
    return property === undefined ? { title: missingTitle(record.data.propertyId, workspace, canBeElsewhere), subject: "the listing" } : { title: property, subject: `the listing for ${property}` };
  };
}

const atStart = (subject: string): string => subject.replace(/^the /, "The ");

/** Whether the fold around `inside` is open. The browser opens and shuts it by itself. */
function useIsFoldOpen(inside: RefObject<HTMLElement | null>, isShown: boolean): boolean {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const fold = isShown ? inside.current?.closest("details") : null;
    if (!fold) return undefined;
    const follow = () => setIsOpen(fold.open);
    follow();
    fold.addEventListener("toggle", follow);
    return () => fold.removeEventListener("toggle", follow);
  }, [inside, isShown]);
  return isOpen;
}

interface RemovedRowProps extends Pick<RemovedRecords, "canDelete" | "isShared"> {
  record: RemovedRecord;
  naming: Naming;
  isBusy: boolean;
  onRestore: () => void;
  onDelete: () => void;
}

function RemovedRow({ record, naming: { title, subject }, canDelete, isShared, isBusy, onRestore, onDelete }: RemovedRowProps) {
  const named = <span className="sr-only">: {title}</span>;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0">
        <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</p>
        <p className="break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Removed {dayOf(record.removedAt)}{record.removedBy && ` by ${record.removedBy}`}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <SecondaryButton size="md" isBusy={isBusy} onClick={onRestore}>Bring back{named}</SecondaryButton>
        {canDelete && (
          <ConfirmStep
            trigger={(ask) => <TextAction className="min-h-[44px]" onClick={ask}>Delete for good{named}</TextAction>}
            question={`Delete ${subject} for good?`}
            confirm="Yes, delete for good"
            cancel="Keep"
            isBusy={isBusy}
            onConfirm={onDelete}
          >
            {isShared ? "The details are deleted now, and nobody in your agency can bring them back." : "The copy in this browser is deleted now. This cannot be undone."}
          </ConfirmStep>
        )}
      </div>
    </li>
  );
}

/** The list once it is open: each record with its two ways on, and what became of the last one. */
function RemovedList({ kind, removed, onChanged }: { kind: RemovableKind; removed: RemovedRecords; onChanged: () => void }) {
  const { records, hasMore, problem, isLoading, reload, restore, deleteForGood } = removed;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const namingOf = useNamingOf();
  const { one, many } = KIND_TEXT[kind];

  /** One at a time. `action` says what to report, once it is done. */
  const run = async (record: RemovedRecord, action: () => Promise<{ problem: string } | { done: string }>): Promise<void> => {
    if (busyId !== null) return;
    setBusyId(record.id);
    const result = await action();
    setBusyId(null);
    setWrong("problem" in result ? result.problem : null);
    setMessage("done" in result ? result.done : "");
    if (!("done" in result)) return;
    onChanged();
    // The row goes, and the button that was pressed with it.
    messageRef.current?.focus();
  };
  const bringBack = (record: RemovedRecord) => {
    const subject = atStart(namingOf(record).subject);
    void run(record, async () => {
      const outcome = await restore(record);
      return "problem" in outcome ? outcome : { done: [`${subject} is back.`, outcome.note].filter(Boolean).join(" ") };
    });
  };
  const deleteNow = (record: RemovedRecord) => {
    const subject = atStart(namingOf(record).subject);
    void run(record, async () => {
      const failed = await deleteForGood(record);
      return failed === null ? { done: `${subject} was deleted for good.` } : { problem: failed };
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <p ref={messageRef} role="status" tabIndex={-1} className={message === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink }}>{message}</p>
      {wrong !== null && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{wrong}</p>}
      {problem !== null && <ErrorState message={`The deleted ${many} could not be loaded.`} onRetry={reload}>{problem}</ErrorState>}
      {isLoading && <Skeleton label={`Loading the deleted ${many}`} rows={2} />}
      {!isLoading && problem === null && records.length === 0 && <EmptyState title="Nothing to bring back">A {one} you remove is kept here for {KEEP_DAYS} days.</EmptyState>}
      {records.length > 0 && (
        <ul aria-label={`Recently deleted ${many}`}>
          {records.map((record) => (
            <RemovedRow key={record.id} record={record} naming={namingOf(record)} canDelete={removed.canDelete} isShared={removed.isShared} isBusy={busyId !== null} onRestore={() => bringBack(record)} onDelete={() => deleteNow(record)} />
          ))}
        </ul>
      )}
      {hasMore && records.length > 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Only the most recently removed are shown.</p>}
    </div>
  );
}

interface RecentlyDeletedProps {
  kind: RemovableKind;
  /** Called when one was brought back or deleted for good, so the page can take back what it said about it. */
  onChanged: () => void;
  className?: string;
}

export default function RecentlyDeleted({ kind, onChanged, className = "" }: RecentlyDeletedProps) {
  const isDemo = !useContext(AccountServiceContext);
  const insideRef = useRef<HTMLDivElement>(null);
  /** In the demo it is only shown once there is something in it, and then stays for what it has to say. */
  const [hasHadOne, setHasHadOne] = useState(false);
  const isShown = !isDemo || hasHadOne;
  const isOpen = useIsFoldOpen(insideRef, isShown);
  const removed = useRemovedRecords(kind, isOpen);
  const hasOne = removed.records.length > 0;
  useEffect(() => { if (hasOne) setHasHadOne(true); }, [hasOne]);
  if (!isShown) return null;
  return (
    <Fold title="Recently deleted" detail={`Removed ${KIND_TEXT[kind].many}, kept for ${KEEP_DAYS} days`} className={`no-print ${className}`}>
      <div ref={insideRef}><RemovedList kind={kind} removed={removed} onChanged={onChanged} /></div>
    </Fold>
  );
}
