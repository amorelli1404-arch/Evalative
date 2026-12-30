"use client";

/**
 * components/dashboard/listings/SellerUpdateCard.tsx
 *
 * The weekly update for the seller: prepare it, print it, and open the
 * earlier ones again with the figures they had. It says when one was prepared,
 * never that it was sent, which is not known here.
 */

import { useMemo, useRef, useState } from "react";
import type { SellerUpdate } from "../../../lib/buyerActivity";
import { daysText } from "../../../lib/daysText";
import { updateDue } from "../../../lib/listingActions";
import type { Listing } from "../../../lib/listings";
import { isSampleId } from "../../../lib/sampleAgency";
import { NO_EXTRAS, buildSellerUpdate, canHaveUpdate, sellerUpdateFigures, type UpdateExtras } from "../../../lib/sellerUpdate";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useOwnTypicalDays } from "../agency/useListingMarket";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import { dayText } from "./listingText";
import SellerUpdateForm from "./SellerUpdateForm";
import SellerUpdatePaper from "./SellerUpdatePaper";
import type { PatchListing } from "./useListingDesk";
import { useListingRivals } from "./useListingRivals";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

export interface SellerUpdateCardProps {
  listing: Listing;
  /** YYYY-MM-DD */
  today: string;
  onPatch: PatchListing;
}

type View = { kind: "list" } | { kind: "form" } | { kind: "paper"; update: SellerUpdate; extras: UpdateExtras; isEarlier: boolean };

function dueText(listing: Listing, today: string): string | null {
  const due = updateDue(listing, today);
  if (due === null) return null;
  return due.lastOn === null ? `On the market for ${daysText(due.days)}, and no update has been prepared yet.` : `The last one was prepared ${daysText(due.days)} ago.`;
}

function Earlier({ updates, onOpen }: { updates: readonly SellerUpdate[]; onOpen: (update: SellerUpdate) => void }) {
  // The newest first; of one day, the one prepared last.
  const newest = [...updates].reverse().sort((a, b) => b.on.localeCompare(a.on));
  if (newest.length === 0) return <p style={MUTED}>None prepared yet.</p>;
  return (
    <ul>
      {newest.map((update) => (
        <li key={update.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <div className="min-w-0">
            <p style={{ ...BODY, fontWeight: 600 }}>Prepared on {dayText(update.on)}</p>
            <p style={MUTED}>{dayText(update.from)} to {dayText(update.to)}</p>
          </div>
          <TextAction className="no-print min-h-[44px] text-[16px]" onClick={() => onOpen(update)}>Open<span className="sr-only"> the update prepared on {dayText(update.on)}</span></TextAction>
        </li>
      ))}
    </ul>
  );
}

export default function SellerUpdateCard({ listing, today, onPatch }: SellerUpdateCardProps) {
  const { clients, isSample } = useAgency();
  const { branding } = useAgencyIdentity();
  const { recordOf } = useAgencyProperties();
  const typical = useOwnTypicalDays(recordOf)(listing);
  const { competing, missing } = useListingRivals(listing, today);
  const shelf = useDraftShelf();
  const draftName = draftKey("sellerupdate", listing.id);
  // Open again where something was typed and not saved.
  const [view, setView] = useState<View>(() => (shelf.find(draftName) === null ? { kind: "list" } : { kind: "form" }));
  const rootRef = useRef<HTMLDivElement>(null);
  const figures = useMemo(() => sellerUpdateFigures(listing, typical, competing, today), [listing, typical, competing, today]);
  const updates = listing.sellerUpdates ?? [];
  const canPrepare = canHaveUpdate(listing);
  if (!canPrepare && updates.length === 0) return null;

  const record = recordOf(listing.propertyId);
  const client = clients.find(({ id }) => id === listing.clientId) ?? null;
  const property = { title: record?.title ?? "Your home", locality: record?.locality ?? "" };
  const paperOf = (update: SellerUpdate, extras: UpdateExtras) => buildSellerUpdate({ update, listing, extras, property, client, branding, isSample: isSample || isSampleId(listing.propertyId) });
  const close = () => {
    setView({ kind: "list" });
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>("button")?.focus());
  };
  const prepare = (update: SellerUpdate, extras: UpdateExtras): string | null => {
    const problem = onPatch((current) => ({ sellerUpdates: [...(current.sellerUpdates ?? []), update] }), "The seller update was prepared.");
    if (problem === null) setView({ kind: "paper", update, extras, isEarlier: false });
    return problem;
  };
  const due = dueText(listing, today);

  return (
    <div ref={rootRef}>
      <Card title="Seller update" titleId="seller-update-title" description="One page a week for your client, from your agency's own records and imported files.">
        {view.kind === "form" && canPrepare && <SellerUpdateForm draftName={draftName} listing={listing} figures={figures} missingFacts={missing} paperOf={paperOf} onPrepare={prepare} onCancel={close} />}
        {view.kind === "paper" && <SellerUpdatePaper key={view.update.id} update={view.update} report={paperOf(view.update, view.extras)} title={property.title} listing={listing} client={client} branding={branding} isEarlier={view.isEarlier} onClose={close} />}
        {(view.kind === "list" || (view.kind === "form" && !canPrepare)) && (
          <div className="flex flex-col gap-4">
            {canPrepare && (
              <div className="no-print flex flex-wrap items-center gap-x-4 gap-y-2">
                {due === null ? <SecondaryButton size="md" onClick={() => setView({ kind: "form" })}>Prepare an update</SecondaryButton> : <PrimaryButton onClick={() => setView({ kind: "form" })}>Prepare this week&apos;s update</PrimaryButton>}
                {due !== null && <p style={BODY}>{due}</p>}
              </div>
            )}
            <Earlier updates={updates} onOpen={(update) => setView({ kind: "paper", update, extras: NO_EXTRAS, isEarlier: true })} />
          </div>
        )}
      </Card>
    </div>
  );
}
