"use client";

/**
 * components/dashboard/listings/AppointmentBriefPaper.tsx
 *
 * The appointment brief as it prints (lib/appointmentBrief.ts), on the paper
 * of the listing presentation, with its print button and the way to close it.
 * It is for the agency only, so no private link is offered.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { missingClient } from "../../../lib/agency/workScope";
import { BRIEF_TITLE, buildAppointmentBrief } from "../../../lib/appointmentBrief";
import { localDay } from "../../../lib/followUps";
import type { Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { isSampleId } from "../../../lib/sampleAgency";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useWorkScope } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import PresentationPaper, { PresentationPrintLayer } from "../presentation/PresentationPaper";
import styles from "../reportStudio.module.css";
import { COLORS, SHADOW, TYPE } from "../theme";
import { PrimaryButton } from "../ui";

interface AppointmentBriefPaperProps {
  listing: Listing;
  record: PropertyRecord | null;
  onClose: () => void;
}

export default function AppointmentBriefPaper({ listing, record, onClose }: AppointmentBriefPaperProps) {
  const { listings, clients, valuations, marketRecords, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { branding } = useAgencyIdentity();
  const scope = useWorkScope();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  // It opens below the button that was pressed.
  useEffect(() => { headingRef.current?.focus(); }, []);
  const brief = useMemo(
    () => buildAppointmentBrief({ listing, record, listings, clients, valuations, marketRecords, recordOf, missingClient: missingClient(scope), branding, today: localDay(generatedOn), generatedOn, isSample: isSample || isSampleId(listing.propertyId) }),
    [listing, record, listings, clients, valuations, marketRecords, recordOf, scope, branding, generatedOn, isSample],
  );
  if (brief === null) return null;
  const print = () => {
    setGeneratedOn(new Date());
    setIsPrinting(true);
  };
  return (
    <section aria-labelledby="appointment-brief-title" className="no-print flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h3 id="appointment-brief-title" ref={headingRef} tabIndex={-1} className="scroll-mt-24" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{BRIEF_TITLE}</h3>
          <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>For your agency only. It is not shared with your client.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={print}>Print or save as PDF</PrimaryButton>
          <SecondaryButton size="md" onClick={onClose}>Close the brief</SecondaryButton>
        </div>
      </div>
      <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={brief} /></div>
      {isPrinting && <PresentationPrintLayer report={brief} onDone={finishPrinting} />}
    </section>
  );
}
