"use client";

/**
 * components/dashboard/ReportExport.tsx
 *
 * Reports: the property report as it will print, beside the settings that
 * shape it, and below them the other documents that can be taken away. The
 * report is laid out in the browser, for the sample property too.
 *
 * It carries the agency's and the client's names, and can be shaped per
 * property: which sections print, notes and photos. Copies of it can be kept
 * in this browser.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { clientOfProperty, nameInReports } from "../../lib/clients";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
import type { ReportBranding } from "../../lib/api/client";
import { personaliseReport } from "../../lib/reportPersonalisation";
import { versionFileName, type SavedPropertyReport } from "../../lib/reportVersions";
import { ANALYZABLE_SAMPLE_ID } from "../../lib/sampleAgency";
import { useAssumptions } from "./AssumptionsContext";
import { useAgency } from "./agency/AgencyProvider";
import { useAgencyIdentity } from "./agency/useAgencyIdentity";
import type { PanelProps } from "./PremiumDashboard";
import ReportMissingIdentity from "./ReportMissingIdentity";
import ReportOtherDocuments from "./ReportOtherDocuments";
import { ReportPrintLayer, type ReportPaperProps } from "./ReportPaper";
import ReportPreview from "./ReportPreview";
import ReportSettings from "./ReportSettings";
import ReportVersions from "./ReportVersions";
import styles from "./reportStudio.module.css";
import { SectionHeader } from "./ui";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource, useMarketIntelligenceSource, useValuationReportSource } from "./usePropertyData";
import { useReportDocument } from "./useReportDocument";
import { useReportLayout } from "./useReportLayout";
import { useReportPersonalisation } from "./useReportPersonalisation";
import { useSavedScenarios } from "./useSavedScenarios";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { usePropertyGallery } from "./workspace/usePropertyGallery";
import { usePropertyPhoto } from "./workspace/usePropertyPhoto";

/** A saved copy as it was: its own text, and no photos. */
function versionPaper(saved: SavedPropertyReport): ReportPaperProps {
  return { report: { ...saved.report, fileName: versionFileName(saved) }, layout: saved.layout, photos: [], photoUrl: null };
}

/** The report as it stands now, or a saved copy of it. */
type PaperChoice = "current" | SavedPropertyReport;

/** The client the open property is filed under. The sample client's property is the workspace's own sample, which has no id. */
function useReportClient(propertyId: string | null) {
  const { clients, isSample, updateClients } = useAgency();
  const holder = clientOfProperty(clients, propertyId === null && isSample ? ANALYZABLE_SAMPLE_ID : propertyId);
  const client = holder && { name: holder.name, isIncluded: !holder.isUnnamed, onInclude: (isIncluded: boolean) => void updateClients((list) => nameInReports(list, holder.id, isIncluded)) };
  return { client, preparedFor: holder && !holder.isUnnamed ? holder.name : null };
}

/** The agency on the report: what is typed on this page, and otherwise what the rest of the workspace shows. */
function useReportAgency(typed: ReportBranding | null) {
  const { isReady } = useAgency();
  const { branding, isSample } = useAgencyIdentity();
  return { branding: typed ?? branding, isSampleAgency: typed === null && isSample, isAgencyKnown: isReady };
}

/** The report of the open property, with the names on it, and whether its evidence is still on its way. */
function useCurrentReport(propertyId: string | null) {
  const { assumptions, connectedProperty } = useAssumptions();
  const rentSource = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  const rentCheck = rentToCheckAgainst(rentSource.source === "live" ? rentSource.data : undefined, connectedProperty.rentEstimate);
  const metrics = useWorkspaceMetrics({ rentEstimate: rentCheck?.value ?? null });
  const intelligenceSource = useMarketIntelligenceSource();
  const valuationReportSource = useValuationReportSource();
  const { scenarios } = useSavedScenarios();
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const baseReport = useReportDocument(metrics, scenarios, generatedOn);
  const personalisation = useReportPersonalisation(propertyId);
  const { result, notes, includeNotes } = personalisation;
  const { branding, isSampleAgency, isAgencyKnown } = useReportAgency(result.branding);
  const { client, preparedFor } = useReportClient(propertyId);
  const report = useMemo(() => personaliseReport(baseReport, { branding, notes, includeNotes, preparedFor }), [baseReport, branding, notes, includeNotes, preparedFor]);

  const isConnected = connectedProperty.property?.data_sync_status === "synced" && connectedProperty.propertyId !== null;
  const isLoadingProperty = connectedProperty.propertyId !== null && !connectedProperty.property;
  // A copy saved while evidence is still on its way would say for good that it was not available.
  const isLoadingEvidence = isConnected && (
    (!connectedProperty.marketData && connectedProperty.marketDataError === null)
    || [rentSource, intelligenceSource, valuationReportSource].some((source) => source.isLoading && source.data === undefined && source.error === undefined)
  );
  return { report, personalisation, branding, isSampleAgency, isAgencyKnown, client, isLoading: isLoadingProperty || isLoadingEvidence, refreshDate: () => setGeneratedOn(new Date()) };
}

