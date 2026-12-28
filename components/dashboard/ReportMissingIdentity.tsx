"use client";

/**
 * components/dashboard/ReportMissingIdentity.tsx
 *
 * What a document lacks before it can go to a client under the agency's
 * name, with the way to add it. Used by the property report and the client
 * update.
 */

import type { ReportBranding } from "../../lib/api/client";
import { Notice, SecondaryButton } from "./cards";

interface ReportMissingIdentityProps {
  branding: ReportBranding | null;
  onOpenSettings: () => void;
  className?: string;
}

export default function ReportMissingIdentity({ branding, onOpenSettings, className }: ReportMissingIdentityProps) {
  const missing = [...(branding?.agency_name ? [] : ["agency name"]), ...(branding?.contact_name ? [] : ["agent name"])];
  if (missing.length === 0) return null;
  return (
    <Notice tone="warning" title={`Add your ${missing.join(" and ")}`} className={`no-print ${className ?? ""}`} actions={<SecondaryButton size="md" onClick={onOpenSettings}>Open Settings</SecondaryButton>}>
      Page one shows your client who prepared the report. You enter it once and it prints on your reports.
    </Notice>
  );
}
