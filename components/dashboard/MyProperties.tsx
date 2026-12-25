"use client";

/**
 * components/dashboard/MyProperties.tsx
 *
 * The landing view of My Properties: every property the user can work on
 * (the sample one included), which one the workspace is analysing, a form to
 * add another, and the portfolio totals. An empty account starts with that
 * form; without the account service the homes kept in this browser come
 * first (./AccountNotice says why). Only real saved properties are
 * listed here (PropertyCollection); demo homes appear in the portfolio below, labelled, and can
 * never be opened.
 */

import { buildPropertyList, canAddProperty } from "../../lib/propertyList";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import AccountNotice from "./AccountNotice";
import { useConnectedProperty } from "./AssumptionsContext";
import { Card } from "./cards";
import { useRef, useState } from "react";
import AddedHome from "./addhome/AddedHome";
import HomeFound from "./addhome/HomeFound";
import HomeNumbers from "./addhome/HomeNumbers";
import Fold from "./Fold";
import ConnectPropertyCard from "./ConnectPropertyCard";
import PortfolioManager from "./PortfolioManager";
import PropertyFactsEditor from "./PropertyFactsEditor";
import PropertyManagement from "./PropertyManagement";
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
  // With none of the account's properties to show, the notice itself offers the sample.
  const isSampleInNotice = accountStatus === "notSwitchedOn" || accountStatus === "signedOut" || accountStatus === "failed";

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
          eyebrow="My Properties"
          title="Your properties"
          description="Open one and every section of the workspace switches to it."
          className="mb-0"
        />
        <AccountNotice onExploreSample={openSample} />
        {canConnect && !isJustAdded && (
          <Card>
            <ConnectPropertyCard connectedProperty={connectedProperty} title={records.length === 0 ? "Add your home" : "Add another home"} />
            {!adding.allowed && <p role="status" className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{adding.reason}</p>}
          </Card>
        )}
        {openProperty && connectedProperty.propertyId && (
          <PropertyManagement
            key={openProperty.id}
            property={openProperty}
            onChanged={() => { connectedProperty.retryLoad(); void properties.refresh(); void portfolio.refresh(); }}
            onRemoved={() => { workspace.closeRecord(openProperty.id); void properties.refresh(); void portfolio.refresh(); }}
          />
        )}
        <p ref={addedNoticeRef} role="status" tabIndex={-1} className={addedNotice === "" ? "sr-only" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{addedNotice}</p>
        {isJustAdded ? <AddedHome onClosed={closeAdded} /> : isFound && (
          <Fold key={`numbers-${openProperty.id}`} title="Your numbers" detail={`The value, rent, mortgage and what you paid for ${openProperty.address_line1}`} headingLevel={3} className="no-print">
            <div className="flex flex-col gap-6">
              <HomeFound property={openProperty} />
              <HomeNumbers property={openProperty} />
            </div>
          </Fold>
        )}
        {records.length > 0 && <PropertyCollection onOpen={openRecord} />}
        {isLoading && <Skeleton label="Loading your saved properties" variant="cards" columns={records.length > 0 ? 1 : 3} />}
        {!isLoading && records.length === 0 && accountStatus === "ready" && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>You have no properties yet. Add one by its address above, or save one with your own figures. Properties you add will be listed here.</p>}
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          The sample property is an example home with figures you can change.{!isSampleInNotice && <> <TextAction onClick={openSample}>Open the sample</TextAction></>}
        </p>
      </section>

      <SavedProperties isMainAction={!canConnect} />

      {/* The sample's details are fixed, so there is nothing to fill in until a home of the user's own is open. */}
      {open.id && <PropertyFactsEditor propertyId={open.id} propertyLabel={open.title} synced={syncedFacts} isOwnHome={open.ownRecord !== null} asksPrice={!isFound} />}

      <div id={WORKSPACE_ANCHORS.portfolio} className="ws-anchor">
        <PortfolioManager />
      </div>
    </div>
  );
}
