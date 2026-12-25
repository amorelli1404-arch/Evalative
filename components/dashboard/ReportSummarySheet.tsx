"use client";

/**
 * components/dashboard/ReportSummarySheet.tsx
 *
 * Page one of the property report, on white paper: who it is about, the
 * verdict and an executive summary, the key figures, the reasons and risks,
 * the evidence, and the sources and limits. The same sheet is the live
 * preview and the first printed page. Everything on it is read back from the
 * report itself (lib/reportSummary.ts), so it cannot disagree with the parts
 * behind it.
 */

import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { ReportDocument } from "../../lib/reportDocument";
import type { ReportLayout } from "../../lib/reportLayout";
import type { ReportPersonalisation } from "../../lib/reportPersonalisation";
import { summariseReport, type ReportSummary, type SummaryTone } from "../../lib/reportSummary";
import type { AssessmentRating } from "../../lib/workspaceAnalytics";
import { RATING_COPY } from "./InvestmentAssessmentPanel";
import ReportValueBar from "./ReportValueBar";
import styles from "./reportPaper.module.css";

/** The verdict colors of the workspace, deep enough to be read on white. */
const VERDICT_INK: Record<AssessmentRating, { ink: string; wash: string }> = {
  buy: { ink: "#1c6b48", wash: "#eff7f2" },
  hold: { ink: "#80530c", wash: "#fbf6ec" },
  avoid: { ink: "#a5352f", wash: "#fbf0ef" },
};
const TONE_CLASS: Record<SummaryTone, string> = { positive: styles.positive, negative: styles.negative };

/** By its first word, so a report kept from before the verdict said what it is about keeps its color. */
function verdictStyle(label: string | undefined): CSSProperties {
  const rating = (Object.keys(RATING_COPY) as AssessmentRating[]).find((key) => label?.startsWith(RATING_COPY[key].label));
  return rating ? ({ "--verdict-ink": VERDICT_INK[rating].ink, "--verdict-wash": VERDICT_INK[rating].wash } as CSSProperties) : {};
}

/** The preparer's own details, in one run of text. */
function PreparedBy({ preparedBy, website }: Pick<ReportPersonalisation, "preparedBy" | "website">) {
  return (
    <p className={styles.preparedBy}>
      Prepared by{" "}
      {preparedBy.map((line, index) => (
        <Fragment key={line}>
          {index > 0 && " · "}
          {line === website ? <a href={website} rel="noopener noreferrer nofollow">{line}</a> : <span>{line}</span>}
        </Fragment>
      ))}
    </p>
  );
}

/** Who it was made for, then who made it: the first two things a client looks for. */
function PreparedFor({ name }: { name: string }) {
  return <p className={styles.preparedBy}>Prepared for <span>{name}</span></p>;
}

function Identity({ page, photoUrl, personalisation }: { page: ReportSummary } & Pick<ReportSummarySheetProps, "photoUrl" | "personalisation">) {
  const status = [
    { label: "Data status", value: page.dataStatus },
    { label: "Valuation as of", value: page.valuationAsOf },
  ].filter((entry) => entry.value !== null);
  return (
    <div className={photoUrl ? `${styles.identity} ${styles.identityWithPhoto}` : styles.identity}>
      <div>
        <p className={styles.small}>Property evaluation report</p>
        <h2 className={styles.name}>{page.property}</h2>
        {page.location && <p className={styles.quiet}>{page.location}</p>}
        {page.facts && <p className={styles.quiet}>{page.facts}</p>}
        <dl className={styles.status}>
          {status.map((entry) => <div key={entry.label}><dt>{entry.label}: </dt><dd>{entry.value}</dd></div>)}
        </dl>
        {personalisation?.preparedFor && <PreparedFor name={personalisation.preparedFor} />}
        {personalisation && personalisation.preparedBy.length > 0 && <PreparedBy {...personalisation} />}
      </div>
      {photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
        <img src={photoUrl} alt={`Photo of ${page.property}`} width={1400} height={788} className={styles.photo} />
      )}
    </div>
  );
}

