"use client";

/**
 * components/dashboard/listings/AppointmentPrep.tsx
 *
 * Before the agreement is signed: how far the appointment is prepared, worked
 * out from the records (lib/appointmentPrep.ts), and the brief to read or
 * print beforehand. Not there once the listing is signed.
 */

import { useMemo, useRef, useState } from "react";
import { appointmentHome, appointmentWork, brokerRecord, brokerText, prepItems, type PrepItem } from "../../../lib/appointmentPrep";
import { isBeforeSigning, type Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import { Card, Notice, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { Icon } from "../workspace/icons";
import AppointmentBriefPaper from "./AppointmentBriefPaper";

interface ItemAction {
  label: string;
  onPress: () => void;
}

function PrepRow({ item: { label, isDone, detail }, action }: { item: PrepItem; action: ItemAction | null }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex items-center gap-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
          {label}
          {isDone && <span className="inline-flex" style={{ color: COLORS.moss }}><Icon name="check" size={18} /><span className="sr-only">, done</span></span>}
        </p>
        <p className="break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{detail}</p>
      </div>
      {action !== null && <SecondaryButton size="md" className="no-print" onClick={action.onPress}>{action.label}</SecondaryButton>}
    </li>
  );
}

interface AppointmentPrepProps extends Pick<PanelProps, "onNavigate"> {
  listing: Listing;
  record: PropertyRecord | null;
  /** YYYY-MM-DD, the agent's own day. */
  today: string;
  /** Opens the listing's details, where its dates are. */
  onEdit: () => void;
}

export default function AppointmentPrep({ listing, record, today, onNavigate, onEdit }: AppointmentPrepProps) {
  const { valuations, marketRecords, isSample, setChosenListingId, setChosenValuationId, requestValuation } = useAgency();
  const [isOpen, setIsOpen] = useState(false);
  const openRef = useRef<HTMLDivElement>(null);
  const work = useMemo(() => appointmentWork(valuations, listing), [valuations, listing]);
  const home = useMemo(() => appointmentHome(record, work), [record, work]);
  const withBroker = useMemo(() => (home === null ? null : brokerRecord(marketRecords, home)), [marketRecords, home]);
  // Without the property there is nothing to prepare from, and the listing page says so already.
  if (!isBeforeSigning(listing) || home === null) return null;

  const openValuation = () => {
    if (work.valuation === null) requestValuation({ clientId: listing.clientId, propertyId: listing.propertyId });
    else setChosenValuationId(work.valuation.id);
    onNavigate("valuations");
  };
  const actionOf = ({ key, isDone }: PrepItem): ItemAction | null => {
    if (key === "day") return { label: isDone ? "Change the day" : "Set the day", onPress: onEdit };
    if (key === "valuation") return { label: work.valuation === null ? "Start a valuation" : "Open the valuation", onPress: openValuation };
    if (key === "presentation") return { label: "Open the presentation", onPress: () => { setChosenListingId(listing.id); onNavigate("presentation"); } };
    return null;
  };
  const close = () => {
    setIsOpen(false);
    window.requestAnimationFrame(() => openRef.current?.querySelector("button")?.focus());
  };

  return (
    <>
      <Card
        title="Prepare for the appointment" titleId="appointment-prep-title" tag={isSample ? "Sample data" : undefined}
        action={<div ref={openRef} className="no-print"><SecondaryButton size="md" ariaExpanded={isOpen} onClick={() => (isOpen ? close() : setIsOpen(true))}>{isOpen ? "Close the appointment brief" : "Open the appointment brief"}</SecondaryButton></div>}
      >
        <div className="flex flex-col gap-4">
          {withBroker !== null && <Notice tone="warning" className="no-print" title="This home may be with another broker"><p style={{ ...TYPE.body, color: COLORS.ink }}>{brokerText(withBroker)}</p></Notice>}
          <ul>{prepItems(listing, home, work, today).map((item) => <PrepRow key={item.key} item={item} action={actionOf(item)} />)}</ul>
          <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>The brief puts the home, its history, recent sales, similar homes for sale and questions for the seller on one paper to read or print. It is for your agency only.</p>
        </div>
      </Card>
      {isOpen && <AppointmentBriefPaper listing={listing} record={record} onClose={close} />}
    </>
  );
}
