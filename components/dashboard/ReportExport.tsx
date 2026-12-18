"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "./theme";
import { getDecisionJournalReportPdf } from "../../lib/api/client";
import { useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Panel, SectionTitle } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

export default function ReportExport({ onExport }: PanelProps) {
  const { getToken } = useAuth();
  const { connectedProperty } = useAssumptions();
  const [listingUrl, setListingUrl] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const isConnected = connectedProperty.property?.data_sync_status === "synced" && connectedProperty.propertyId !== null;

  const handleDownloadRealReport = async () => {
    if (!connectedProperty.propertyId) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const blob = await getDecisionJournalReportPdf(getToken, connectedProperty.propertyId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `evalative-report-${connectedProperty.propertyId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Could not download the report.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SectionTitle className="mb-3">Export formal report</SectionTitle>
        {isConnected ? (
          <>
            <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Downloads a full professional report for your connected property: executive summary, valuation,
              comparable sales, location and market evidence (FEMA flood zone, census tract figures, ZIP market
              conditions, FHFA price trends and the adjusted comparison), investment metrics, scenario comparisons,
              confidence score, risk notes, data sources, methodology, and your evaluation history. Any section without enough real data yet says so explicitly
              instead of guessing.
            </p>
            <button
              onClick={handleDownloadRealReport}
              disabled={isDownloading}
              className="px-6 py-3 rounded-sm text-sm font-medium disabled:opacity-60"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
            >
              {isDownloading ? "Preparing PDF…" : "Download Decision Journal (PDF)"}
            </button>
            {downloadError && (
              <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
                {downloadError}
              </p>
            )}
            <p className="text-xs mt-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Prefer a snapshot of this dashboard&apos;s current tabs instead?{" "}
              <button onClick={onExport} className="underline" style={{ fontFamily: FONT_FAMILY.body }}>
                Print the Overview
              </button>
              .
            </p>
          </>
        ) : (
          <>
            <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Prints the Overview — every verdict plus the numbers behind them — in a clean layout for co-buyers,
              partners, or lenders.
            </p>
            <button
              onClick={onExport}
              className="px-6 py-3 rounded-sm text-sm font-medium"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
            >
              Export Formal Evaluation Report
            </button>
            <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Opens your browser&apos;s print dialog — choose &quot;Save as PDF&quot; as the destination. Connect a real
              property on the Overview tab for a downloadable Decision Journal PDF instead.
            </p>
          </>
        )}
      </div>

      <div>
        <SectionTitle className="mb-3">Data integrations</SectionTitle>
        <div className="grid md:grid-cols-2 gap-4">
          <Panel padding="p-4">
            <Eyebrow>Import from Zillow / Redfin URL</Eyebrow>
            <div className="flex gap-2">
              <input
                value={listingUrl}
                onChange={(e) => setListingUrl(e.target.value)}
                placeholder="https://www.zillow.com/homedetails/..."
                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-sm border"
                style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}
              />
              <button
                disabled
                title="Not yet connected — requires a backend listing-import integration"
                className="px-4 py-2 text-sm rounded-sm"
                style={{ backgroundColor: COLORS.hairline, color: COLORS.inkMuted, fontFamily: FONT_FAMILY.body, cursor: "not-allowed" }}
              >
                Import
              </button>
            </div>
            <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Coming soon. For now, enter the listing&apos;s numbers on the Overview tab.
            </p>
          </Panel>

          <Panel padding="p-4">
            <Eyebrow>Upload property documents</Eyebrow>
            <input
              type="file"
              onChange={(e) => setUploadedFileName(e.target.files?.[0]?.name ?? null)}
              className="w-full text-sm"
              style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}
            />
            {uploadedFileName && (
              <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Selected: {uploadedFileName} (not yet processed — storage/parsing backend not connected)
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
