"use client";

/**
 * components/dashboard/listings/ListingDetail.tsx
 *
 * One listing: its facts and stage, then the tools in the order an agent
 * uses them. Before the agreement is signed those of the appointment and the
 * price come first; after it, those that sell the home: the next steps, buyers,
 * the seller update and the homes it competes with. Changing or removing the listing happens in place.
 */

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { missingClient } from "../../../lib/agency/workScope";
import type { Client } from "../../../lib/clients";
import { LISTING_DATES, LISTING_DATE_KEYS, isBeforeSigning, stageText, type Listing } from "../../../lib/listings";
import { isLocalId } from "../../../lib/localPortfolio";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { ANALYZABLE_SAMPLE_ID, isSampleId } from "../../../lib/sampleAgency";
import { valuationForListing, valuationToOpen } from "../../../lib/presentedValuation";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useCanBeElsewhere, useWorkScope } from "../agency/useWorkScope";
import WorkPerson from "../agency/WorkPerson";
import { useListingMarket } from "../agency/useListingMarket";
import AssistantShortcuts from "../agencyAssistant/AssistantShortcuts";
import { Card, Notice, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { presentationText } from "../presentation/ValuationPaper";
import RemoveQuestion from "../removed/RemoveQuestion";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, formatCurrency } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import { progressText, rangeText } from "../valuations/ValuationList";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import AppointmentPrep from "./AppointmentPrep";
import BuyerActivityCard, { type ShowingRequest } from "./BuyerActivityCard";
import CompetingHomes from "./CompetingHomes";
import HomeHistory from "./HomeHistory";
import ListingComparables from "./ListingComparables";
import ListingForm from "./ListingForm";
import { dayText, missingTitle } from "./listingText";
import NetSheetPanel from "./NetSheetPanel";
import NextTask from "./NextTask";
import PriceReviewNote from "./PriceReviewNote";
import PricingStrategy from "./PricingStrategy";
import SellerAdvice from "./SellerAdvice";
import MatchingBuyers from "./MatchingBuyers";
import OnThisPage from "./OnThisPage";
import SellerUpdateCard from "./SellerUpdateCard";
import SimilarSales from "./SimilarSales";
import StageControl from "./StageControl";
import type { ListingDesk, PatchListing } from "./useListingDesk";

const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;

const PRESENTATION: Record<Listing["presentation"], string> = {
  none: "Not started.",
  draft: "Being prepared.",
  ready: "Marked ready.",
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt style={MUTED}>{label}</dt>
      <dd className="mt-0.5 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{children}</dd>
    </div>
  );
}

const Missing = ({ children }: { children: ReactNode }) => <span style={{ color: COLORS.inkMuted }}>{children}</span>;

function Facts({ listing, client, onOpenClient }: { listing: Listing; client: Client | null; onOpenClient: (id: string) => void }) {
  const scope = useWorkScope();
  const dates = LISTING_DATE_KEYS.filter((key) => listing[key] !== null);
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
      <Fact label="List price">{listing.listPrice === null ? <Missing>Not set</Missing> : <span style={{ ...TYPE.figure, fontWeight: 600 }}>{formatCurrency(listing.listPrice)}</span>}</Fact>
      {listing.originalPrice !== undefined && listing.originalPrice !== listing.listPrice && <Fact label="First listed for">{formatCurrency(listing.originalPrice)}</Fact>}
      {listing.soldPrice !== undefined && <Fact label="Sold for">{formatCurrency(listing.soldPrice)}</Fact>}
      <Fact label="Client">
        {client ? <TextAction className="min-h-[44px] max-w-full text-left break-words" onClick={() => onOpenClient(client.id)}>{client.name}</TextAction> : <Missing>{listing.clientId === null ? "None chosen" : missingClient(scope)}</Missing>}
      </Fact>
      <Fact label="Agent">{listing.agent || <Missing>Not entered</Missing>}</Fact>
      {dates.length === 0 ? <Fact label="Dates"><Missing>None entered</Missing></Fact> : dates.map((key) => <Fact key={key} label={LISTING_DATES[key]}>{dayText(listing[key] ?? "")}</Fact>)}
      {listing.endedOn !== undefined && <Fact label="Ended on">{dayText(listing.endedOn)}</Fact>}
      {listing.notes && <div className="sm:col-span-2 lg:col-span-3 no-print"><Fact label="Notes, for your agency only"><span className="whitespace-pre-line">{listing.notes}</span></Fact></div>}
    </dl>
  );
}

