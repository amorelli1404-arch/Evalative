"use client";

/**
 * components/dashboard/home/WorkWidgets.tsx
 *
 * Dashboard sections about the user's work: clients, renovation returns and
 * saved reports.
 */

import { useEffect, useState } from "react";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, calculateProjectROI } from "../../../lib/premiumTypes";
import { DEFAULT_PROPERTY_QUERY, NO_CLIENT, clientFilter } from "../../../lib/propertyQuery";
import { groupByClient, type ClientSummary, type PropertyRecord } from "../../../lib/propertyRecords";
import { listSavedReports, reportView, type SavedReport } from "../../../lib/savedReports";
import { formatAsOf } from "../../../lib/sourceMeta";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { DataTable, SectionHeader, TextAction, formatCurrency, formatEstimate } from "../ui";
import { browserStore } from "../usePersistedAssumptions";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useWorkspace } from "../workspace/WorkspaceProvider";

const RULE = `1px solid ${COLORS.hairline}`;
type NavigateProps = Pick<PanelProps, "onNavigate">;
const SHOWN_PROJECTS = 3;
const SHOWN_REPORTS = 4;

function clientState(client: ClientSummary): string {
  const parts = [client.waitingCount > 0 && `${client.waitingCount} syncing`, client.failedCount > 0 && `${client.failedCount} failed to sync`].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Up to date";
}

export function Clients({ onNavigate, records }: NavigateProps & { records: readonly PropertyRecord[] }) {
  const { updatePrefs } = useWorkspace();
  const clients = groupByClient(records);
  const hasClients = clients.some((client) => client.name !== null);
  const waiting = records.filter((record) => record.status === "pending").length;

  const openClient = (name: string | null) => {
    updatePrefs((current) => ({
      ...current,
      propertyQuery: { ...DEFAULT_PROPERTY_QUERY, layout: current.propertyQuery.layout, client: name === null ? NO_CLIENT : clientFilter(name) },
    }));
    onNavigate("properties");
  };

  return (
    <section aria-labelledby="clients-title">
      <SectionHeader
        id="clients-title"
        eyebrow="Clients"
        title={hasClients ? "Your client workspaces" : "Group properties by client"}
        description={waiting > 0 ? `${waiting} ${waiting === 1 ? "analysis is" : "analyses are"} still waiting for data.` : undefined}
      />
      {!hasClients ? (
        <EmptyState title="No property is filed under a client yet" action={<TextAction onClick={() => onNavigate("properties")}>Open My Properties</TextAction>}>
          Give a property a group name in My Properties. Each group becomes a client here, with its own value and progress.
        </EmptyState>
      ) : (
        <DataTable
          caption="Properties by client"
          rows={clients}
          rowKey={(client) => client.name ?? "none"}
          mobile="stack"
          columns={[
            { key: "client", label: "Client", isRowHeader: true, cell: (client) => <button type="button" onClick={() => openClient(client.name)} className="ws-link text-left" style={{ fontWeight: 550, color: COLORS.ink }}>{client.name ?? "No client"}</button> },
            { key: "count", label: "Properties", isNumeric: true, cell: (client) => client.records.length },
            {
              key: "value", label: "Combined value", isNumeric: true, color: COLORS.ink,
              cell: (client) => (client.totalValue === null ? "—" : <>{formatEstimate(client.totalValue)}{client.valuedCount < client.records.length && <span style={{ color: COLORS.inkMuted }}> from {client.valuedCount}</span>}</>),
            },
            { key: "state", label: "Progress", color: COLORS.inkMuted, cell: clientState },
          ]}
        />
      )}
    </section>
  );
}

export function Renovation({ onNavigate }: NavigateProps) {
  const projects = PROJECT_TYPES.map((type) => calculateProjectROI(type)).sort((a, b) => b.roiPercent - a.roiPercent).slice(0, SHOWN_PROJECTS);
  const scale = Math.max(100, ...projects.map((project) => project.roiPercent));
  const sources = Array.from(new Set(projects.map((project) => NATIONAL_ROI_BY_PROJECT[project.type].source.name)));
  return (
    <section aria-labelledby="renovation-title">
      <SectionHeader id="renovation-title" eyebrow="Renovation" title="Projects that return the most" action={<TextAction onClick={() => onNavigate("renovation")}>Use your own costs</TextAction>} />
      <ul>
        {projects.map((project) => (
          <li key={project.type} className="py-3.5" style={{ borderTop: RULE }}>
            <div className="flex items-baseline justify-between gap-4">
              <span style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{project.label}</span>
              <span style={{ ...TYPE.figure, fontWeight: 600, color: project.roiPercent >= 100 ? COLORS.moss : COLORS.ochre }}>{project.roiPercent}%</span>
            </div>
            <div aria-hidden="true" className="mt-2" style={{ height: 3, backgroundColor: COLORS.raised }}>
              <div className="ws-grow h-full" style={{ width: `${(project.roiPercent / scale) * 100}%`, backgroundColor: project.roiPercent >= 100 ? COLORS.moss : COLORS.ochre }} />
            </div>
            <p className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{formatCurrency(NATIONAL_ROI_BY_PROJECT[project.type].baselineCost)} typical cost, {formatCurrency(project.valueAdded)} back at resale</p>
          </li>
        ))}
      </ul>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>National averages, not figures for your home. {sources.join("; ")}.</p>
    </section>
  );
}

export function Reports({ onNavigate }: NavigateProps) {
  const { records, openRecord } = useWorkspace();
  const { id: openId } = useOpenProperty();
  const [reports, setReports] = useState<SavedReport[]>([]);

  useEffect(() => {
    setReports(listSavedReports(browserStore, records).slice(0, SHOWN_REPORTS));
  }, [records]);

  const openReport = (report: SavedReport) => {
    // A report under no property needs the open one closed, or that one's versions would show instead.
    if (report.propertyId !== openId) openRecord(report.propertyId);
    onNavigate(reportView(report.kind));
  };

  return (
    <section aria-labelledby="reports-title">
      <SectionHeader id="reports-title" eyebrow="Reports" title="Saved reports" action={<TextAction onClick={() => onNavigate("export")}>Create a report</TextAction>} />
      {reports.length === 0 ? (
        <EmptyState title="No report saved yet" action={<TextAction onClick={() => onNavigate("kitchen")}>Start a kitchen report</TextAction>}>
          Property and contractor reports you save are listed here with their version and date.
        </EmptyState>
      ) : (
        <ul>
          {reports.map((report) => (
            <li key={report.key} className="flex items-baseline justify-between gap-4 py-3.5" style={{ borderTop: RULE }}>
              <span className="min-w-0">
                <button type="button" onClick={() => openReport(report)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{report.title}</button>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{report.propertyTitle ?? "No saved property"}</span>
              </span>
              <span className="shrink-0 text-right" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Version {report.version}<span className="block">{formatAsOf(report.savedAt)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
