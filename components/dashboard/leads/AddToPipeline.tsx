"use client";

/**
 * components/dashboard/leads/AddToPipeline.tsx
 *
 * Makes a listing from a lead, in the first stage, for its client. A property
 * that is saved for that address already is used again and named first, so
 * the agent can see which one it is. Once it is done, it leads to the listing.
 */

import { useState } from "react";
import type { Lead } from "../../../lib/api/leads";
import { homeOfAddress, propertiesAt } from "../../../lib/leads";
import { LISTING_STAGES, listingOfProperty, stageText, type Listing } from "../../../lib/listings";
import { MAX_NAME_LENGTH } from "../../../lib/localPortfolio";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { SecondaryButton } from "../cards";
import { SelectField, TextField } from "../personal/fields";
import { ErrorState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import type { RunLeadChange } from "./useLeadDesk";
import { useAddToPipeline, type LeadRecords } from "./useLeadRecords";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const MAX_ADDRESS_LENGTH = 200;
const ANOTHER = "another";

const recordLabel = ({ title, locality }: PropertyRecord): string => [title, locality].filter(Boolean).join(", ");

function whatHappens(property: PropertyRecord | null, listing: Listing | null, clientName: string | null): string {
  const client = clientName === null ? "without a client" : `for ${clientName}`;
  if (property === null) return `This saves the property and adds a listing ${client}, in the stage ${LISTING_STAGES.lead}.`;
  if (listing !== null) return `You already have a listing for ${recordLabel(property)}. The lead is linked to it, and nothing is made twice.`;
  return `${recordLabel(property)} is already saved. This adds a listing for it ${client}, in the stage ${LISTING_STAGES.lead}. If it is another home, add its city or ZIP code.`;
}

interface AddToPipelineProps {
  lead: Lead;
  records: LeadRecords;
  run: RunLeadChange;
  onDone: (text: string) => void;
}

function AddForm({ lead, records, run, onDone }: AddToPipelineProps) {
  const { listings } = useAgency();
  const { ownRecords } = useAgencyProperties();
  const add = useAddToPipeline(lead, records.client, run);
  const [address, setAddress] = useState(lead.property_address ?? "");
  const [chosen, setChosen] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<{ field: "address" | "property" | null; text: string } | null>(null);
  const home = homeOfAddress(address, address === lead.property_address ? lead.zip : null);
  const matches = propertiesAt(ownRecords, home);
  // One match is used and named. Between several, the agent says which.
  const property = matches.length === 1 ? matches[0] : matches.find(({ id }) => id === chosen) ?? null;
  const isUndecided = matches.length > 1 && property === null && chosen !== ANOTHER;

  const submit = async () => {
    if (home.title === "") return setError({ field: "address", text: "Enter the address of the property." });
    if (isUndecided) return setError({ field: "property", text: "Choose which property it is." });
    if (property === null && home.title.length > MAX_NAME_LENGTH) return setError({ field: "address", text: "This street is too long to save. Shorten it, such as Blvd for Boulevard and Apt for Apartment." });
    setError(null);
    setIsBusy(true);
    const problem = await add(home, property?.id ?? null);
    setIsBusy(false);
    if (problem !== null) return setError({ field: null, text: problem });
    return onDone("The lead is in your pipeline.");
  };

  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (!isBusy) void submit(); }} className="flex flex-col gap-4">
      <TextField label="Property address" value={address} onChange={(value) => { setAddress(value); setChosen(""); setError(null); }} maxLength={MAX_ADDRESS_LENGTH} hint="Street, city, state and ZIP code." error={error?.field === "address" ? error.text : undefined} isErrorAlert />
      {matches.length > 1 && (
        <SelectField label="Several saved properties have this address" value={chosen} onChange={(value) => { setChosen(value); setError(null); }} emptyLabel="Choose the property" options={[...matches.map((record) => ({ value: record.id, label: recordLabel(record) })), { value: ANOTHER, label: "Another one: save it as new" }]} error={error?.field === "property" ? error.text : undefined} />
      )}
      {home.title !== "" && !isUndecided && <p style={BODY}>{whatHappens(property, listingOfProperty(listings, property?.id ?? null), records.client?.name ?? null)}</p>}
      {error?.field === null && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{error.text}</p>}
      <div><SecondaryButton type="submit" size="md" isBusy={isBusy}>{isBusy ? "Adding…" : "Add to Pipeline"}</SecondaryButton></div>
    </form>
  );
}

/** What the lead became. It is offered once: a listing deleted since is said, not made again. */
function InPipeline({ records, onOpenListing }: { records: LeadRecords; onOpenListing: (listingId: string) => void }) {
  const { recordOf } = useAgencyProperties();
  const { listing, listingState } = records;
  if (listing !== null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p style={{ ...TYPE.body, color: COLORS.ink }}>{recordOf(listing.propertyId)?.title ?? "A listing"}, stage: {stageText(listing)}</p>
        <SecondaryButton size="md" onClick={() => onOpenListing(listing.id)}>Open the listing</SecondaryButton>
      </div>
    );
  }
  if (listingState === "checking") return <LoadingState label="Loading the listing" lines={1} />;
  return <p style={BODY}>{listingState === "gone" ? "The listing made from this lead has been deleted. For 30 days you can bring it back under Listings, in Recently deleted." : "The listing made from this lead could not be loaded. Open the lead again in a moment."}</p>;
}

export default function AddToPipeline({ onOpenListing, ...props }: AddToPipelineProps & { onOpenListing: (listingId: string) => void }) {
  const { isLoading, isAccountUnavailable, refresh } = useWorkspace();
  const { isSample } = useAgency();
  if (props.lead.listing_key !== null) return <InPipeline records={props.records} onOpenListing={onOpenListing} />;
  // A listing made here would be the visitor's own, and put the whole sample away.
  if (isSample) return <p style={BODY}>In your own dashboard, you add the lead to your pipeline here.</p>;
  // Without the full list of properties, or the client, one could be saved twice or filed under nobody.
  if (isLoading || props.records.clientState === "checking") return <LoadingState label="Loading your properties" lines={2} />;
  if (isAccountUnavailable) return <ErrorState message="Your saved properties could not be loaded." onRetry={() => void refresh()}>Without them, this property could be saved twice.</ErrorState>;
  return <AddForm {...props} />;
}
