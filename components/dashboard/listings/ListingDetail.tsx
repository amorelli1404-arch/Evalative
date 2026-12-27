"use client";

/**
 * components/dashboard/listings/ListingDetail.tsx
 *
 * One listing: its facts and stage, then the tools in the order an agent
 * uses them: valuation, price review, pricing strategy, net sheet, seller advice,
 * comparables and the presentation. Changing or removing the listing happens in place.
 */

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Client } from "../../../lib/clients";
import { LISTING_DATES, LISTING_DATE_KEYS, LISTING_STAGES, type Listing } from "../../../lib/listings";
import { isLocalId } from "../../../lib/localPortfolio";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { ANALYZABLE_SAMPLE_ID, isSampleId } from "../../../lib/sampleAgency";
import { valuationOfProperty } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useListingMarket } from "../agency/useListingMarket";
import { Card, Notice, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, formatCurrency } from "../ui";
import { progressText, rangeText } from "../valuations/ValuationList";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import ListingComparables from "./ListingComparables";
import ListingForm from "./ListingForm";
import { dayText, missingTitle } from "./listingText";
import NetSheetPanel from "./NetSheetPanel";
import NextTask from "./NextTask";
import PriceReviewNote from "./PriceReviewNote";
import PricingStrategy from "./PricingStrategy";
import SellerAdvice from "./SellerAdvice";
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
  const dates = LISTING_DATE_KEYS.filter((key) => listing[key] !== null);
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
      <Fact label="List price">{listing.listPrice === null ? <Missing>Not set</Missing> : <span style={{ ...TYPE.figure, fontWeight: 600 }}>{formatCurrency(listing.listPrice)}</span>}</Fact>
      <Fact label="Client">
        {client ? <TextAction className="min-h-[44px] max-w-full text-left break-words" onClick={() => onOpenClient(client.id)}>{client.name}</TextAction> : <Missing>{listing.clientId === null ? "None chosen" : "No longer in your list"}</Missing>}
      </Fact>
      <Fact label="Agent">{listing.agent || <Missing>Not entered</Missing>}</Fact>
      {dates.length === 0 ? <Fact label="Dates"><Missing>None entered</Missing></Fact> : dates.map((key) => <Fact key={key} label={LISTING_DATES[key]}>{dayText(listing[key] ?? "")}</Fact>)}
      {listing.notes && <div className="sm:col-span-2 lg:col-span-3 no-print"><Fact label="Notes, for your agency only"><span className="whitespace-pre-line">{listing.notes}</span></Fact></div>}
    </dl>
  );
}

/** Asks before a listing goes, and says what stays. */
function RemoveListing({ title, onConfirm, onCancel }: { title: string; onConfirm: () => void; onCancel: () => void }) {
  const textId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { keepRef.current?.focus(); }, []);
  return (
    <div role="group" aria-label={`Remove the listing for ${title}`} aria-describedby={textId}>
      <Notice
        tone="negative"
        title={`Remove the listing for ${title}?`}
        actions={
          <>
            <button type="button" className="ws-secondary px-3.5 min-h-[44px]" onClick={onConfirm}><span style={{ color: COLORS.clay }}>Yes, remove</span></button>
            <button ref={keepRef} type="button" className="ws-secondary px-3.5 min-h-[44px]" onClick={onCancel}>Keep</button>
          </>
        }
      >
        <p id={textId}>Its next task, dates, prices, costs, comparables and notes are deleted. This cannot be undone. The property and the client stay.</p>
      </Notice>
    </div>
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

/** The valuation of the listing's property, or the way to start one. */
function ValuationCard({ listing, onNavigate }: { listing: Listing } & Pick<PanelProps, "onNavigate">) {
  const { valuations, setChosenValuationId, requestValuation } = useAgency();
  const valuation = valuationOfProperty(valuations, listing.propertyId);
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
  headingRef: RefObject<HTMLHeadingElement>;
  today: string;
  onRemoved: () => void;
}

export default function ListingDetail({ listing, desk, headingRef, today, onNavigate, onRemoved }: ListingDetailProps) {
  const { isSample, setChosenId, setChosenListingId } = useAgency();
  const { records, recordOf } = useAgencyProperties();
  const { isLoading, isAccountUnavailable } = useWorkspace();
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
  const record = recordOf(listing.propertyId);
  const market = useListingMarket(listing, record);
  const title = record?.title ?? missingTitle(listing.propertyId, { isLoading, isAccountUnavailable });
  // Kept in an account that did not answer, which is not the same as gone.
  const isNotLoaded = isAccountUnavailable && !isLocalId(listing.propertyId);
  const onPatch: PatchListing = (change, message) => desk.patch(listing.id, change, message);
  const close = () => {
    setMode("view");
    headingRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 ref={headingRef} tabIndex={-1} className="break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {[record?.locality, LISTING_STAGES[listing.stage]].filter(Boolean).join(", ")}
            {isSample && <DataTag kind="Sample data" />}
          </p>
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
            listings={desk.listings}
            listing={listing}
            records={records}
            clients={desk.clients}
            defaultAgent=""
            canAddProperty={!isSample}
            today={today}
            onCancel={close}
            onSave={(draft, opened) => {
              const problem = desk.save(listing.id, opened, draft);
              if (problem === null) close();
              return problem;
            }}
          />
        </Card>
      ) : (
        <>
          {mode === "remove" && <RemoveListing title={title} onConfirm={() => { if (desk.remove(listing)) onRemoved(); else close(); }} onCancel={close} />}
          {record === null && !isLoading && isNotLoaded && <Notice tone="warning" title="The property of this listing could not be loaded">The properties in your account did not answer. The listing itself is still here. Reload the page to try again.</Notice>}
          {record === null && !isLoading && !isNotLoaded && <Notice tone="warning" title="The property of this listing is no longer saved">Choose another one under Edit details. Everything else about the listing is still here.</Notice>}
          <Card title="Listing" titleId="listing-facts-title" action={<div className="no-print"><OpenAnalysis propertyId={listing.propertyId} record={record} onNavigate={onNavigate} /></div>}>
            <div className="flex flex-col gap-5">
              <StageControl listing={listing} listings={desk.listings} today={today} onPatch={onPatch} />
              <NextTask listing={listing} today={today} onPatch={onPatch} onEdit={() => setMode("edit")} />
              <Facts listing={listing} client={desk.clients.find((client) => client.id === listing.clientId) ?? null} onOpenClient={(id) => { setChosenId(id); onNavigate("clients"); }} />
            </div>
          </Card>
          <ValuationCard listing={listing} onNavigate={onNavigate} />
          <PriceReviewNote listing={listing} market={market} today={today} onPatch={onPatch} onEdit={() => setMode("edit")} />
          <PricingStrategy listing={listing} record={record} market={market} onPatch={onPatch} />
          <NetSheetPanel listing={listing} onPatch={onPatch} />
          <SellerAdvice listingId={listing.id} propertyId={listing.propertyId} record={record} onNavigate={onNavigate} />
          <ListingComparables listing={listing} record={record} market={market} onPatch={onPatch} />
          <Card title="Listing presentation" titleId="listing-presentation-title" description={`${PRESENTATION[listing.presentation]} It takes its prices, net sheet and comparables from this page.`}>
            <PrimaryButton onClick={() => { setChosenListingId(listing.id); onNavigate("presentation"); }}>Open the listing presentation</PrimaryButton>
          </Card>
        </>
      )}
    </div>
  );
}
