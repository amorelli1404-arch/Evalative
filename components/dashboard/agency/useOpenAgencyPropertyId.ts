"use client";

/**
 * components/dashboard/agency/useOpenAgencyPropertyId.ts
 *
 * The open property's id as the agency's clients and listings know it. The
 * workspace's own sample is one of the sample agency's properties; for anyone
 * else it belongs to no client and no listing.
 */

import { ANALYZABLE_SAMPLE_ID } from "../../../lib/sampleAgency";
import { useIsSampleHome, useOpenProperty } from "../workspace/useOpenProperty";
import { useAgency } from "./AgencyProvider";

export function useOpenAgencyPropertyId(): string | null {
  const { isSample } = useAgency();
  const { id } = useOpenProperty();
  const isSampleHome = useIsSampleHome();
  return id ?? (isSample && isSampleHome ? ANALYZABLE_SAMPLE_ID : null);
}
