"use client";

/**
 * components/dashboard/agency/useAgencyProperties.ts
 *
 * The properties the clients and listings on screen are about: the saved
 * ones, or the made-up ones while the demo shows its sample agency.
 */

import { useCallback } from "react";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { SAMPLE_PROPERTIES } from "../../../lib/sampleAgency";
import { useKnownRecords } from "../useKnownRecords";
import { useAgency } from "./AgencyProvider";

export interface AgencyProperties {
  /** What the clients and listings shown link to. */
  records: readonly PropertyRecord[];
  /** Only saved properties: what a new client or listing can be given. */
  ownRecords: readonly PropertyRecord[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
}

export function useAgencyProperties(): AgencyProperties {
  const { isSample } = useAgency();
  const ownRecords = useKnownRecords();
  const records = isSample ? SAMPLE_PROPERTIES : ownRecords;
  const recordOf = useCallback((propertyId: string | null) => records.find((record) => record.id === propertyId) ?? null, [records]);
  return { records, ownRecords, recordOf };
}
