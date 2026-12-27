"use client";

/**
 * components/dashboard/ReportVersions.tsx
 *
 * Earlier copies of a property's report, kept in this browser
 * (lib/reportVersions.ts): save the report as it stands, then read or print
 * any copy later. A copy shows only the text that was saved with it.
 */

import { useCallback, useEffect, useState } from "react";
import KeptWhere from "./agency/KeptWhere";
import { formatGeneratedOn } from "../../lib/reportDocument";
import { MAX_PROPERTY_REPORTS, listPropertyReports, savePropertyReport, type PropertyReportEntry, type SavedPropertyReport } from "../../lib/reportVersions";
import { SecondaryButton } from "./cards";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { SourceNote } from "./ui";
import { browserStore } from "./usePersistedAssumptions";

const ACTION = { fontFamily: FONT_FAMILY.body, color: COLORS.ink } as const;

interface ReportVersionsProps {
  propertyId: string;
  /** The report as it stands now. */
  entry: PropertyReportEntry;
  /** False while the property's own data is still loading. */
  canSave: boolean;
  /** Dates the report today, so a page left open does not save yesterday's date. */
  onRefreshDate: () => void;
  viewedVersion: number | null;
  /** Opens a copy, or closes it when it is the one open. */
  onToggleView: (saved: SavedPropertyReport) => void;
  onPrint: (saved: SavedPropertyReport) => void;
  isPrinting: boolean;
}

export default function ReportVersions({ propertyId, entry, canSave, onRefreshDate, viewedVersion, onToggleView, onPrint, isPrinting }: ReportVersionsProps) {
  const [versions, setVersions] = useState<SavedPropertyReport[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null);

  const reload = useCallback(() => setVersions(listPropertyReports(browserStore, propertyId)), [propertyId]);
  useEffect(() => {
    reload();
    // Fires when another tab saves one.
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, [reload]);

  // Runs once the report has been drawn up again with today's date.
  useEffect(() => {
    if (!isSaving) return;
    setIsSaving(false);
    const saved = savePropertyReport(browserStore, propertyId, entry);
    setMessage(saved ? { text: `Version ${saved.version} saved.`, isProblem: false } : { text: "This version could not be saved. Your browser is blocking storage or is out of space.", isProblem: true });
    reload();
  }, [isSaving, propertyId, entry, reload]);

  const handleSave = () => {
    setMessage(null);
    onRefreshDate();
    setIsSaving(true);
  };

  return (
    <div>
      <SecondaryButton onClick={handleSave} disabled={!canSave}>Save this version</SecondaryButton>
      <p role="status" className={message && !message.isProblem ? "mt-2" : "sr-only"} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{message && !message.isProblem ? message.text : ""}</p>
      {message?.isProblem && <p role="alert" className="mt-2" style={{ ...TYPE.caption, color: COLORS.clay }}>{message.text}</p>}

      {versions.length > 0 && (
        <ul className="mt-4" aria-label="Saved versions" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {versions.map((saved) => {
            const isViewed = viewedVersion === saved.version;
            return (
              <li key={saved.version} className="flex flex-wrap items-center justify-between gap-x-4 min-h-[44px] py-1" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                <span className="text-sm" style={ACTION}>
                  Version {saved.version} <span style={{ color: COLORS.inkMuted }}>· {formatGeneratedOn(new Date(saved.savedAt))}</span>
                </span>
                <span className="flex gap-4">
                  <button type="button" aria-expanded={isViewed} aria-controls="report-preview" onClick={() => onToggleView(saved)} className="ws-link min-h-[40px] text-sm" style={ACTION}>
                    {isViewed ? "Close" : "View"}<span className="sr-only"> version {saved.version}</span>
                  </button>
                  <button type="button" disabled={isPrinting} onClick={() => onPrint(saved)} className="ws-link min-h-[40px] text-sm" style={ACTION}>
                    Print<span className="sr-only"> version {saved.version}</span>
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3">
        <SourceNote>
          <KeptWhere shared="Kept with your agency" here="Kept in this browser" />, with your agency details, your client's name and any notes you chose to print. Photos are not kept with versions. The newest {MAX_PROPERTY_REPORTS} are kept.
        </SourceNote>
      </div>
    </div>
  );
}
