"use client";

/**
 * components/dashboard/monthly/MonthlyReportView.tsx
 *
 * The client update: choose a client and a month, compare it with an earlier
 * one, and save it as a PDF through the print dialog to send it. Updates are
 * prepared and kept in this browser; nothing runs on a schedule, and the page
 * says so.
 */

import { useCallback, useId, useMemo, useState } from "react";
import { formatMonthName } from "../../../lib/marketHistory";
import { MONTHLY_REPORT_TITLE, buildMonthlyDocument, monthOf, tasksBeforeSending, type MonthlyReport } from "../../../lib/monthlyReport";
import { brandingLines } from "../../../lib/reportPersonalisation";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useClientPeople } from "../agency/useWorkScope";
import { Notice, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import ReportMissingIdentity from "../ReportMissingIdentity";
import styles from "../reportStudio.module.css";
import { EmptyState, LoadingState } from "../states";
import { COLORS, SHADOW, TYPE } from "../theme";
import { DataTag, INPUT_STYLE, PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import MonthlyPaper, { MonthlyPrintLayer } from "./MonthlyPaper";
import { useMonthlyReports, type MonthlyReportsState } from "./useMonthlyReports";
import { useUpdateClient, type UpdateClientChoice } from "./useUpdateClient";
import { useWorkspace } from "../workspace/WorkspaceProvider";

/** The client list's value for no one client. */
const ALL_PROPERTIES = "all";

interface MonthSelectProps {
  label: string;
  months: string[];
  value: string;
  onChange: (month: string) => void;
}

function MonthSelect({ label, months, value, onChange }: MonthSelectProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="ws-input w-full h-11 px-3 border"
        style={{ ...INPUT_STYLE, ...TYPE.body }}
      >
        {months.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
      </select>
    </div>
  );
}

/** The chosen month and the earlier one beside it. A choice that no longer exists falls back to the newest. */
function useMonthChoice(reports: MonthlyReport[]) {
  const [month, setMonth] = useState<string | null>(null);
  const [comparedMonth, setComparedMonth] = useState<string | null>(null);
  const report = reports.find((entry) => entry.month === month) ?? reports[0];
  const earlier = reports.filter((entry) => entry.month < report.month);
  const previous = earlier.find((entry) => entry.month === comparedMonth) ?? earlier[0] ?? null;
  return { report, earlier, previous, setMonth, setComparedMonth };
}

function Notices({ isKept, isAccountIncomplete }: Pick<MonthlyReportsState, "isKept" | "isAccountIncomplete">) {
  const lines = [
    ...(isKept ? [] : ["This browser did not let the update be kept. Save it as a PDF before you close the page."]),
    ...(isAccountIncomplete ? ["Your account properties could not all be read just now, so they may be missing from this month's update or show earlier figures."] : []),
  ];
  if (lines.length === 0) return null;
  return (
    <Notice tone="warning" role="alert" className="mt-4">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </Notice>
  );
}

/** Who the update is for. One client at a time, or everything for the agent's own use. */
function ClientSelect({ clients, client, setClientId }: Pick<UpdateClientChoice, "clients" | "client" | "setClientId">) {
  const id = useId();
  const { labelOf } = useClientPeople();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Client</label>
      <select
        id={id}
        value={client?.id ?? ALL_PROPERTIES}
        onChange={(event) => setClientId(event.target.value === ALL_PROPERTIES ? null : event.target.value)}
        className="ws-input w-full h-11 px-3 border"
        style={{ ...INPUT_STYLE, ...TYPE.body }}
      >
        {clients.map((entry) => <option key={entry.id} value={entry.id}>{labelOf(entry)}</option>)}
        <option value={ALL_PROPERTIES}>All properties, for your own use</option>
      </select>
      {client?.isUnnamed && <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>This client&apos;s name is left off reports.</p>}
    </div>
  );
}

/** What stands between this update and sending it. */
function BeforeSending({ hasClient, tasks, onNavigate }: { hasClient: boolean; tasks: string[] } & Pick<PanelProps, "onNavigate">) {
  return (
    <>
      {!hasClient && (
        <Notice tone="warning" title="Not for sending as it is" className="mt-4" actions={<SecondaryButton size="md" onClick={() => onNavigate("clients")}>Open Clients</SecondaryButton>}>
          It covers every property, so it can show one client another client&apos;s figures. Choose a client above. A client is listed once a property is filed under them.
        </Notice>
      )}
      {tasks.length > 0 && (
        <Notice title="Before you send it" className="mt-4">
          <ul className="flex flex-col gap-2">{tasks.map((task) => <li key={task}>{task}</li>)}</ul>
        </Notice>
      )}
    </>
  );
}

/** The months of the chosen client, and the one shown as a finished document. */
function useUpdateDocument(all: MonthlyReport[]) {
  const choice = useUpdateClient(all);
  const { branding, isSample } = useAgencyIdentity();
  const { client, reports } = choice;
  const months = useMonthChoice(reports);
  const { report, previous } = months;
  const isCurrentMonth = report.month === monthOf(new Date());
  const clientName = client && !client.isUnnamed ? client.name : null;
  const paper = useMemo(
    () => buildMonthlyDocument({ report, previous, clientName, preparedBy: brandingLines(branding), isCurrentMonth }),
    [report, previous, clientName, branding, isCurrentMonth],
  );
  return { ...choice, ...months, paper, isCurrentMonth, isSampleAgency: isSample };
}

function UpdateReader({ state, onNavigate }: { state: MonthlyReportsState } & Pick<PanelProps, "onNavigate">) {
  const { canConnect } = useWorkspace();
  const { clients, client, setClientId, reports, report, earlier, previous, setMonth, setComparedMonth, paper, isCurrentMonth, isSampleAgency } = useUpdateDocument(state.reports);
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  const shown = previous === null ? `Showing ${paper.monthName}. There is no earlier update yet.` : `Showing ${paper.monthName}, compared with ${formatMonthName(previous.month)}.`;

  return (
    <div className={styles.studio}>
      <aside aria-label="Update settings" className={`ws-panel no-print p-4 md:p-5 ${styles.settings} ${styles.scrolling}`}>
        <h2 className="mb-1" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{paper.monthName}</h2>
        <p role="status" className="mb-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{shown}</p>
        {clients.length > 0 && <ClientSelect clients={clients} client={client} setClientId={setClientId} />}
        <div className="grid"><PrimaryButton onClick={() => setIsPrinting(true)} disabled={isPrinting}>Print or save as PDF</PrimaryButton></div>
        <div className="mt-3">
          <SourceNote>Opens your browser&apos;s print dialog. Choose &quot;Save as PDF&quot; as the destination, then send the file to your client.</SourceNote>
        </div>
        {isSampleAgency && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <DataTag kind="Sample data" /> The update shows a sample agency until you enter your own.
          </p>
        )}
        {(reports.length > 1 || previous !== null) && (
          <div className="mt-5 pt-5 grid grid-cols-2 gap-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            {reports.length > 1 && <MonthSelect label="Month" months={reports.map((entry) => entry.month)} value={report.month} onChange={setMonth} />}
            {previous !== null && <MonthSelect label="Compare with" months={earlier.map((entry) => entry.month)} value={previous.month} onChange={setComparedMonth} />}
          </div>
        )}
        <BeforeSending hasClient={client !== null} tasks={tasksBeforeSending(report.homes, isCurrentMonth)} onNavigate={onNavigate} />
        <Notices isKept={state.isKept} isAccountIncomplete={state.isAccountIncomplete && isCurrentMonth && canConnect} />
      </aside>
      <div className={`min-w-0 ${styles.preview}`}>
        <div className={styles.sheet} style={{ boxShadow: SHADOW.sheet }}><MonthlyPaper report={paper} /></div>
      </div>
      {isPrinting && <MonthlyPrintLayer report={paper} onDone={finishPrinting} />}
    </div>
  );
}