function Verdict({ page }: { page: ReportSummary }) {
  return (
    <div className={styles.verdict} style={verdictStyle(page.verdict?.label)}>
      <div>
        <h3 className={styles.label}>Verdict</h3>
        <p className={styles.word}>{page.verdict?.label ?? "Enter a price"}</p>
        {page.verdict?.score && <p className={styles.small}>Score {page.verdict.score}</p>}
      </div>
      <div>
        <h3 className={styles.label}>Executive summary</h3>
        <p>{page.sentences.join(" ")}</p>
      </div>
    </div>
  );
}

function Findings({ title, items, mark, tone, empty }: { title: string; items: string[]; mark: string; tone?: SummaryTone; empty: string }) {
  return (
    <div>
      <h3 className={styles.heading}>{title}</h3>
      {items.length === 0 ? <p className={styles.small}>{empty}</p> : (
        <ul className={styles.findings}>
          {items.map((item) => (
            <li key={item}><span aria-hidden="true" className={tone ? `${styles.mark} ${TONE_CLASS[tone]}` : styles.mark}>{mark}</span><span>{item}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Reasons({ page }: { page: ReportSummary }) {
  return (
    <div className={styles.columns}>
      <Findings title="Strongest reasons" items={page.positives} mark="+" tone="positive" empty="Nothing counts in its favor at these figures." />
      <Findings title="Main risks" items={page.risks} mark="−" tone="negative" empty="No specific risks flagged at these figures." />
      {page.changes.length > 0 && <Findings title="What would change the verdict" items={page.changes} mark="›" empty="" />}
    </div>
  );
}

function Evidence({ evidence }: Pick<ReportSummary, "evidence">) {
  if (evidence.chart === null && evidence.rows.length === 0) return null;
  return (
    <div>
      <h3 className={styles.heading}>Supporting evidence</h3>
      {evidence.chart && <ReportValueBar chart={evidence.chart} />}
      <ul className={styles.lines}>
        {evidence.rows.map((row) => <li key={row.label}>{row.label}: {row.value}</li>)}
        {evidence.notes.map((note) => <li key={note}>{note}</li>)}
      </ul>
    </div>
  );
}

function Sources({ page, isDemo }: { page: ReportSummary; isDemo: boolean }) {
  return (
    <div>
      <h3 className={styles.heading}>Sources</h3>
      <ul className={styles.lines}>
        {/* A sample report has one source for everything, and the note says so. */}
        {isDemo ? <li>{page.sourceNote}</li> : page.sources.map((source) => (
          <li key={source.name}>
            {source.name}: {source.supplier === source.asOf ? source.supplier.toLowerCase() : `${source.supplier.replace(/\.$/, "")} · ${source.asOf}`}
          </li>
        ))}
        <li>Every source and date is in part 13.</li>
      </ul>
    </div>
  );
}

function Limits({ page }: { page: ReportSummary }) {
  return (
    <div>
      <h3 className={styles.heading}>Limits</h3>
      <ul className={styles.lines}>
        {page.limits.map((limit) => <li key={limit}>{limit}</li>)}
        {page.moreLimits > 0 && <li>{page.moreLimits} more {page.moreLimits === 1 ? "limit is" : "limits are"} in part 3.</li>}
      </ul>
    </div>
  );
}

interface ReportSummarySheetProps {
  report: ReportDocument;
  layout: ReportLayout;
  /** The user's own details, when the report carries them. */
  personalisation?: ReportPersonalisation;
  photoUrl: string | null;
  /** What else belongs at the foot of page one. */
  children?: ReactNode;
}

export default function ReportSummarySheet({ report, layout, personalisation, photoUrl, children }: ReportSummarySheetProps) {
  const page = summariseReport(report, layout);
  return (
    <>
      <Identity page={page} photoUrl={photoUrl} personalisation={personalisation} />
      <Verdict page={page} />
      <dl aria-label="Key figures" className={styles.figures}>
        {page.figures.map((figure) => (
          <div key={figure.label}>
            <dt>{figure.label}</dt>
            <dd className={figure.tone ? `${styles.figure} ${TONE_CLASS[figure.tone]}` : styles.figure}>{figure.value}</dd>
            {figure.note && <dd className={styles.small}>{figure.note}</dd>}
          </div>
        ))}
      </dl>
      {page.hasReasons && <Reasons page={page} />}
      <div className={styles.columns}>
        <Evidence evidence={page.evidence} />
        <Sources page={page} isDemo={report.isDemo} />
        <Limits page={page} />
      </div>
      <div className={styles.foot}>{children}</div>
    </>
  );
}
