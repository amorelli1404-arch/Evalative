"use client";

/**
 * components/dashboard/MyProperties.tsx
 *
 * All properties: every property saved for the agency's clients, which one
 * the workspace is analyzing, the box where another is looked up or typed in,
 * and the account's portfolio totals. Without the account service nothing can
 * be looked up, so the typed-in form is the box (addhome/ByHand). Only real
 * saved properties are listed in PropertyCollection; the made-up ones of the
 * demo have a table of their own, labelled.
 */

import { buildPropertyList, canAddProperty } from "../../lib/propertyList";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import AccountNotice from "./AccountNotice";
import { useConnectedProperty } from "./AssumptionsContext";
import { Card } from "./cards";
import { useRef, useState } from "react";
import AddedHome from "./addhome/AddedHome";
import ByHand from "./addhome/ByHand";
import HomeFound from "./addhome/HomeFound";
import HomeNumbers from "./addhome/HomeNumbers";
import SampleProperties from "./addhome/SampleProperties";
import { useAgency } from "./agency/AgencyProvider";
import PeopleFilter from "./agency/PeopleFilter";
import { usePeopleChoice } from "./agency/usePeopleChoice";
import Fold from "./Fold";
import ConnectPropertyCard from "./ConnectPropertyCard";
import PortfolioManager from "./PortfolioManager";
import PropertyFactsEditor from "./PropertyFactsEditor";
import PropertyManagement from "./PropertyManagement";
import { useWhoseWork } from "./agency/useWorkScope";
import SavedProperties from "./SavedProperties";
import PropertyCollection from "./PropertyCollection";
import type { OpenRecord } from "./PropertyCards";
import { Skeleton } from "./states";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, TextAction } from "./ui";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";
import { usePortfolioSource, usePropertiesSource } from "./usePropertyData";
import type { PanelProps } from "./PremiumDashboard";

export default function MyProperties(props: PanelProps) {
  const connectedProperty = useConnectedProperty();
  const workspace = useWorkspace();
  const open = useOpenProperty();
  const { isSample } = useAgency();
  const whoseWork = useWhoseWork();
  const { name: choiceName, isYours } = usePeopleChoice();
  const properties = usePropertiesSource();
  const portfolio = usePortfolioSource();

  const saved = properties.liveProperties ?? [];
  const rows = buildPropertyList({
    properties: saved,
    portfolio: portfolio.source === "live" ? portfolio.data : null,
    activePropertyId: connectedProperty.propertyId,
  });
  const adding = canAddProperty({ rows, isConnecting: connectedProperty.isConnecting });
  const { accountStatus, canConnect, records, isLoading } = workspace;
  // With none of the account's properties to show, the notice itself offers the sample; the sample agency's table does too.
  const isSampleOffered = isSample || accountStatus === "signedOut" || accountStatus === "failed";

  const openProperty = connectedProperty.property;
  const syncedFacts = {
    propertyType: openProperty?.property_type,
    bedrooms: openProperty?.bedrooms,
    bathrooms: openProperty?.bathrooms,
    yearBuilt: openProperty?.year_built,
  };

  const isFound = openProperty?.data_sync_status === "synced";
  // A failed lookup is corrected in the address form above, which is where it was typed.
  const isJustAdded = isFound && connectedProperty.addedId === openProperty.id;
  const [addedNotice, setAddedNotice] = useState("");
  const addedNoticeRef = useRef<HTMLParagraphElement>(null);
  const closeAdded = (message: string) => {
    setAddedNotice(message);
    window.requestAnimationFrame(() => addedNoticeRef.current?.focus());
  };

  const openRecord: OpenRecord = (record, view) => {
    workspace.openRecord(record.id);
    props.onNavigate(view);
  };
  const analyzeTyped = (propertyId: string) => {
    workspace.openRecord(propertyId);
    props.onNavigate("overview");
  };
  const openSample = () => {
    workspace.openRecord(null);
    props.onNavigate("overview");
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="my-properties-title" className="flex flex-col gap-4">
        <SectionHeader
          id="my-properties-title"
          level="view"
          eyebrow={["All properties", choiceName ?? whoseWork].filter(Boolean).join(" · ")}
          title={isYours ? "Your clients' properties" : "Clients' properties"}
          description="Open one and every analysis switches to it."
          className="mb-0"
        />
        <AccountNotice onExploreSample={openSample} />
        {canConnect && !isJustAdded && (
          <Card>
            <ConnectPropertyCard connectedProperty={connectedProperty} title="Analyze a property" />
            {!adding.allowed && <p role="status" className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{adding.reason}</p>}
          </Card>
        )}
        {!isJustAdded && <ByHand canLookUp={canConnect} isOpen={!canConnect && !isSample && records.length === 0} onAdded={analyzeTyped} />}
        {openProperty && connectedProperty.propertyId && (
          <PropertyManagement
            key={openProperty.id}
            property={openProperty}
            onChanged={() => { connectedProperty.retryLoad(); void properties.refresh(); void portfolio.refresh(); }}
            onRemoved={() => { workspace.closeRecord(openProperty.id); void properties.refresh(); void portfolio.refresh(); }}
          />
        )}
        <p ref={addedNoticeRef} role="status" tabIndex={-1} className={addedNotice === "" ? "sr-only" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{addedNotice}</p>
        {isJustAdded ? <AddedHome onClosed={closeAdded} onOpenAnalysis={() => props.onNavigate("overview")} /> : isFound && (
          <Fold key={`numbers-${openProperty.id}`} title="Your figures" detail={`The value, rent, mortgage and purchase price of ${openProperty.address_line1}`} headingLevel={3} className="no-print">
            <div className="flex flex-col gap-6">
              <HomeFound property={openProperty} />
              <HomeNumbers property={openProperty} />
            </div>
          </Fold>
        )}
        {records.length > 0 && <PeopleFilter />}
        {records.length > 0 && <PropertyCollection onOpen={openRecord} />}
        {isLoading && <Skeleton label="Loading your saved properties" variant="cards" columns={records.length > 0 ? 1 : 3} />}
        {!isLoading && records.length === 0 && accountStatus === "ready" && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No properties yet. Look one up by its address above, or type in its figures. The properties you analyze are listed here.</p>}
        <SampleProperties onOpenSample={openSample} />
        {!isSampleOffered && (
          <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            The sample property is an example with figures you can change. <TextAction onClick={openSample}>Open the sample</TextAction>
          </p>
        )}
      </section>

      <SavedProperties />

      {/* The sample's details are fixed, so there is nothing to fill in until a saved property is open. */}
      {open.id && <PropertyFactsEditor propertyId={open.id} propertyLabel={open.title} synced={syncedFacts} isOwnHome={open.ownRecord !== null} asksPrice={!isFound} />}

      {/* The totals are the account's. Without one there is nothing real to add up here. */}
      {accountStatus !== "notSwitchedOn" && (
        <div id={WORKSPACE_ANCHORS.portfolio} className="ws-anchor">
          {choiceName !== null && <p className="mb-3" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The totals below count every property on your list, not only the ones chosen above.</p>}
          <PortfolioManager />
        </div>
      )}
    </div>
  );
}
