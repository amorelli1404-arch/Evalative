"use client";

/**
 * components/dashboard/listings/ListingsView.tsx
 *
 * The agency's listings: the pipeline as a list, and for the chosen one its
 * page with the pricing, the net sheet and the comparables. Everything is
 * typed in by the agent and kept in this browser (lib/listings.ts).
 */

import { useEffect, useRef, useState } from "react";
import KeptWhere from "../agency/KeptWhere";
import { useWhoseWork } from "../agency/useWorkScope";
import { WHO_SEES } from "../../../lib/agency/workScope";
import { localDay } from "../../../lib/followUps";
import { listingOfProperty } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import PeopleFilter, { NothingChosen } from "../agency/PeopleFilter";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card } from "../cards";
import DownloadCsv from "../DownloadCsv";
import type { PanelProps } from "../PremiumDashboard";
import RecentlyDeleted from "../removed/RecentlyDeleted";
import RecentWork from "../today/RecentWork";
import { DemoNotice, EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import { newDraftKey, outerDraft, useDraftShelf } from "../useKeptDraft";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ListingDetail from "./ListingDetail";
import ListingForm from "./ListingForm";
import ListingList, { listingButtonId } from "./ListingList";
import ListingsMap from "./ListingsMap";
import { useListingDesk, type ListingDesk } from "./useListingDesk";

function FirstListing({ onAdd }: { onAdd: () => void }) {
  return (
    <Card>
      <EmptyState title="Add your first listing" action={<PrimaryButton onClick={onAdd}>Add a listing</PrimaryButton>}>
        Choose the property and the client. Then compare three list prices with the comparables, work out the seller net sheet and prepare the listing presentation.
      </EmptyState>
    </Card>
  );
}

/** A new listing starts from the agent's own records, never from the sample's. */
function AddListing({ desk, draftName, today, onAdded, onCancel }: { desk: ListingDesk; draftName: string; today: string; onAdded: () => void; onCancel: () => void }) {
  const { isSample } = useAgency();
  const { ownRecords } = useAgencyProperties();
  const { isLoading } = useWorkspace();
  const identity = useAgencyIdentity();
  const listings = isSample ? [] : desk.listings;
  const clients = isSample ? [] : desk.clients;
  // The client and property it was started for are in the draft's name (newDraftKey), so coming back to a half-typed property keeps them.
  const startedFor = draftName.split(":").slice(2).map((id) => decodeURIComponent(id));
  // Only what the form can offer: a sample client or property is not one of the agent's own.
  const clientId = clients.find((client) => startedFor.includes(client.id))?.id ?? null;
  const propertyId = ownRecords.find((record) => startedFor.includes(record.id) && listingOfProperty(listings, record.id) === null)?.id ?? "";
  return (
    <Card title="Add a listing" titleId="add-listing-title" description={isSample ? "Your own listing replaces the sample clients and listings." : undefined}>
      <ListingForm
        draftName={draftName}
        listings={listings}
        listing={null}
        records={ownRecords}
        clients={clients}
        start={{ clientId, propertyId }}
        defaultAgent={identity.isSample ? "" : identity.branding?.contact_name ?? ""}
        canAddProperty
        startsWithProperty={ownRecords.length === 0 && !isLoading}
        today={today}
        onCancel={onCancel}
        onSave={(details) => {
          const problem = desk.add(details);
          if (problem === null) onAdded();
          return problem;
        }}
      />
    </Card>
  );
}

export default function ListingsView({ onNavigate }: PanelProps) {
  const { isReady, isSample, chosenListingId, setChosenListingId, stageFilter, setStageFilter, listingRequest } = useAgency();
  const { records } = useAgencyProperties();
  const { isLoading, isAccountUnavailable } = useWorkspace();
  const whoseWork = useWhoseWork();
  const { name: choiceName, isShown } = usePeopleChoice();
  const desk = useListingDesk();
  const shelf = useDraftShelf();
  /** What was typed for a new listing and not saved, whichever client or property it was started for. */
  const heldDraft = (): string | null => shelf.find(newDraftKey("listing", null));
  // Open again where something was typed and not saved.
  const [isAdding, setIsAdding] = useState(() => heldDraft() !== null);
  const [draftName, setDraftName] = useState(() => outerDraft(heldDraft() ?? newDraftKey("listing", null)));
  const pageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const shouldFocusListing = useRef(false);
  const today = localDay(new Date());
  const { listings, clients, status } = desk;
  const listed = listings.filter(({ id }) => isShown("listing", id));
  const chosen = listings.find((listing) => listing.id === chosenListingId) ?? null;

  // "Add a listing" was pressed on another page. Taken once, so the next visit opens on the list again.
  useEffect(() => {
    if (listingRequest === null) return;
    setDraftName(newDraftKey("listing", listingRequest));
    setIsAdding(true);
    setChosenListingId(null);
  }, [listingRequest, setChosenListingId]);

  // What was pressed is gone by now, so the focus goes to the listing it opened.
  useEffect(() => {
    if (!shouldFocusListing.current) return;
    shouldFocusListing.current = false;
    headingRef.current?.focus();
  }, [chosenListingId, isAdding]);

  const focusAddButton = () => pageRef.current?.querySelector<HTMLElement>("button.ws-primary")?.focus();
  const open = (id: string) => {
    shouldFocusListing.current = true;
    desk.clearStatus();
    setIsAdding(false);
    setChosenListingId(id);
  };
  const backToList = () => {
    const last = chosenListingId;
    desk.clearStatus();
    setChosenListingId(null);
    window.requestAnimationFrame(() => {
      const row = last === null ? null : document.getElementById(listingButtonId(last));
      if (row) row.focus();
      else focusAddButton();
    });
  };
  const startAdding = () => {
    desk.clearStatus();
    setDraftName(outerDraft(heldDraft() ?? newDraftKey("listing", null)));
    setIsAdding(true);
  };
  const cancelAdding = () => {
    setIsAdding(false);
    window.requestAnimationFrame(focusAddButton);
  };

  if (!isReady) return <WaitingForAccount what="listings" />;
  return (
    <div ref={pageRef} className="flex flex-col gap-5">
      {chosen === null && (
        <SectionHeader
          level="view"
          className=""
          eyebrow={choiceName ?? whoseWork}
          title="Pipeline"
          description="Every listing from first contact to closing, with its next task, list price and days on market."
          action={listings.length > 0 && !isAdding ? <div className="flex flex-wrap items-center gap-3"><DownloadCsv page="listings" hasRows onSaid={desk.say} /><PrimaryButton onClick={startAdding}>Add a listing</PrimaryButton></div> : undefined}
        />
      )}
      {chosen !== null && <div className="no-print"><TextAction className="min-h-[44px]" onClick={backToList}>All listings</TextAction></div>}
      {isSample && <DemoNotice>These listings, properties and clients are made up. Changes to them last for this visit.</DemoNotice>}
      <p ref={statusRef} role="status" tabIndex={-1} className={status.isShown && status.text !== "" ? "" : "sr-only"} style={{ ...TYPE.body, color: COLORS.ink }}>{status.text}</p>
      {chosen !== null ? (
        <ListingDetail key={chosen.id} listing={chosen} desk={desk} headingRef={headingRef} today={today} onNavigate={onNavigate} onRemoved={() => statusRef.current?.focus()} />
      ) : (
        <>
          {isAdding && <AddListing key={draftName} draftName={draftName} desk={desk} today={today} onAdded={() => { shouldFocusListing.current = true; setIsAdding(false); }} onCancel={cancelAdding} />}
          {listings.length === 0 && !isAdding && <FirstListing onAdd={startAdding} />}
          {listings.length > 0 && <PeopleFilter />}
          {listings.length > 0 && listed.length === 0 && <Card><NothingChosen /></Card>}
          {listed.length > 0 && <ListingList listings={listed} clients={clients} records={records} isLoading={isLoading} isAccountUnavailable={isAccountUnavailable} today={today} filter={stageFilter} onFilter={setStageFilter} onOpen={open} />}
          {listed.length > 0 && <ListingsMap listings={listed} today={today} onOpen={open} />}
          {!isAdding && <RecentWork today={today} onNavigate={onNavigate} />}
          <RecentlyDeleted kind="listing" onChanged={desk.clearStatus} />
        </>
      )}
      <SourceNote><KeptWhere shared="Listings are kept with your agency: everyone on your team sees and can change them." apart={(scope) => <>Listings are kept with your agency. {WHO_SEES[scope]}</>} here="Listings are kept in this browser only: not backed up, and not visible on another device or to a colleague." /> Nothing here is sent to your clients.</SourceNote>
    </div>
  );
}