/** Starts afresh for each property, so nothing chosen for one is printed for another. */
export default function ReportExport(props: PanelProps) {
  const { id } = useOpenProperty();
  return <ReportStudio key={id ?? "sample"} {...props} />;
}

function ReportStudio({ onExport, onNavigate }: PanelProps) {
  const { id, ownRecord, title } = useOpenProperty();
  const { report, personalisation, branding, isSampleAgency, isAgencyKnown, client, isLoading, refreshDate } = useCurrentReport(id);
  const layoutState = useReportLayout(id);
  const photo = usePropertyPhoto(id);
  const gallery = usePropertyGallery(id);

  const { layout } = layoutState;
  const entry = { report, layout };
  const paperFor = (choice: PaperChoice): ReportPaperProps => (choice === "current" ? { ...entry, photos: gallery.photos, photoUrl: photo.url } : versionPaper(choice));

  const [viewed, setViewed] = useState<SavedPropertyReport | null>(null);
  const [printing, setPrinting] = useState<PaperChoice | null>(null);
  const isPrinting = printing !== null;
  const finishPrinting = useCallback(() => setPrinting(null), []);
  /** The control that opened a saved copy, which gets the keyboard's place back when it closes. */
  const openerRef = useRef<Element | null>(null);

  const print = (choice: PaperChoice) => {
    if (choice === "current") refreshDate();
    setPrinting(choice);
  };
  const closeVersion = () => {
    setViewed(null);
    if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
  };
  const toggleVersion = (saved: SavedPropertyReport) => {
    if (viewed?.version === saved.version) return closeVersion();
    openerRef.current = document.activeElement;
    setViewed(saved);
  };

  const sampleNotice = id === null ? "Every section of a sample-property report is marked as sample data." : ownRecord ? "This report has no comparables and no estimated value, and every section says that the figures were entered by hand." : "";
  const versions = id !== null && (
    <ReportVersions propertyId={id} entry={entry} canSave={!isLoading} onRefreshDate={refreshDate} viewedVersion={viewed?.version ?? null} onToggleView={toggleVersion} onPrint={print} isPrinting={isPrinting} />
  );

  return (
    <div className="flex flex-col gap-8">
      <SectionHeader
        level="view"
        className=""
        eyebrow="Reports"
        title="Property report"
        description="For your client, a co-buyer or a lender. It carries your agency's name and shows the figures as they stand now."
      />
      {isAgencyKnown && <ReportMissingIdentity branding={branding} onOpenSettings={() => onNavigate("profile")} />}
      <div className={styles.studio}>
        <ReportSettings
          report={report}
          layoutState={layoutState}
          personalisation={personalisation}
          isSampleAgency={isSampleAgency}
          client={client}
          photo={photo}
          gallery={gallery}
          home={id === null ? null : { title: title ?? "this property" }}
          viewed={viewed}
          versions={versions}
          onPrint={() => print(viewed ?? "current")}
          isPrinting={isPrinting}
          isLoadingEvidence={isLoading}
          sampleNotice={sampleNotice}
          onOpenProperties={() => onNavigate("properties")}
        />
        <ReportPreview paper={paperFor(viewed ?? "current")} viewed={viewed} onCloseVersion={closeVersion} />
      </div>
      <ReportOtherDocuments onNavigate={onNavigate} onExport={onExport} />
      {printing !== null && <ReportPrintLayer {...paperFor(printing)} onDone={finishPrinting} />}
    </div>
  );
}
