"use client";

/**
 * components/dashboard/agency/useAgencyIdentity.ts
 *
 * Whose name goes on the reports: the agency and agent entered under
 * Settings, or the made-up ones while the demo shows its sample agency.
 */

import type { ReportBranding } from "../../../lib/api/client";
import { SAMPLE_BRANDING } from "../../../lib/sampleAgency";
import { useReportPersonalisation } from "../useReportPersonalisation";
import { useAgency } from "./AgencyProvider";

export interface AgencyIdentity {
  /** Null until something is entered. */
  branding: ReportBranding | null;
  /** The details are the sample agency's. */
  isSample: boolean;
}

export function useAgencyIdentity(): AgencyIdentity {
  const { isSample } = useAgency();
  const { branding } = useReportPersonalisation(null).result;
  if (branding !== null) return { branding, isSample: false };
  return { branding: isSample ? SAMPLE_BRANDING : null, isSample };
}