function OpenAnalysis({ propertyId, record, onNavigate }: { propertyId: string; record: PropertyRecord | null } & Pick<PanelProps, "onNavigate">) {
  const { openRecord } = useWorkspace();
  const isSample = isSampleId(propertyId);
  if (isSample && propertyId !== ANALYZABLE_SAMPLE_ID) return <p style={MUTED}>This sample property has no analysis to open. The one at 18 Sample Lane does.</p>;
  if (record === null) return null;
  const open = () => {
    if (isSample) openRecord(null);
    else if (!record.isActive) openRecord(propertyId);
    onNavigate("overview");
  };
  return <SecondaryButton size="md" onClick={open}>Open the analysis</SecondaryButton>;
}

/** The valuation made for this listing, or the way to start one. */
function ValuationCard({ listing, onNavigate }: { listing: Listing } & Pick<PanelProps, "onNavigate">) {
  const { valuations, setChosenValuationId, requestValuation } = useAgency();
  const valuation = valuationToOpen(valuations, listing);
  const open = () => {
    if (valuation === null) requestValuation({ clientId: listing.clientId, propertyId: listing.propertyId });
    else setChosenValuationId(valuation.id);
    onNavigate("valuations");
  };
  return (
    <Card
      title="Valuation" titleId="listing-valuation-title"
      description={valuation === null ? "Work out a value range from comparable sales, with adjustments, before you set the price." : `${progressText(valuation)}. ${rangeText(valuation)}.`}
      action={<div className="no-print"><SecondaryButton size="md" onClick={open}>{valuation === null ? "Start a valuation" : "Open the valuation"}</SecondaryButton></div>}
    />
  );
}

interface ListingDetailProps extends Pick<PanelProps, "onNavigate"> {
  listing: Listing;
  desk: ListingDesk;
  headingRef: RefObject<HTMLHeadingElement | null>;
  today: string;
  onRemoved: () => void;
}

