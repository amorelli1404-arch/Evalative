"use client";

/**
 * components/dashboard/presentation/PresentationPaper.tsx
 *
 * The listing presentation, or the investor report, on white paper, the same on screen as in print,
 * apart from the notes that tell the agent what is still missing. It uses the
 * property report's styles and print rules (globals.css and
 * reportPaper.module.css), and like it avoids header, nav and footer
 * elements, which those rules hide.
 */

import { Fragment, useEffect } from "react";
import { createPortal } from "react-dom";
import { PRESENTATION_SAMPLE_BANNER, PRESENTATION_TITLE, type PresentationDocument, type PresentationSection, type PresentationTable } from "../../../lib/listingPresentation";
import PaperBrand from "../PaperBrand";
import styles from "../reportPaper.module.css";
import own from "./presentation.module.css";
import PresentationSummary from "./PresentationSummary";

/** Set on <html> while the report prints, so the print rules hide everything else. */
const PRINTING_ATTRIBUTE = "data-printing-report";
/** Tables up to this many rows are kept on one page; longer ones may break between rows. */
const KEEP_TOGETHER_ROWS = 12;
/** Wider tables keep their column widths on a phone and scroll sideways inside the paper instead. */
const MAX_NARROW_COLUMNS = 3;

function Table({ table }: { table: PresentationTable }) {
  const isWide = table.columns.length > MAX_NARROW_COLUMNS;
  const firstResult = table.rows.length - (table.resultRows ?? 0);
  // A region that scrolls has to be reachable from the keyboard.
  const scrollProps = isWide ? { role: "region", "aria-label": table.caption, tabIndex: 0 } : {};
  return (
    <div className={table.rows.length <= KEEP_TOGETHER_ROWS ? "rp-table-wrap rp-keep" : "rp-table-wrap"} {...scrollProps}>
      <table className={isWide ? "rp-table rp-table-dense" : "rp-table"}>
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            {table.columns.map((column) => <th key={column.label} scope="col" className={column.isNumeric ? "rp-num" : undefined}>{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={`${row[0]}-${rowIndex}`} className={rowIndex >= firstResult ? own.result : undefined}>
              {row.map((cell, index) =>
                index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index} className={table.columns[index].isNumeric ? "rp-num" : undefined}>{cell}</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ section, isSample, markLabel, isForPrint }: { section: PresentationSection; isSample: boolean; markLabel: string | undefined; isForPrint: boolean }) {
  return (
    <section className="rp-section">
      <div className="rp-section-head">
        <span className="rp-number" aria-hidden="true">{section.number}</span>
        <h3>{section.title}</h3>
        {markLabel && <span className={`rp-tag ${own.markTag}`}>{markLabel}</span>}
        {isSample && <span className="rp-tag">Sample data</span>}
      </div>
      {section.lines.map((line) => <p key={line} style={{ marginTop: "8pt" }}>{line}</p>)}
      {section.rows.length > 0 && (
        <dl className="rp-rows">
          {section.rows.map((row, index) => (
            <div key={`${index} ${row.label}`}>
              <dt>{row.label}</dt>
              <dd>
                {row.value}
                {row.note && <span className="rp-row-note">{row.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {section.tables.map((table) => <Table key={table.caption} table={table} />)}
      {section.steps && <ol className={own.steps}>{section.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>}
      {section.notes.map((note) => <p key={note} className="rp-note">{note}</p>)}
      {!isForPrint && section.screenNote && <p className={own.screenNote}><strong>For you, not printed.</strong> {section.screenNote}</p>}
    </section>
  );
}

function PreparedBy({ lines, website }: { lines: string[]; website: string | null }) {
  return (
    <p className={styles.preparedBy}>
      Prepared by{" "}
      {lines.map((line, index) => (
        <Fragment key={line}>
          {index > 0 && " · "}
          {line === website ? <a href={website} rel="noopener noreferrer nofollow">{line}</a> : <span>{line}</span>}
        </Fragment>
      ))}
    </p>
  );
}

function Identity({ report }: { report: PresentationDocument }) {
  return (
    <div className={styles.identity}>
      <div>
        <p className={styles.small}>{report.title ?? PRESENTATION_TITLE}</p>
        <h2 className={styles.name}>{report.address}</h2>
        {report.locality && <p className={styles.quiet}>{report.locality}</p>}
        {report.facts && <p className={styles.quiet}>{report.facts}</p>}
        {report.preparedFor && <p className={styles.preparedBy}>Prepared for <span>{report.preparedFor}</span></p>}
        {report.preparedBy.length > 0 && <PreparedBy lines={report.preparedBy} website={report.website} />}
        {report.listingAgent && <p className={styles.preparedBy}>Listing agent: <span>{report.listingAgent}</span></p>}
      </div>
    </div>
  );
}

export default function PresentationPaper({ report, isForPrint = false }: { report: PresentationDocument; isForPrint?: boolean }) {
  const className = ["rp", styles.paper, own.readable, ...(report.isSample ? [styles.sample] : [])].join(" ");
  return (
    <article className={className} aria-label={`${report.title ?? PRESENTATION_TITLE}, ${report.address}`}>
      <PaperBrand mark={report.agencyName ?? ""} date={report.preparedOn} />
      {report.isSample && <p className="rp-banner">{report.sampleBanner ?? PRESENTATION_SAMPLE_BANNER}</p>}
      {report.mark && <p className={`rp-banner ${own.mark}`}>{report.mark.text}</p>}
      <Identity report={report} />
      {report.summary && <PresentationSummary summary={report.summary} />}
      {report.sections.map((section) => <Section key={section.number} section={section} isSample={report.isSample} markLabel={report.mark?.label} isForPrint={isForPrint} />)}
      <section className={`rp-section ${own.sources}`}>
        <div className="rp-section-head"><h3>Sources</h3></div>
        {report.sources.length > 0 && <ul style={{ marginTop: "8pt" }}>{report.sources.map((source) => <li key={source}>{source}</li>)}</ul>}
        <p className="rp-note">{report.disclaimer}</p>
      </section>
    </article>
  );
}

/**
 * Puts the report straight under <body>, opens the print dialog, and cleans
 * up when it closes. The page title is the file name meanwhile, because
 * browsers offer it as the name of the saved PDF.
 */
export function PresentationPrintLayer({ report, onDone }: { report: PresentationDocument; onDone: () => void }) {
  const { fileName } = report;
  useEffect(() => {
    const root = document.documentElement;
    const previousTitle = document.title;
    root.setAttribute(PRINTING_ATTRIBUTE, "");
    document.title = fileName;
    window.addEventListener("afterprint", onDone);
    const frame = window.requestAnimationFrame(() => window.print());
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", onDone);
      root.removeAttribute(PRINTING_ATTRIBUTE);
      document.title = previousTitle;
    };
  }, [fileName, onDone]);

  return createPortal(<div className="rp-print-layer"><PresentationPaper report={report} isForPrint /></div>, document.body);
}
