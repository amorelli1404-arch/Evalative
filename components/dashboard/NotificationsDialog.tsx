"use client";

/**
 * components/dashboard/NotificationsDialog.tsx
 *
 * The list the bell opens, over whichever page is on the screen. A native
 * modal <dialog>, like the command menu: it keeps the focus inside and hands
 * it back to the bell. Opening what a row is about closes it.
 */

import { useEffect, useRef } from "react";
import { DECISION_PARAM, VIEW_PARAM } from "../../lib/viewUrl";
import { useAgency } from "./agency/AgencyProvider";
import type { TabKey } from "./PremiumDashboard";
import UpdatesPanel from "./UpdatesPanel";
import { Icon } from "./workspace/icons";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const TITLE_ID = "notifications-title";

/** Switches the page in place: the shell follows the address on popstate, to the part of a view a key names as well. */
function showView(view: TabKey) {
  const url = new URL(window.location.href);
  url.searchParams.set(VIEW_PARAM, view);
  url.searchParams.delete(DECISION_PARAM);
  url.hash = "";
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  const content = document.getElementById("workspace-content");
  content?.scrollIntoView({ block: "start" });
  content?.focus({ preventScroll: true });
}

export default function NotificationsDialog({ onClose }: { onClose: () => void }) {
  const { records, openRecord } = useWorkspace();
  const { setChosenId, setChosenListingId, setChosenValuationId, setChosenLeadId } = useAgency();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialogRef.current?.open === false) dialogRef.current.showModal();
  }, []);

  /** The views that can open on one of their items. */
  const chooseIn: Partial<Record<TabKey, (id: string) => void>> = { clients: setChosenId, listings: setChosenListingId, valuations: setChosenValuationId, leads: setChosenLeadId };

  const open = (propertyId: string | null, view: TabKey, itemId: string | null = null) => {
    // Closed first, so the focus is back at the bell before the page takes it.
    dialogRef.current?.close();
    if (itemId !== null) chooseIn[view]?.(itemId);
    // Without a property (a mortgage rate) whichever is open stays open.
    if (propertyId !== null && !records.some((record) => record.id === propertyId && record.isActive)) openRecord(propertyId);
    showView(view);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={TITLE_ID}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="ws-command no-print"
      style={{ marginTop: "6vh" }}
    >
      <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close the notifications" className="ws-icon-button absolute right-2 top-3 z-10" style={{ width: 44, height: 44 }}><Icon name="close" size={16} /></button>
      <div className="ws-readable ws-scroll overflow-y-auto p-4 pt-3 md:p-5 md:pt-3" style={{ maxHeight: "86vh" }}>
        <UpdatesPanel titleId={TITLE_ID} onOpen={open} />
      </div>
    </dialog>
  );
}
