"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { ApiError, getDecisionJournalReportPdf } from "../../lib/api/client";

type Props = {
  propertyId: string;
};

export default function ReportExport({ propertyId }: Props) {
  const { getToken } = useAuth();
  const [zillowUrl, setZillowUrl] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handlePrint = () => window.print();

  const handleDownloadFullReport = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const blob = await getDecisionJournalReportPdf(getToken, propertyId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `evalative-report-${propertyId}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setDownloadError(err instanceof ApiError ? err.message : "Could not generate the report. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <style jsx global>{`
        @media print {
          header, nav, footer, .no-print { display: none !important; }
          body { background: white !important; }
        }
      `}</style>

      <div>
        <h3 className="text-lg mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Full decision journal report (PDF)
        </h3>
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Generates a real PDF, server-rendered from every real evaluation you've actually run on this property --
          the same data shown in Decision History, not a screenshot of the dashboard. Good for sharing with a
          co-buyer, partner, or lender.
        </p>
        <button
          onClick={handleDownloadFullReport}
          disabled={isDownloading}
          className="px-6 py-3 rounded-sm text-sm font-medium"
          style={{
            fontFamily: FONT_FAMILY.body,
            backgroundColor: COLORS.ink,
            color: "#FFFFFF",
            opacity: isDownloading ? 0.6 : 1,
          }}
        >
          {isDownloading ? "Generating..." : "Download Full Report (PDF)"}
        </button>
        {downloadError && (
          <p className="text-sm mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{downloadError}</p>
        )}
      </div>

      <div>
        <h3 className="text-lg mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Export current tab
        </h3>
        <p className="text-sm mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Prints whatever tab is open right now in a clean layout -- useful for a tab the PDF report above doesn't
          cover, like Market Analysis's comp table or Neighborhood data.
        </p>
        <button
          onClick={handlePrint}
          className="px-6 py-3 rounded-sm text-sm font-medium border"
          style={{ fontFamily: FONT_FAMILY.body, borderColor: COLORS.hairline, color: COLORS.ink, backgroundColor: "transparent" }}
        >
          Export This Tab
        </button>
        <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Opens your browser's print dialog — choose "Save as PDF" as the destination.
        </p>
      </div>

      <div>
        <h3 className="text-lg mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Data integrations
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
            <label className="block text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Import from Zillow / Redfin URL
            </label>
            <div className="flex gap-2">
              <input
                value={zillowUrl}
                onChange={(e) => setZillowUrl(e.target.value)}
                placeholder="https://www.zillow.com/homedetails/..."
                className="flex-1 px-3 py-2 text-sm rounded-sm border"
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
          </div>

          <div className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
            <label className="block text-xs uppercase tracking-wide mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              Upload property documents
            </label>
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
          </div>
        </div>
      </div>
    </div>
  );
}