export default function ListingDetail({ listing, desk, headingRef, today, onNavigate, onRemoved }: ListingDetailProps) {
  const { isSample, valuations, setChosenId, setChosenListingId } = useAgency();
  const presented = valuationForListing(valuations, listing);
  const { records, recordOf } = useAgencyProperties();
  const { isLoading, isAccountUnavailable } = useWorkspace();
  const draftName = draftKey("listing", listing.id);
  const shelf = useDraftShelf();
  // Open again where something was typed and not saved.
  const [mode, setMode] = useState<"view" | "edit" | "remove">(() => (shelf.find(draftName) === null ? "view" : "edit"));
  const record = recordOf(listing.propertyId);
  const canBeElsewhere = useCanBeElsewhere();
  const partsRef = useRef<HTMLDivElement>(null);
  const [showing, setShowing] = useState<ShowingRequest | null>(null);
  const market = useListingMarket(listing, record);
  const title = record?.title ?? missingTitle(listing.propertyId, { isLoading, isAccountUnavailable }, canBeElsewhere);
  // Kept in an account that did not answer, which is not the same as gone.
  const isNotLoaded = isAccountUnavailable && !isLocalId(listing.propertyId);
  const onPatch: PatchListing = (change, message) => desk.patch(listing.id, change, message);
  const close = () => {
    setMode("view");
    headingRef.current?.focus();
  };

  const isEarly = isBeforeSigning(listing);
  const selling = (
    <>
      <PriceReviewNote listing={listing} market={market} presented={presented} today={today} onPatch={onPatch} onEdit={() => setMode("edit")} />
      <BuyerActivityCard key={`activity-${listing.id}`} listing={listing} today={today} onPatch={onPatch} showing={showing} onShowingTaken={() => setShowing(null)} />
      {!isEarly && <MatchingBuyers listing={listing} record={record} onNavigate={onNavigate} onAddShowing={(clientId) => setShowing({ clientId })} />}
      <SellerUpdateCard key={`update-${listing.id}`} listing={listing} today={today} onPatch={onPatch} />
      <CompetingHomes listing={listing} record={record} today={today} onNavigate={onNavigate} />
      <SimilarSales listing={listing} record={record} today={today} onNavigate={onNavigate} />
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 ref={headingRef} tabIndex={-1} className="break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {[record?.locality, stageText(listing)].filter(Boolean).join(", ")}
            {isSample && <DataTag kind="Sample data" />}
          </p>
          <WorkPerson key={listing.id} kind="listing" id={listing.id} clientName={desk.clients.find((client) => client.id === listing.clientId)?.name} />
        </div>
        {mode === "view" && (
          <div className="no-print flex flex-wrap items-center gap-x-4 gap-y-2">
            <SecondaryButton size="md" onClick={() => setMode("edit")}>Edit details</SecondaryButton>
            <TextAction className="min-h-[44px]" onClick={() => setMode("remove")}>Remove</TextAction>
          </div>
        )}
      </header>
      {mode === "edit" ? (
        <Card title="Edit the listing" titleId="edit-listing-title">
          <ListingForm
            draftName={draftName}
            listings={desk.listings}
            listing={listing}
            records={records}
            clients={desk.clients}
            defaultAgent=""
            canAddProperty={!isSample}
            today={today}
            onCancel={close}
            onSave={(draft, opened, isCleared) => {
              const problem = desk.save(listing.id, opened, draft, isCleared);
              if (problem === null) {
                // A comparable that was half typed belongs to the old property too.
                if (isCleared) shelf.forget(draftKey("comparable", listing.id));
                close();
              }
              return problem;
            }}
          />
        </Card>
      ) : (
        <div ref={partsRef} className="flex flex-col gap-5">
          {mode === "remove" && (
            <RemoveQuestion
              subject={`the listing for ${title}`}
              goes="Its next task, dates, prices, costs, comparables, inquiries, showings, offers, seller updates and notes are removed."
              stays="The property and the client stay."
              isSample={isSample}
              onRemove={(isWithoutCopy) => {
                const removal = desk.remove(listing, isWithoutCopy);
                if (removal === "refused") close();
                else if (removal !== "noRoom") onRemoved();
                return removal;
              }}
              onCancel={close}
            />
          )}
          {record === null && !isLoading && isNotLoaded && <Notice tone="warning" title="The property of this listing could not be loaded">The properties in your account did not answer. The listing itself is still here. Reload the page to try again.</Notice>}
          {record === null && !isLoading && !isNotLoaded && <Notice tone="warning" title={canBeElsewhere ? "The property of this listing is not available" : "The property of this listing is no longer saved"}>Choose it again, or another one, under Edit details. Everything else about the listing is still here.</Notice>}
          <OnThisPage rootRef={partsRef} />
          <Card title="Listing" titleId="listing-facts-title" action={<div className="no-print"><OpenAnalysis propertyId={listing.propertyId} record={record} onNavigate={onNavigate} /></div>}>
            <div className="flex flex-col gap-5">
              <StageControl listing={listing} listings={desk.listings} today={today} onPatch={onPatch} />
              <NextTask listing={listing} today={today} onPatch={onPatch} onEdit={() => setMode("edit")} />
              <Facts listing={listing} client={desk.clients.find((client) => client.id === listing.clientId) ?? null} onOpenClient={(id) => { setChosenId(id); onNavigate("clients"); }} />
            </div>
          </Card>
          <AssistantShortcuts className="" propertyId={listing.propertyId} listing={listing} onNavigate={onNavigate} />
          <AppointmentPrep key={`prep-${listing.id}`} listing={listing} record={record} today={today} onNavigate={onNavigate} onEdit={() => setMode("edit")} />
          {!isEarly && selling}
          <ValuationCard listing={listing} onNavigate={onNavigate} />
          <HomeHistory key={`history-${listing.id}`} listing={listing} record={record} />
          {isEarly && selling}
          <PricingStrategy listing={listing} record={record} market={market} onPatch={onPatch} />
          <NetSheetPanel listing={listing} onPatch={onPatch} />
          <SellerAdvice listingId={listing.id} propertyId={listing.propertyId} record={record} onNavigate={onNavigate} />
          <ListingComparables listing={listing} record={record} market={market} onPatch={onPatch} />
          <Card title="Listing presentation" titleId="listing-presentation-title" description={presented === null ? `${PRESENTATION[listing.presentation]} It takes its prices, net sheet and comparables from this page.` : `${presentationText(presented.status)}. It is made from the valuation of this property.`}>
            <PrimaryButton onClick={() => { setChosenListingId(listing.id); onNavigate("presentation"); }}>Open the listing presentation</PrimaryButton>
          </Card>
        </div>
      )}
    </div>
  );
}
