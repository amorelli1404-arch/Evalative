"use client";

/**
 * components/dashboard/presentation/PresentationView.tsx
 *
 * Reports -> Listing presentation: the document an agent takes to a seller,
 * as it will print, beside the listing it is for. It shows what the listing
 * holds; prices, costs and comparables are changed on the listing itself.
 */

import { useCallback, useState } from "react";
import { PRESENTATION_TITLE } from "../../../lib/listingPresentation";
import { sortListings, type Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { sortValuations, updateValuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card, Notice, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import styles from "../reportStudio.module.css";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { SHADOW, SPACE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import PresentationPaper, { PresentationPrintLayer } from "./PresentationPaper";
import PresentationSettings, { ListingSelect, type ListingOption } from "./PresentationSettings";
import { openListing, usePresentation, type PresentationState } from "./usePresentation";

interface StudioProps {
  listing: Listing;
  record: PropertyRecord;
  options: readonly ListingOption[];
  onChoose: (id: string) => void;
  onOpenListing: () => void;
  onOpenSettings: () => void;
}

/** What the agent should know before printing, above the paper. */
function StudioNotices({ state, isPending, onOpenSettings }: { state: PresentationState; isPending: boolean; onOpenSettings: () => void }) {
  const { missingIdentity, hasFailed, hasAreaFailed, retry } = state;
  return (
    <>
      {hasFailed && (
        <div className="no-print">
          <ErrorState message="The comparables for this property could not be loaded." onRetry={retry}>
            The report below only has what you entered on the listing.
          </ErrorState>
        </div>
      )}
      {hasAreaFailed && (
        <Notice tone="warning" role="status" title="Some market figures could not be loaded" className="no-print" actions={<SecondaryButton onClick={retry}>Try again</SecondaryButton>}>
          The market summary leaves them out.
        </Notice>
      )}
      {isPending && (
        <Notice role="status" title="This property is still being looked up" className="no-print">Comparables and market figures appear here when the lookup is done.</Notice>
      )}
      {missingIdentity.length > 0 && (
        <Notice tone="warning" title={`Your ${missingIdentity.join(" and ")} ${missingIdentity.length > 1 ? "are" : "is"} not on this report`} className="no-print" actions={<SecondaryButton onClick={onOpenSettings}>Add it in Settings</SecondaryButton>}>
          The report prints without {missingIdentity.length > 1 ? "them" : "it"}.
        </Notice>
      )}
    </>
  );
}

function Studio({ listing, record, options, onChoose, onOpenListing, onOpenSettings }: StudioProps) {
  const state = usePresentation(listing, record);
  const { report, isLoading, isLoadingArea, refreshDate } = state;
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  const waitingFor = isLoading ? "Loading the comparables. You can print when they are in." : isLoadingArea ? "Loading the market figures. You can print when they are in." : null;
  const print = () => {
    refreshDate();
    setIsPrinting(true);
  };

  return (
    <div className={styles.studio}>
      <PresentationSettings
        listing={listing}
        options={options}
        onChoose={onChoose}
        gaps={isLoading ? null : report.gaps}
        isSample={report.isSample}
        waitingFor={waitingFor}
        onPrint={print}
        onOpenListing={onOpenListing}
      />
      <div className={`min-w-0 ${SPACE.block} ${styles.preview}`}>
        <StudioNotices state={state} isPending={record.status === "pending"} onOpenSettings={onOpenSettings} />
        {isLoading ? <LoadingState label="Loading comparables" lines={6} /> : (
          <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>
        )}
      </div>
      {isPrinting && <PresentationPrintLayer report={report} onDone={finishPrinting} />}
    </div>
  );
}

/** A listing whose property was removed from the workspace: there is nothing to present. */
function MissingProperty({ listing, options, onChoose, onOpenListing }: Pick<StudioProps, "listing" | "options" | "onChoose" | "onOpenListing">) {
  return (
    <div className={`max-w-2xl ${SPACE.block}`}>
      <ListingSelect options={options} value={listing.id} onChange={onChoose} />
      <Notice tone="warning" role="status" title="This listing's property could not be found" actions={<SecondaryButton onClick={onOpenListing}>Open the listing</SecondaryButton>}>
        It may have been removed from your properties. Choose the property again on the listing, or pick another listing.
      </Notice>
    </div>
  );
}

function Presentation({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { listings, clients, isReady, chosenListingId, setChosenListingId } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { isLoading: isLoadingProperties } = useWorkspace();
  if (!isReady) return <LoadingState label="Loading your listings" />;
  const listing = openListing(listings, chosenListingId);
  if (listing === null) {
    return (
      <EmptyState title="No listing to present yet" action={<PrimaryButton onClick={() => onNavigate("listings")}>Go to the pipeline</PrimaryButton>}>
        Add a listing with its property, prices and costs. Its presentation is put together here.
      </EmptyState>
    );
  }
  const record = recordOf(listing.propertyId);
  if (record === null && isLoadingProperties) return <LoadingState label="Loading your properties" />;

  const options = sortListings(listings).map((entry) => {
    const client = clients.find((person) => person.id === entry.clientId);
    return { id: entry.id, label: [recordOf(entry.propertyId)?.title ?? "Property not found", client?.name ?? ""].filter((part) => part !== "").join(", ") };
  });
  const onOpenListing = () => {
    setChosenListingId(listing.id);
    onNavigate("listings");
  };
  if (record === null) return <MissingProperty listing={listing} options={options} onChoose={setChosenListingId} onOpenListing={onOpenListing} />;
  return <Studio listing={listing} record={record} options={options} onChoose={setChosenListingId} onOpenListing={onOpenListing} onOpenSettings={() => onNavigate("profile")} />;
}

/** The presentations made from an approved valuation, which are kept with it. */
function FromValuations({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { valuations, isSample, updateValuations, setChosenValuationId } = useAgency();
  const approved = sortValuations(valuations).filter(({ approvedOn }) => approvedOn !== null);
  if (approved.length === 0) return null;
  // The paper is on the last step, wherever the agent left the valuation.
  const open = (id: string) => {
    updateValuations((list) => updateValuation(list, id, () => ({ step: "approval" }), new Date()));
    setChosenValuationId(id);
    onNavigate("valuations");
  };
  return (
    <div className="no-print mb-5">
      <Card title="From approved valuations" titleId="from-valuations-title" tag={isSample ? "Sample data" : undefined}>
        <ul className="flex flex-wrap gap-x-8">
          {approved.map(({ id, property, approvedOn }) => (
            <li key={id} className="min-w-0"><TextAction className="min-h-[44px] max-w-full text-left break-words" onClick={() => open(id)}>{property.address}, approved {dayText(approvedOn ?? "")}</TextAction></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export default function PresentationView({ onNavigate }: PanelProps) {
  return (
    <div>
      <SectionHeader
        level="view"
        title={PRESENTATION_TITLE}
        description="Comparables, pricing and estimated net proceeds in one report for your client. It shows the listing as it stands now."
      />
      <FromValuations onNavigate={onNavigate} />
      <Presentation onNavigate={onNavigate} />
    </div>
  );
}
