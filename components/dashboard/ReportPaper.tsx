"use client";

/**
 * components/dashboard/ReportPaper.tsx
 *
 * The report as a document on white paper: a cover block, then the fourteen
 * numbered parts from lib/reportDocument.ts: text, tables and one static chart. The same
 * component is the on-screen preview and, through ReportPrintLayer, the only
 * thing on the printed page. Styles are the `rp-*` classes in globals.css;
 * it avoids header, nav and footer elements, which the print rules hide.
 */

import { Fragment, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import ReportValueChart from "./ReportValueChart";
import { NO_FIGURE } from "../../lib/scenarioCompare";
import type { ReportDocument, ReportSection, ReportTable } from "../../lib/reportDocument";
import type { ReportPersonalisation } from "../../lib/reportPersonalisation";

/** Set on <html> while the report prints, so the print rules hide everything else. */
const PRINTING_ATTRIBUTE = "data-printing-report";
/** Columns holding sentences; every other column after the first is a figure. */
const TEXT_COLUMNS = ["Why it is relevant", "Source", "Measure", "Supplied by", "What it supplied", "As of"];
/** Tables up to this many rows are kept on one page; longer ones may break between rows. */
const KEEP_TOGETHER_ROWS = 12;
/** Where the report's own summary block takes its figures from. */
const COVER_ROWS: { section: ReportSection["id"]; label: string }[] = [
  { section: "valuation", label: "Estimated value" },
  { section: "valuation", label: "Asking price" },
  { section: "verdict", label: "Verdict" },
  { section: "confidence", label: "Reliability" },
];

function PaperTable({ table }: { table: ReportTable }) {
  const isText = (column: string, index: number) => index === 0 || TEXT_COLUMNS.includes(column);
  return (
    <div className={table.rows.length <= KEEP_TOGETHER_ROWS ? "rp-table-wrap rp-keep" : "rp-table-wrap"}>
      <table className={table.columns.length > 5 ? "rp-table rp-table-dense" : "rp-table"}>
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            {table.columns.map((column, i) => (
              <th key={`${column}-${i}`} scope="col" className={isText(column, i) ? undefined : "rp-num"}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={`${row[0]}-${rowIndex}`}>
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row">{cell}</th>
                ) : (
                  <td key={i} className={isText(table.columns[i], i) ? undefined : "rp-num"}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaperSection({ section }: { section: ReportSection }) {
  return (
    <section className={section.startsNewPage ? "rp-section rp-new-page" : "rp-section"}>
      <div className="rp-section-head">
        <span className="rp-number" aria-hidden="true">{section.number}</span>
        <h3>{section.title}</h3>
        {section.demoTag && <span className="rp-tag">{section.demoTag}</span>}
      </div>
      {section.rows.length > 0 && (
        <dl className="rp-rows">
          {section.rows.map((row, index) => (
            <div key={`${row.label}-${index}`}>
              <dt>{row.label}</dt>
              <dd>
                {row.value}
                {row.note && <span className="rp-row-note">{row.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {section.chart && <ReportValueChart chart={section.chart} />}
      {section.tables.map((table) => <PaperTable key={table.caption} table={table} />)}
      {section.lists.map((list) => (
        <Fragment key={list.title}>
          <h4>{list.title}</h4>
          <ul>{list.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </Fragment>
      ))}
      {section.notes.map((note) => <p key={note} className="rp-note">{note}</p>)}
    </section>
  );
}

function coverFigures(report: ReportDocument): { label: string; value: string }[] {
  return COVER_ROWS.flatMap(({ section, label }) => {
    const row = report.sections.find((s) => s.id === section)?.rows.find((r) => r.label === label);
    return row ? [{ label, value: row.value }] : [];
  });
}

/** A report, optionally with the user's own details and notes (lib/reportPersonalisation.ts). */
type PaperReport = ReportDocument & { personalisation?: ReportPersonalisation };

interface ReportPaperProps {
  report: PaperReport;
  /** The user's own photo of the property, for the cover. */
  photoUrl: string | null;
}

export default function ReportPaper({ report, photoUrl }: ReportPaperProps) {
  const preparedBy = report.personalisation?.preparedBy ?? [];
  const website = report.personalisation?.website ?? null;
  const userNotes = report.personalisation?.notes ?? [];
  const overview = report.sections[0].rows;
  const property = overview.find((row) => row.label === "Property")?.value;
  const location = overview.find((row) => row.label === "Location")?.value;
  return (
    <article className="rp" aria-label={report.title}>
      <div className="rp-cover">
        <div className="rp-brand">
          <span>Evalative</span>
          <span>Prepared {report.generatedOn}</span>
        </div>
        {report.banner && <p className="rp-banner">{report.banner}</p>}
        <p className="rp-kicker">Property evaluation report</p>
        <h2>{property}</h2>
        {location && location !== NO_FIGURE && <p className="rp-location">{location}</p>}
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
          <img src={photoUrl} alt={`Photo of ${property ?? "the property"}`} width={1400} height={788} className="rp-cover-photo" />
        )}
        <dl className="rp-cover-figures">
          {coverFigures(report).map((figure) => (
            <div key={figure.label}>
              <dt>{figure.label}</dt>
              <dd>{figure.value}</dd>
            </div>
          ))}
        </dl>
        {preparedBy.length > 0 && (
          <div className="rp-prepared-by rp-note">
            <strong>Prepared by</strong>
            {preparedBy.map((line) => (
              <div key={line}>{line === website ? <a href={website} rel="noopener noreferrer nofollow">{line}</a> : line}</div>
            ))}
          </div>
        )}
        <p className="rp-note">{report.disclaimer}</p>
      </div>
      {report.sections.map((section) => <PaperSection key={section.id} section={section} />)}
      {userNotes.length > 0 && (
        <section className="rp-user-notes">
          <h3>Notes</h3>
          <p className="rp-note">Added by the person who prepared this report. Not part of the analysis.</p>
          {userNotes.map((paragraph, index) => (
            <p key={index} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>
          ))}
        </section>
      )}
    </article>
  );
}

/**
 * Puts the report straight under <body>, opens the print dialogue, and cleans
 * up when it closes. The page title is the report's file name meanwhile,
 * because browsers offer it as the name of the saved PDF.
 */
export function ReportPrintLayer({ report, photoUrl, onDone }: ReportPaperProps & { onDone: () => void }) {
  const { fileName } = report;
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const previousTitle = document.title;
    root.setAttribute(PRINTING_ATTRIBUTE, "");
    document.title = fileName;
    window.addEventListener("afterprint", onDone);
    let isCancelled = false;
    let frame = 0;
    // The dialog freezes the page as it is, so the cover photo has to be decoded first. One that cannot be is left out by the browser.
    const photo = layerRef.current?.querySelector("img");
    void (photo ? photo.decode().catch(() => undefined) : Promise.resolve()).then(() => {
      if (!isCancelled) frame = window.requestAnimationFrame(() => window.print());
    });
    return () => {
      isCancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", onDone);
      root.removeAttribute(PRINTING_ATTRIBUTE);
      document.title = previousTitle;
    };
  }, [fileName, onDone]);

  return createPortal(<div ref={layerRef} className="rp-print-layer"><ReportPaper report={report} photoUrl={photoUrl} /></div>, document.body);
}