function NoUpdate({ isAccountIncomplete, onNavigate }: { isAccountIncomplete: boolean } & Pick<PanelProps, "onNavigate">) {
  const { canConnect } = useWorkspace();
  const { isSample } = useAgency();
  return (
    <EmptyState title="No client update yet" action={<TextAction onClick={() => onNavigate(isSample ? "export" : "properties")}>{isSample ? "Open the property report" : "Go to all properties"}</TextAction>}>
      {isAccountIncomplete && canConnect
        ? "Your account properties could not be read just now, so no update could be prepared."
        : "Add a client's property and this month's update is prepared here. Sample properties are not included."}
    </EmptyState>
  );
}

export default function MonthlyReportView({ onNavigate }: PanelProps) {
  const state = useMonthlyReports();
  const { isReady } = useAgency();
  const { branding } = useAgencyIdentity();
  // The clients are read apart from the months, and the page opens on one of them.
  const isLoading = state === null || !isReady;
  return (
    <div>
      <SectionHeader
        level="view"
        eyebrow="Reports"
        title={MONTHLY_REPORT_TITLE}
        description="A monthly summary to send to a client about their property. It is prepared from saved figures and kept up to date until the month ends. Nothing is checked while the workspace is closed."
      />
      {isLoading && <LoadingState label="Preparing this month's update" />}
      {!isLoading && state.reports.length === 0 && <NoUpdate isAccountIncomplete={state.isAccountIncomplete} onNavigate={onNavigate} />}
      {!isLoading && state.reports.length > 0 && (
        <>
          <ReportMissingIdentity branding={branding} onOpenSettings={() => onNavigate("profile")} className="mb-6" />
          <UpdateReader state={state} onNavigate={onNavigate} />
        </>
      )}
    </div>
  );
}
