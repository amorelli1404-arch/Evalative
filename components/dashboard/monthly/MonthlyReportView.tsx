"use client";

/**
 * components/dashboard/monthly/MonthlyReportView.tsx
 *
 * Your Monthly Property Intelligence Report: read it here, choose a past
 * month, compare it with an earlier one, or save it as a PDF through the
 * print dialog. Reports are prepared and kept in this browser; nothing runs
 * on a schedule, and the page says so.
 */

import { useCallback, useId, useMemo, useState } from "react";
import { formatMonthName } from "../../../lib/marketHistory";
import { MONTHLY_REPORT_TITLE, buildMonthlyDocument, monthOf, type MonthlyReport } from "../../../lib/monthlyReport";
import { Notice } from "../cards";
import { Reveal } from "../motion";
import type { PanelProps } from "../PremiumDashboard";
import styles from "../reportStudio.module.css";
import { EmptyState, LoadingState } from "../states";
import { COLORS, SHADOW, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import MonthlyPaper, { MonthlyPrintLayer } from "./MonthlyPaper";
import { useMonthlyReports, type MonthlyReportsState } from "./useMonthlyReports";
import { useWorkspace } from "../workspace/WorkspaceProvider";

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
    ...(isKept ? [] : ["This browser did not let the report be kept. Save it as a PDF before you close the page."]),
    ...(isAccountIncomplete ? ["Your account properties could not all be read just now, so they may be missing from this month's report or show earlier figures."] : []),
  ];
  if (lines.length === 0) return null;
  return (
    <Notice tone="warning" role="alert" className="mt-4">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </Notice>
  );
}

function ReportReader({ reports, isKept, isAccountIncomplete }: MonthlyReportsState) {
  const { name } = useProfile();
  const { canConnect } = useWorkspace();
  const { report, earlier, previous, setMonth, setComparedMonth } = useMonthChoice(reports);
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  const isCurrentMonth = report.month === monthOf(new Date());
  const paper = useMemo(() => buildMonthlyDocument({ report, previous, name, isCurrentMonth }), [report, previous, name, isCurrentMonth]);
  const shown = previous === null ? `Showing ${paper.monthName}. There is no earlier report yet.` : `Showing ${paper.monthName}, compared with ${formatMonthName(previous.month)}.`;

  return (
    <div className={styles.studio}>
      <aside aria-label="Report settings" className={`ws-panel no-print p-4 md:p-5 ${styles.settings}`}>
        <h2 className="mb-1" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{paper.monthName}</h2>
        <p role="status" className="mb-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{shown}</p>
        <div className="grid"><PrimaryButton onClick={() => setIsPrinting(true)} disabled={isPrinting}>Print or save as PDF</PrimaryButton></div>
        <div className="mt-3">
          <SourceNote>Opens your browser&apos;s print dialog. Choose &quot;Save as PDF&quot; as the destination to keep a file.</SourceNote>
        </div>
        {(reports.length > 1 || previous !== null) && (
          <div className="mt-5 pt-5 grid grid-cols-2 gap-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            {reports.length > 1 && <MonthSelect label="Report" months={reports.map((entry) => entry.month)} value={report.month} onChange={setMonth} />}
            {previous !== null && <MonthSelect label="Compare with" months={earlier.map((entry) => entry.month)} value={previous.month} onChange={setComparedMonth} />}
          </div>
        )}
        <Notices isKept={isKept} isAccountIncomplete={isAccountIncomplete && isCurrentMonth && canConnect} />
      </aside>
      <div className={`min-w-0 ${styles.preview}`}>
        <Reveal><div className={styles.sheet} style={{ boxShadow: SHADOW.sheet }}><MonthlyPaper report={paper} /></div></Reveal>
      </div>
      {isPrinting && <MonthlyPrintLayer report={paper} onDone={finishPrinting} />}
    </div>
  );
}

export default function MonthlyReportView({ onNavigate }: PanelProps) {
  const state = useMonthlyReports();
  const { canConnect } = useWorkspace();
  return (
    <div>
      <SectionHeader
        level="view"
        title={MONTHLY_REPORT_TITLE}
        description="Prepared in this browser when you open the workspace in a new month, from your own homes and saved work. Nothing is checked while the workspace is closed."
      />
      {state === null && <LoadingState label="Preparing this month's report" />}
      {state !== null && state.reports.length === 0 && (
        <EmptyState title="There is no report yet" action={<TextAction onClick={() => onNavigate("properties")}>Go to your properties</TextAction>}>
          {state.isAccountIncomplete && canConnect
            ? "Your account properties could not be read just now, so no report could be prepared."
            : `A report covers your own homes. Save ${canConnect ? "or connect one" : "one with your own figures"}, and this month's report is prepared here. The sample property is never included.`}
        </EmptyState>
      )}
      {state !== null && state.reports.length > 0 && <ReportReader {...state} />}
    </div>
  );
}
