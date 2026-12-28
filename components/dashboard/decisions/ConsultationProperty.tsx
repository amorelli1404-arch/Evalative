"use client";

/**
 * components/dashboard/decisions/ConsultationProperty.tsx
 *
 * Which property a consultation is about, whose it is where a client is
 * filed under it, and the way to open another one.
 */

import { clientOfProperty, type Client } from "../../../lib/clients";
import { ANALYZABLE_SAMPLE_ID } from "../../../lib/sampleAgency";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { useIsSampleHome, useOpenProperty } from "../workspace/useOpenProperty";

interface ConsultationSubject {
  title: string;
  locality: string | null;
  client: Client | null;
  isSample: boolean;
}

export function useConsultationSubject(): ConsultationSubject {
  const { id, title, locality } = useOpenProperty();
  const isSampleHome = useIsSampleHome();
  const agency = useAgency();
  const { recordOf } = useAgencyProperties();
  // The demo's sample agency has a name and a client for the workspace's own sample.
  const propertyId = isSampleHome && agency.isSample ? ANALYZABLE_SAMPLE_ID : id;
  const record = recordOf(propertyId);
  return {
    title: title ?? record?.title ?? (isSampleHome ? "Sample property" : "This property"),
    locality: locality ?? record?.locality ?? null,
    client: clientOfProperty(agency.clients, propertyId),
    isSample: isSampleHome,
  };
}

interface ConsultationPropertyProps extends Pick<PanelProps, "onNavigate"> {
  /** Off where the page has a client of its own to choose. */
  hasClient?: boolean;
}

export default function ConsultationProperty({ onNavigate, hasClient = false }: ConsultationPropertyProps) {
  const { title, locality, client, isSample } = useConsultationSubject();
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Property</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
          {locality ? `${title}, ${locality}` : title}
          {isSample && <DataTag kind="Sample data" />}
        </p>
        {hasClient && client && <p className="break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Client: {client.name}</p>}
      </div>
      <SecondaryButton size="md" className="no-print" onClick={() => onNavigate("properties")}>Change property</SecondaryButton>
    </div>
  );
}
