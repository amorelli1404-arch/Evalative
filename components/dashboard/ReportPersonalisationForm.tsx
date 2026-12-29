"use client";

/**
 * components/dashboard/ReportPersonalisationForm.tsx
 *
 * The form for the agency's details, the client's name and the agent's notes
 * on a report. State and rules
 * live in useReportPersonalisation / lib/reportPersonalisation.ts.
 */

import { BRANDING_FIELDS, BRANDING_LABELS, BRANDING_MAX_LENGTH, NOTES_MAX_LENGTH, type BrandingField } from "../../lib/reportPersonalisation";
import { useIsShared } from "./agency/AgencyAccountProvider";
import { useWorkScope } from "./agency/useWorkScope";
import styles from "./reportStudio.module.css";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, SourceNote } from "./ui";
import type { ReportPersonalisationState } from "./useReportPersonalisation";

const INPUT_TYPE: Partial<Record<BrandingField, string>> = { email: "email", phone: "tel", website: "url" };
const AUTOCOMPLETE: Record<BrandingField, string> = {
  agency_name: "organization", contact_name: "name", phone: "tel", email: "email", website: "url", license_number: "off",
};

export interface ReportClient {
  name: string;
  isIncluded: boolean;
  onInclude: (isIncluded: boolean) => void;
}

export default function ReportPersonalisationForm({ state, client }: { state: ReportPersonalisationState; client: ReportClient | null }) {
  const { draft, setField, result, notes, setNotes, includeNotes, setIncludeNotes, isKept } = state;
  const isShared = useIsShared();
  const isApart = useWorkScope() !== null;
  return (
    <div>
      {client && (
        <label className="flex items-center gap-2.5 min-h-[40px] mb-3 cursor-pointer" style={{ ...TYPE.caption, color: COLORS.ink }}>
          <input type="checkbox" className={styles.check} checked={client.isIncluded} onChange={(event) => client.onInclude(event.target.checked)} />
          Print &quot;Prepared for {client.name}&quot; on page one
        </label>
      )}
      {isShared && <SourceNote>Your agency&apos;s logo, color and contact details, and your own, are printed as they are in Settings.</SourceNote>}
      {!isShared && <div className="grid sm:grid-cols-2 gap-3 mb-4">
        {BRANDING_FIELDS.map((field) => {
          const error = result.errors[field];
          const errorId = `report-branding-${field}-error`;
          return (
            <label key={field} className="block">
              <span className="block mb-1" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>
                {BRANDING_LABELS[field]}
              </span>
              <input
                // "text" for the website so "example.com" is accepted without a scheme.
                type={field === "website" ? "text" : INPUT_TYPE[field] ?? "text"}
                inputMode={field === "website" ? "url" : undefined}
                autoComplete={AUTOCOMPLETE[field]}
                value={draft[field]}
                maxLength={BRANDING_MAX_LENGTH}
                onChange={(event) => setField(field, event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className="ws-input w-full px-3 h-11 text-sm border"
                style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
              />
              {error && (
                <span id={errorId} role="alert" className="block mt-1" style={{ ...TYPE.source, color: COLORS.clay }}>
                  {error} It is left off the report.
                </span>
              )}
            </label>
          );
        })}
      </div>}

      <label className="block mb-2">
        <span className="block mb-1" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>
          Notes on this property
        </span>
        <textarea
          value={notes}
          rows={4}
          maxLength={NOTES_MAX_LENGTH}
          onChange={(event) => setNotes(event.target.value)}
          className="ws-input w-full px-3 py-2 text-sm border"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
        />
      </label>
      <label className="flex items-center gap-2.5 min-h-[40px] mb-2 cursor-pointer" style={{ ...TYPE.caption, color: COLORS.ink }}>
        <input type="checkbox" className={styles.check} checked={includeNotes} onChange={(event) => setIncludeNotes(event.target.checked)} />
        Print my notes in the report
      </label>

      <SourceNote>
        {isKept
          ? isApart ? "Notes belong to this property. Colleagues who can open it see them here; your client only when you check the box."
          : isShared ? "Notes belong to this property. Your colleagues see them here; your client only when you check the box."
          : "Kept in this browser only. The agency details appear on your reports; notes belong to this property and stay private unless you check the box."
          : "Your browser is not allowing these to be kept, so they apply to this visit only."}
      </SourceNote>
    </div>
  );
}
