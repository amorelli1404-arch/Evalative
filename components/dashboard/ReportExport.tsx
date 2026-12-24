"use client";

/**
 * components/dashboard/ReportExport.tsx
 *
 * Reports: the property report as it will print, beside the settings that
 * shape it, and below them the other documents that can be taken away. The
 * report is laid out in the browser, for the sample property too.
 *
 * It can be shaped per home: which sections print, notes, photos and the
 * kitchen plan. Copies of it can be kept in this browser.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { clientOfProperty, nameInReports } from "../../lib/clients";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
import { personaliseReport } from "../../lib/reportPersonalisation";
import { versionFileName, type SavedPropertyReport } from "../../lib/reportVersions";
import { useAssumptions } from "./AssumptionsContext";
import { useClients } from "./clients/ClientsProvider";
import type { PanelProps } from "./PremiumDashboard";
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
import { useReportKitchen, useReportLayout } from "./useReportLayout";
import { useReportPersonalisation } from "./useReportPersonalisation";
import { useSavedScenarios } from "./useSavedScenarios";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { usePropertyGallery } from "./workspace/usePropertyGallery";
import { usePropertyPhoto } from "./workspace/usePropertyPhoto";

/** A saved copy as it was: its own text, and no photos. */
function versionPaper(saved: SavedPropertyReport): ReportPaperProps {
  return { report: { ...saved.report, fileName: versionFileName(saved) }, layout: saved.layout, kitchen: saved.kitchen, photos: [], photoUrl: null };
}

/** The report as it stands now, or a saved copy of it. */
type PaperChoice = "current" | SavedPropertyReport;

/** The report of the open home, with the user's own details, and whether its evidence is still on its way. */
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
  const { result: { branding }, notes, includeNotes } = personalisation;
  const { clients, updateClients } = useClients();
  const holder = clientOfProperty(clients, propertyId);
  const preparedFor = holder && !holder.isUnnamed ? holder.name : null;
  const report = useMemo(() => personaliseReport(baseReport, { branding, notes, includeNotes, preparedFor }), [baseReport, branding, notes, includeNotes, preparedFor]);

  const isConnected = connectedProperty.property?.data_sync_status === "synced" && connectedProperty.propertyId !== null;
  const isLoadingProperty = connectedProperty.propertyId !== null && !connectedProperty.property;
  // A copy saved while evidence is still on its way would say for good that it was not available.
  const isLoadingEvidence = isConnected && (
    (!connectedProperty.marketData && connectedProperty.marketDataError === null)
    || [rentSource, intelligenceSource, valuationReportSource].some((source) => source.isLoading && source.data === undefined && source.error === undefined)
  );
  const client = holder && { name: holder.name, isIncluded: !holder.isUnnamed, onInclude: (isIncluded: boolean) => void updateClients((list) => nameInReports(list, holder.id, isIncluded)) };
  return { report, personalisation, client, isLoading: isLoadingProperty || isLoadingEvidence, refreshDate: () => setGeneratedOn(new Date()) };
}

/** Starts afresh for each home, so nothing chosen for one is printed for another. */
export default function ReportExport(props: PanelProps) {
  const { id } = useOpenProperty();
  return <ReportStudio key={id ?? "sample"} {...props} />;
}

function ReportStudio({ onExport, onNavigate }: PanelProps) {
  const { id, ownRecord, title } = useOpenProperty();
  const { report, personalisation, client, isLoading, refreshDate } = useCurrentReport(id);
  const layoutState = useReportLayout(id);
  const plannedKitchen = useReportKitchen(id);
  const photo = usePropertyPhoto(id);
  const gallery = usePropertyGallery(id);

  const { layout } = layoutState;
  const entry = { report, layout, kitchen: layout.includeKitchen ? plannedKitchen : null };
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

  const sampleNotice = id === null ? "Every section of a sample-property report is marked as sample data." : ownRecord ? "Every section says that the similar homes are sample data." : "";
  const versions = id !== null && (
    <ReportVersions propertyId={id} entry={entry} canSave={!isLoading} onRefreshDate={refreshDate} viewedVersion={viewed?.version ?? null} onToggleView={toggleVersion} onPrint={print} isPrinting={isPrinting} />
  );

  return (
    <div className="flex flex-col gap-8">
      <SectionHeader
        level="view"
        className=""
        eyebrow="Reports"
        title="A report to print, save or share"
        description="For your family, a co-buyer or a lender. It shows your figures as they are now, and changes when you change them."
      />
      <div className={styles.studio}>
        <ReportSettings
          report={report}
          layoutState={layoutState}
          kitchen={entry.kitchen}
          plannedKitchen={plannedKitchen}
          personalisation={personalisation}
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
          onOpenKitchen={() => onNavigate("kitchen")}
          onOpenProperties={() => onNavigate("properties")}
        />
        <ReportPreview paper={paperFor(viewed ?? "current")} viewed={viewed} onCloseVersion={closeVersion} />
      </div>
      <ReportOtherDocuments onNavigate={onNavigate} onExport={onExport} />
      {printing !== null && <ReportPrintLayer {...paperFor(printing)} onDone={finishPrinting} />}
    </div>
  );
}
