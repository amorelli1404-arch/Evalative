"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "./theme";
import { getDecisionJournalReportPdf } from "../../lib/api/client";
import { useAssumptions } from "./AssumptionsContext";
import { HAS_DATA_SERVICE, INPUT_STYLE, Panel, PrimaryButton, SectionTitle, SourceNote, Text, TextAction, ViewHeader, explainFailure } from "./ui";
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
      setDownloadError(explainFailure(err, "Could not download the report."));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col items-start gap-6">
        <div className="w-full">
          <ViewHeader title="Take it to the people you decide with">
            {isConnected ? (
              <>
                Downloads a full professional report for your connected property: executive summary, valuation,
                comparable sales, investment metrics, scenario comparisons, confidence score, risk notes, data sources,
                methodology, and your evaluation history. Any section without enough real data yet says so explicitly
                instead of guessing.
              </>
            ) : (
              <>
                Prints the Overview, every verdict plus the numbers behind them, in a clean layout for co-buyers,
                partners, or lenders.
              </>
            )}
          </ViewHeader>
        </div>
        {isConnected ? (
          <>
            <PrimaryButton onClick={handleDownloadRealReport} disabled={isDownloading}>
              {isDownloading ? "Preparing PDF…" : "Download Decision Journal (PDF)"}
            </PrimaryButton>
            {downloadError && (
              <p role="alert" className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{downloadError}</p>
            )}
            <SourceNote>
              Prefer a snapshot of this dashboard&apos;s current tabs instead?{" "}
              <TextAction inline onClick={onExport}>Print the Overview</TextAction>.
            </SourceNote>
          </>
        ) : (
          <>
            <PrimaryButton onClick={onExport}>Export formal evaluation report</PrimaryButton>
            <SourceNote>
              Opens your browser&apos;s print dialog. Choose &quot;Save as PDF&quot; as the destination.{" "}
              {HAS_DATA_SERVICE
                ? "Connect a property on the Overview tab for a downloadable Decision Journal PDF instead."
                : "Every figure in it belongs to the sample property."}
            </SourceNote>
          </>
        )}
      </section>

      <section>
        <SectionTitle>Data integrations</SectionTitle>
        <div className="grid gap-5 md:grid-cols-2">
          <Panel>
            <label htmlFor="listing-url" className="mb-1 block text-base font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              Import from a Zillow or Redfin link
            </label>
            <Text className="mb-4">Coming soon. For now, enter the listing&apos;s numbers under Investment Analysis.</Text>
            <div className="flex gap-3">
              <input
                id="listing-url"
                value={listingUrl}
                onChange={(e) => setListingUrl(e.target.value)}
                placeholder="https://www.zillow.com/homedetails/..."
                className="ws-input min-w-0 flex-1 border px-3"
                style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
              />
              <span title="Not yet connected: requires a backend listing-import integration">
                <PrimaryButton disabled>Import</PrimaryButton>
              </span>
            </div>
          </Panel>

          <Panel>
            <label htmlFor="property-documents" className="mb-1 block text-base font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              Upload property documents
            </label>
            <Text className="mb-4">Not connected yet: a file you choose stays on your device and is not processed.</Text>
            <input
              id="property-documents"
              type="file"
              onChange={(e) => setUploadedFileName(e.target.files?.[0]?.name ?? null)}
              className="ws-file w-full text-sm"
              style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
            />
            {uploadedFileName && (
              <div className="mt-3">
                <SourceNote>Selected: {uploadedFileName} (not yet processed: storage and parsing backend not connected)</SourceNote>
              </div>
            )}
          </Panel>
        </div>
      </section>
    </div>
  );
}
