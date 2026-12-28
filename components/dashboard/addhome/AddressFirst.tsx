"use client";

/**
 * components/dashboard/addhome/AddressFirst.tsx
 *
 * Adding a property the short way: the address goes in, and what was found takes
 * the form's place. An address nobody has data for keeps the form, so it can
 * be corrected.
 */

import { useRef, useState, type ReactNode } from "react";
import { useConnectedProperty } from "../AssumptionsContext";
import { Notice } from "../cards";
import ConnectPropertyCard, { focusAddressForm } from "../ConnectPropertyCard";
import { LoadingState } from "../states";
import { TextAction } from "../ui";
import HomeFound from "./HomeFound";

interface AddressFirstProps {
  /** Under what was found. */
  children?: ReactNode;
  /** Under the address form. */
  whileAsking?: ReactNode;
  canLookUpAnother?: boolean;
  /** The page has a main button of its own. */
  isQuiet?: boolean;
}

export default function AddressFirst({ children, whileAsking, canLookUpAnother = false, isQuiet = false }: AddressFirstProps) {
  const connected = useConnectedProperty();
  const { propertyId, property, isSyncStalled, retryLoad } = connected;
  /** The property on screen when another one was asked for. */
  const [replacing, setReplacing] = useState<string | null>(null);
  const partRef = useRef<HTMLDivElement>(null);
  const isReplacing = replacing !== null && replacing === propertyId;
  const isAsking = propertyId === null || isReplacing;

  const lookUpAnother = () => {
    setReplacing(propertyId);
    focusAddressForm();
  };
  const showFound = () => {
    setReplacing(null);
    window.requestAnimationFrame(() => partRef.current?.querySelector<HTMLElement>("h3")?.focus());
  };

  if (!isAsking && property?.data_sync_status === "synced") {
    return (
      <div ref={partRef} className="ws-enter flex flex-col gap-6">
        <div>
          <HomeFound key={property.id} property={property} />
          {canLookUpAnother && <p className="mt-3"><TextAction onClick={lookUpAnother}>Look up another address</TextAction></p>}
        </div>
        {children}
      </div>
    );
  }
  if (!isAsking && property?.data_sync_status === "pending") {
    return (
      <Notice role="status" title={`Looking up ${property.address_line1}`} actions={isSyncStalled && <TextAction onClick={retryLoad}>Check again</TextAction>}>
        {isSyncStalled ? "This is taking longer than usual." : "This can take a minute. What we find appears here by itself."}
      </Notice>
    );
  }
  if (!isAsking && !property && connected.loadError === null) return <LoadingState label="Loading the property" lines={2} />;
  return (
    <div ref={partRef} className="flex flex-col gap-6">
      <ConnectPropertyCard connectedProperty={connected} failed={!isAsking && property?.data_sync_status === "failed" ? property : null} onFound={() => setReplacing(null)} isQuiet={isQuiet} />
      {isReplacing && property && <p><TextAction onClick={showFound}>Keep {property.address_line1}</TextAction></p>}
      {whileAsking}
    </div>
  );
}
