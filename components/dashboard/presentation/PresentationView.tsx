"use client";

/**
 * components/dashboard/presentation/PresentationView.tsx
 *
 * Reports -> Listing presentation: the document an agent takes to a seller,
 * as it will print, beside the listing it is for. A property that has been
 * valued is presented from its valuation, so the figures are the approved
 * ones (ValuationStudioPaper.tsx). Without a valuation the paper shows what
 * the listing itself holds, and says so to the agent.
 */

import { useCallback, useMemo, useState } from "react";
import { PRESENTATION_TITLE } from "../../../lib/listingPresentation";
import { sortListings, type Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { presentedValuation, valuationForListing, valuationToOpen } from "../../../lib/presentedValuation";
import { sortValuations, updateValuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card, Notice, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import styles from "../reportStudio.module.css";
import { EmptyState, ErrorState, LoadingState } from "../states";
import { SHADOW, SPACE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import PresentationPaper, { PresentationPrintLayer } from "./PresentationPaper";
import PresentationSettings, { ListingSelect, type ListingOption } from "./PresentationSettings";
import { openListing, usePresentation, type PresentationState } from "./usePresentation";
import { presentationText } from "./ValuationPaper";
import ValuationStudioPaper from "./ValuationStudioPaper";

interface StudioProps {
  listing: Listing;
  record: PropertyRecord;
  options: readonly ListingOption[];
  onChoose: (id: string) => void;
  onOpenListing: () => void;
  onOpenSettings: () => void;
  onStartValuation: () => void;
}

/** What the agent should know before printing, above the paper. */
function StudioNotices({ state, isPending, onOpenSettings, onStartValuation }: { state: PresentationState; isPending: boolean; onOpenSettings: () => void; onStartValuation: () => void }) {
  const { missingIdentity, hasFailed, hasAreaFailed, retry } = state;
  return (
    <>
      <Notice title="Not from a valuation" className="no-print" actions={<SecondaryButton size="md" onClick={onStartValuation}>Go to the valuation</SecondaryButton>}>
        These are the listing&apos;s own prices and comparables, without adjustments or a value range. Value the property, and its presentation shows the approved figures.
      </Notice>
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

function Studio({ listing, record, options, onChoose, onOpenListing, onOpenSettings, onStartValuation }: StudioProps) {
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
        <StudioNotices state={state} isPending={record.status === "pending"} onOpenSettings={onOpenSettings} onStartValuation={onStartValuation} />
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

/** Opens a valuation on its last step, where it is approved, wherever the agent left it. */
function useOpenValuation(onNavigate: PanelProps["onNavigate"]): (id: string) => void {
  const { updateValuations, setChosenValuationId } = useAgency();
  return (id) => {
    updateValuations((list) => updateValuation(list, id, () => ({ step: "approval" }), new Date()));
    setChosenValuationId(id);
    onNavigate("valuations");
  };
}

function Presentation({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { listings, clients, valuations, isReady, isSample, chosenListingId, setChosenListingId, setChosenValuationId, requestValuation } = useAgency();
  const openValuation = useOpenValuation(onNavigate);
  const listing = isReady ? openListing(listings, chosenListingId) : null;
  const presented = useMemo(() => (listing === null ? null : valuationForListing(valuations, listing)), [valuations, listing]);
  const { recordOf } = useAgencyProperties();
  const { isLoading: isLoadingProperties } = useWorkspace();
  if (!isReady) return <LoadingState label="Loading your listings" />;
  if (listing === null) {
    return (
      <EmptyState title="No listing to present yet" action={<PrimaryButton onClick={() => onNavigate("listings")}>Go to the pipeline</PrimaryButton>}>
        Add a listing with its property, prices and costs. Its presentation is put together here.
      </EmptyState>
    );
  }
  const record = recordOf(listing.propertyId);
  if (presented === null && record === null && isLoadingProperties) return <LoadingState label="Loading your properties" />;

  const options = sortListings(listings).map((entry) => {
    const client = clients.find((person) => person.id === entry.clientId);
    return { id: entry.id, label: [recordOf(entry.propertyId)?.title ?? "Property not found", client?.name ?? ""].filter((part) => part !== "").join(", ") };
  });
  if (presented !== null) {
    return (
      <ValuationStudioPaper
        listing={listing} presented={presented} isSample={isSample} options={options} onChoose={setChosenListingId}
        onOpenValuation={() => openValuation(presented.valuation.id)} onOpenSettings={() => onNavigate("profile")}
      />
    );
  }
  const onOpenListing = () => {
    setChosenListingId(listing.id);
    onNavigate("listings");
  };
  // One that was started and has no value range yet is gone on with, not started twice.
  const onStartValuation = () => {
    const started = valuationToOpen(valuations, listing);
    if (started === null) requestValuation({ clientId: listing.clientId, propertyId: listing.propertyId });
    else setChosenValuationId(started.id);
    onNavigate("valuations");
  };
  if (record === null) return <MissingProperty listing={listing} options={options} onChoose={setChosenListingId} onOpenListing={onOpenListing} />;
  return <Studio listing={listing} record={record} options={options} onChoose={setChosenListingId} onOpenListing={onOpenListing} onOpenSettings={() => onNavigate("profile")} onStartValuation={onStartValuation} />;
}

/** Every valuation that was approved once: its presentation is kept with it, also without a listing. */
function FromValuations({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { valuations, isSample } = useAgency();
  const open = useOpenValuation(onNavigate);
  const approved = sortValuations(valuations).map(presentedValuation).filter(({ status }) => status.kind !== "draft");
  if (approved.length === 0) return null;
  return (
    <div className="no-print mb-5">
      <Card title="From approved valuations" titleId="from-valuations-title" tag={isSample ? "Sample data" : undefined}>
        <ul className="flex flex-wrap gap-x-8">
          {approved.map(({ valuation: { id, property }, status }) => (
            <li key={id} className="min-w-0"><TextAction className="min-h-[44px] max-w-full text-left break-words" onClick={() => open(id)}>{property.address}. {presentationText(status)}</TextAction></li>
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
        description="The value range, your recommended list price and what your client keeps, in one report to hand over."
      />
      <FromValuations onNavigate={onNavigate} />
      <Presentation onNavigate={onNavigate} />
    </div>
  );
}
