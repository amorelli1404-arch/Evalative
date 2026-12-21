"use client";

/**
 * components/dashboard/PropertyManagement.tsx
 *
 * For the saved property the workspace has open: how fresh its figures
 * are, a note when the latest refresh failed (the earlier figures stay in
 * use), "Sync again", and "Remove" behind a confirmation. Uses the client's
 * resyncProperty and deleteProperty; nothing here changes how syncing works.
 */

import { useAuth } from "@clerk/nextjs";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ApiError, deleteProperty, propertySyncState, resyncProperty, type Property } from "../../lib/api/client";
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

function messageOf(error: unknown, fallback: string): string {
  // A 409 carries a sentence meant for the user ("already queued", "less than a day old").
  if (error instanceof ApiError && error.status === 409 && error.message) return error.message;
  return fallback;
}

export default function PropertyManagement({
  property, onChanged, onRemoved,
}: {
  property: Property;
  /** Load the property and the list again after a sync request. */
  onChanged: () => void;
  /** The property is gone: return the workspace to the sample and refresh the list. */
  onRemoved: () => void;
}) {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState<"sync" | "remove" | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  const state = propertySyncState(property);
  const copy = STATE_COPY[state];
  const name = property.address_line1;
  const syncedOn = property.last_synced_at ? formatDate(property.last_synced_at) : null;

  const syncAgain = async () => {
    setBusy("sync");
    setNotice(null);
    try {
      await resyncProperty(getToken, property.id);
      setNotice({ text: "Asked for fresh figures. This page updates when they arrive.", isError: false });
      onChanged();
    } catch (error) {
      setNotice({ text: messageOf(error, "A fresh sync could not be requested right now. Try again later."), isError: true });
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
      setNotice({ text: messageOf(error, `${name} could not be removed right now. Nothing has changed.`), isError: true });
      setBusy(null);
      setIsConfirming(false);
    }
  };

  return (
    <section aria-label={`Manage ${name}`} className="ws-panel p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <span style={{ ...TYPE.fieldLabel, color: COLORS.inkFaint }}>Open now</span>
          <p className="mt-1" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{name}</p>
          <p className="mt-1.5 inline-flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <StatusDot color={copy.color} />
            {copy.label}
            {syncedOn && state !== "pending" ? ` · last synced ${syncedOn}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-6 no-print">
          <TextAction onClick={() => void syncAgain()} disabled={busy !== null || state === "pending"}>
            {busy === "sync" ? "Asking…" : "Sync again"}
          </TextAction>
          <TextAction onClick={() => { setIsConfirming(true); setNotice(null); }} disabled={busy !== null || isConfirming}>
            Remove property
          </TextAction>
        </div>
      </div>

      {state === "synced_refresh_failed" && (
        <p className="mt-4 p-3" style={{ ...TYPE.caption, color: COLORS.ink, borderLeft: `2px solid ${COLORS.ochre}`, backgroundColor: COLORS.ochreSoft }}>
          The latest refresh did not work{property.last_sync_error ? ` (${property.last_sync_error})` : ""}, so the figures from {syncedOn ?? "the last sync"} are still in use.
        </p>
      )}

      <AnimatePresence initial={false}>
        {isConfirming && (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div role="alertdialog" aria-label={`Remove ${name}?`} className="mt-4 p-4 flex flex-wrap items-center justify-between gap-4" style={{ border: `1px solid ${COLORS.clay}`, backgroundColor: COLORS.claySoft, borderRadius: 3 }}>
              <p style={{ ...TYPE.body, color: COLORS.ink }}>
                Remove {name}? Its figures and history are deleted, and this cannot be undone.
              </p>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={busy !== null}
                  className="px-4 py-2"
                  style={{ ...TYPE.body, fontWeight: 600, color: COLORS.canvas, backgroundColor: COLORS.clay, borderRadius: 3, opacity: busy ? 0.6 : 1 }}
                >
                  {busy === "remove" ? "Removing…" : "Yes, remove"}
                </button>
                <TextAction onClick={() => setIsConfirming(false)} disabled={busy !== null}>Keep</TextAction>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {notice && (
        <p role={notice.isError ? "alert" : "status"} className="mt-3" style={{ ...TYPE.caption, color: notice.isError ? COLORS.clay : COLORS.inkMuted }}>
          {notice.text}
        </p>
      )}
    </section>
  );
}
