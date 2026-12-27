"use client";

/**
 * components/dashboard/PropertyManagement.tsx
 *
 * For the saved property the workspace has open: how fresh its figures
 * are, a note when the latest refresh failed (the earlier figures stay in
 * use), "Sync again", and "Remove" behind a confirmation. Uses the client's
 * resyncProperty and deleteProperty; nothing here changes how syncing works.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useAccountService } from "../../lib/api/accountService";
import { ApiError, deleteProperty, describeRequestError, propertySyncState, resyncProperty, type Property } from "../../lib/api/client";
import { Card, Notice, SecondaryButton } from "./cards";
import { Collapse } from "./motion";
import { formatDate } from "./PropertyHeader";
import { StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { TextAction } from "./ui";

const STATE_COPY = {
  pending: { label: "Fetching its figures", color: COLORS.ochre },
  failed: { label: "The figures could not be fetched", color: COLORS.clay },
  synced: { label: "Figures up to date", color: COLORS.moss },
  synced_refresh_failed: { label: "Showing earlier figures", color: COLORS.ochre },
} as const;

interface ActionNotice {
  text: string;
  isError: boolean;
}

function removalMessage(error: unknown, fallback: string): string {
  // A 409 carries a sentence meant for the user.
  if (error instanceof ApiError && error.status === 409 && error.message) return error.message;
  return fallback;
}

/** How the update that was asked for went. It may already be finished, or still be on its way. */
function updateNotice(updated: Property): ActionNotice {
  if (updated.data_sync_status === "pending") return { text: "Asked for fresh figures. This page updates when they arrive.", isError: false };
  if (propertySyncState(updated) === "synced") return { text: "The figures are up to date.", isError: false };
  return { text: updated.last_sync_error ?? "The figures could not be updated. Try again later.", isError: true };
}

interface RemoveDialogProps {
  name: string;
  isBusy: boolean;
  isRemoving: boolean;
  onRemove: () => void;
  onKeep: () => void;
}

/** Takes the focus as it opens, so the question is read before anything can be pressed. */
function RemoveDialog({ name, isBusy, isRemoving, onRemove, onKeep }: RemoveDialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const textId = useId();
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div ref={ref} role="alertdialog" aria-label={`Remove ${name}?`} aria-describedby={textId} tabIndex={-1} className="mt-4">
      <Notice
        tone="negative"
        title={`Remove ${name}?`}
        actions={
          <>
            <SecondaryButton onClick={onRemove} disabled={isBusy}><span style={{ color: COLORS.clay }}>{isRemoving ? "Removing…" : "Yes, remove"}</span></SecondaryButton>
            <SecondaryButton onClick={onKeep} disabled={isBusy}>Keep</SecondaryButton>
          </>
        }
      >
        <span id={textId}>Its figures and history are deleted, and this cannot be undone. A client or listing it belongs to stays, without the property.</span>
      </Notice>
    </div>
  );
}

interface PropertyManagementProps {
  property: Property;
  /** Load the property, the list and its totals again after a sync request. */
  onChanged: () => void;
  /** The property is gone: return the workspace to the sample if it is still open, and refresh the list. */
  onRemoved: () => void;
}

export default function PropertyManagement({ property, onChanged, onRemoved }: PropertyManagementProps) {
  const { getToken } = useAccountService();
  const [busy, setBusy] = useState<"sync" | "remove" | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [notice, setNotice] = useState<ActionNotice | null>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  const state = propertySyncState(property);
  const copy = STATE_COPY[state];
  const name = property.address_line1;
  const syncedOn = property.last_synced_at ? formatDate(property.last_synced_at) : null;

  const syncAgain = async () => {
    setBusy("sync");
    setNotice(null);
    try {
      setNotice(updateNotice(await resyncProperty(getToken, property.id)));
      onChanged();
    } catch (error) {
      setNotice({ text: describeRequestError(error), isError: true });
      // Without an answer the update may have worked all the same.
      if (!(error instanceof ApiError)) onChanged();
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("remove");
    setNotice(null);
    try {
      await deleteProperty(getToken, property.id);
      onRemoved();
    } catch (error) {
      setNotice({ text: removalMessage(error, `${name} could not be removed right now. Nothing has changed.`), isError: true });
      setBusy(null);
      setIsConfirming(false);
    }
  };
  const keep = () => {
    // The question goes, so the focus returns to these buttons.
    actionsRef.current?.focus({ preventScroll: true });
    setIsConfirming(false);
  };

  return (
    <Card
      titleId="open-property-title"
      title={name}
      description={
        <span className="inline-flex flex-wrap items-center gap-x-2">
          <StatusDot color={copy.color} />
          Open now. {copy.label}{syncedOn && state !== "pending" ? `, last updated ${syncedOn}` : ""}
        </span>
      }
      action={
        <div ref={actionsRef} tabIndex={-1} className="no-print flex flex-wrap items-center gap-x-5 gap-y-2">
          <SecondaryButton onClick={() => void syncAgain()} disabled={busy !== null || state === "pending"}>{busy === "sync" ? "Updating…" : "Update again"}</SecondaryButton>
          <TextAction onClick={() => { setIsConfirming(true); setNotice(null); }} disabled={busy !== null || isConfirming}>Remove property</TextAction>
        </div>
      }
    >
      {/* Most of the time there is nothing here: each part brings its own space, and the card keeps none for it. */}
      <div className="-mt-4">
        {state === "failed" && property.last_sync_error && !notice && (
          <Notice tone="warning" className="mt-4" title="We could not load this address">{property.last_sync_error}</Notice>
        )}
        {state === "synced_refresh_failed" && !notice && (
          <Notice tone="warning" className="mt-4" title="The latest refresh did not work">
            The figures from {syncedOn ?? "the last update"} are still in use.{property.last_sync_error ? ` The service said: ${property.last_sync_error}` : ""}
          </Notice>
        )}
        <Collapse isOpen={isConfirming} className="no-print">
          <RemoveDialog name={name} isBusy={busy !== null} isRemoving={busy === "remove"} onRemove={() => void remove()} onKeep={keep} />
        </Collapse>
        {notice && (
          <p role={notice.isError ? "alert" : "status"} className="mt-4" style={{ ...TYPE.caption, color: notice.isError ? COLORS.clay : COLORS.inkMuted }}>
            {notice.text}
          </p>
        )}
      </div>
    </Card>
  );
}
