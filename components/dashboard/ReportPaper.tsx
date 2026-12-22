"use client";

/**
 * components/dashboard/ReportPaper.tsx
 *
 * The report as a document on white paper: page one (ReportSummarySheet),
 * then the fourteen numbered parts from lib/reportDocument.ts: text, tables
 * and one static chart. The same component is the on-screen preview and,
 * through ReportPrintLayer, the only thing on the printed page. Parts the
 * preparer left out are named on page one; their own notes, photos and
 * kitchen plan are marked as such. Styles are the `rp-*` classes in
 * globals.css with reportPaper.module.css on top; it avoids header, nav and
 * footer elements, which the print rules hide.
 */

import { Fragment, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import BrandWordmark from "../BrandWordmark";
import type { ReportDocument, ReportSection, ReportTable } from "../../lib/reportDocument";
import type { ReportKitchen } from "../../lib/reportKitchen";
import { omittedLine, sectionNote, visibleSections, type ReportLayout } from "../../lib/reportLayout";
import type { ReportPersonalisation } from "../../lib/reportPersonalisation";
import ReportSummarySheet from "./ReportSummarySheet";
import ReportValueBar from "./ReportValueBar";
import styles from "./reportPaper.module.css";
import type { ShownGalleryPhoto } from "./workspace/usePropertyGallery";

/** Set on <html> while the report prints, so the print rules hide everything else. */
const PRINTING_ATTRIBUTE = "data-printing-report";
/** Columns holding sentences; every other column after the first is a figure. */
const TEXT_COLUMNS = ["Why it is relevant", "Source", "Measure", "Supplied by", "What it supplied", "As of"];
/** Tables with more columns than this are set in small type, and scroll sideways where they do not fit. */
const MAX_PLAIN_COLUMNS = 5;
/** Tables up to this many rows are kept on one page; longer ones may break between rows. */
const KEEP_TOGETHER_ROWS = 12;
/** A list this long, of items this short, prints in two columns. */
const COLUMN_LIST = { items: 6, characters: 44 };
/** How long printing waits for photos to decode. One that never settles must not block the dialog. */
const PHOTO_WAIT_MS = 5000;

function PaperTable({ table }: { table: ReportTable }) {
  const isText = (column: string, index: number) => index === 0 || TEXT_COLUMNS.includes(column);
  const isWide = table.columns.length > MAX_PLAIN_COLUMNS;
  // A region that scrolls has to be reachable from the keyboard.
  const scrollProps = isWide ? { role: "region", "aria-label": table.caption, tabIndex: 0 } : {};
  return (
    <div className={table.rows.length <= KEEP_TOGETHER_ROWS ? "rp-table-wrap rp-keep" : "rp-table-wrap"} {...scrollProps}>
      <table className={isWide ? "rp-table rp-table-dense" : "rp-table"}>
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

/** A plain name-and-amount table is narrow enough for two to share a row. */
const isNarrowTable = (table: ReportTable) => table.columns.length === 2;

function SectionTables({ tables }: { tables: ReportTable[] }) {
  const drawn = tables.map((table) => <PaperTable key={table.caption} table={table} />);
  return tables.length > 1 && tables.every(isNarrowTable) ? <div className={styles.tables}>{drawn}</div> : <>{drawn}</>;
}

const isColumnList = (items: string[]) => items.length >= COLUMN_LIST.items && items.every((item) => item.length <= COLUMN_LIST.characters);

function PaperSection({ section, note }: { section: ReportSection; note: string | null }) {
  return (
    <section className="rp-section">
      <div className="rp-section-head">
        <span className="rp-number" aria-hidden="true">{section.number}</span>
        <h3>{section.title}</h3>
        {section.demoTag && <span className="rp-tag">{section.demoTag}</span>}
      </div>
      {section.chart && <ReportValueBar chart={section.chart} />}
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
      <SectionTables tables={section.tables} />
      {section.lists.map((list) => (
        <Fragment key={list.title}>
          <h4>{list.title}</h4>
          <ul className={isColumnList(list.items) ? styles.shortList : undefined}>{list.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </Fragment>
      ))}
      {section.notes.map((line) => <p key={line} className="rp-note">{line}</p>)}
      {note && (
        <div className="rp-section-note">
          <strong>Note from the person who prepared this report</strong>
          <p style={{ whiteSpace: "pre-line" }}>{note}</p>
        </div>
      )}
    </section>
  );
}

/** The preparer's kitchen plan. It has no part number, because it is not part of the analysis. */
function PaperKitchen({ kitchen }: { kitchen: ReportKitchen }) {
  const rows = [
    { label: "Scope", value: kitchen.scope },
    { label: "Low", value: kitchen.low },
    { label: "Expected", value: kitchen.expected },
    { label: "High", value: kitchen.high },
    { label: "Time to complete", value: kitchen.weeks },
  ];
  return (
    <section className="rp-section rp-kitchen">
      <div className="rp-section-head">
        <h3>Addendum: kitchen plan</h3>
        <span className="rp-tag">{kitchen.priceTag}</span>
      </div>
      <dl className="rp-rows">
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <h4>Work included</h4>
      <ul>{kitchen.items.map((item) => <li key={item}>{item}</li>)}</ul>
      {kitchen.notes.map((line) => <p key={line} className="rp-note">{line}</p>)}
      <p className="rp-note">This plan is separate from the numbered parts. They use the renovation budget listed in the assumptions, which can differ from this estimate.</p>
    </section>
  );
}

function PaperGallery({ photos }: { photos: ShownGalleryPhoto[] }) {
  return (
    <section className="rp-section rp-gallery">
      <div className="rp-section-head"><h3>Photographs</h3></div>
      <p className="rp-note">Photographs supplied by the person who prepared this report. Not part of the analysis.</p>
      <div className="rp-gallery-grid">
        {photos.map((photo, index) => (
          <figure key={photo.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser */}
            <img src={photo.url} alt={photo.caption || `Photograph ${index + 1}`} />
            {photo.caption && <figcaption className="rp-note">{photo.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

/** A report, optionally with the user's own details and notes (lib/reportPersonalisation.ts). */
type PaperReport = ReportDocument & { personalisation?: ReportPersonalisation };

export interface ReportPaperProps {
  report: PaperReport;
  layout: ReportLayout;
  /** The kitchen plan to print at the end; null leaves it out. */
  kitchen: ReportKitchen | null;
  photos: ShownGalleryPhoto[];
  /** The user's own photo of the property, for page one. */
  photoUrl: string | null;
}

/** `isPageOneOnly`: the preview's first page. The whole report always prints. */
export default function ReportPaper({ report, layout, kitchen, photos, photoUrl, isPageOneOnly = false }: ReportPaperProps & { isPageOneOnly?: boolean }) {
  const omitted = omittedLine(layout);
  return (
    <article className={report.isDemo ? `rp ${styles.paper} ${styles.sample}` : `rp ${styles.paper}`} aria-label={report.title}>
      <div className="rp-brand">
        <BrandWordmark height={20} />
        <span>Prepared {report.generatedOn}</span>
      </div>
      {report.banner && <p className="rp-banner">{report.banner}</p>}
      <ReportSummarySheet report={report} layout={layout} personalisation={report.personalisation} photoUrl={photoUrl}>
        <p>{report.disclaimer}</p>
        {omitted && <p className="rp-omitted">{omitted}</p>}
      </ReportSummarySheet>
      {!isPageOneOnly && <PaperParts report={report} layout={layout} kitchen={kitchen} photos={photos} />}
    </article>
  );
}

function PaperParts({ report, layout, kitchen, photos }: Omit<ReportPaperProps, "photoUrl">) {
  const userNotes = report.personalisation?.notes ?? [];
  return (
    <>
      {visibleSections(report, layout).map((section) => <PaperSection key={section.id} section={section} note={sectionNote(layout, section.id)} />)}
      {kitchen && <PaperKitchen kitchen={kitchen} />}
      {photos.length > 0 && <PaperGallery photos={photos} />}
      {userNotes.length > 0 && (
        <section className="rp-user-notes">
          <h3>Notes</h3>
          <p className="rp-note">Added by the person who prepared this report. Not part of the analysis.</p>
          {userNotes.map((paragraph, index) => (
            <p key={index} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>
          ))}
        </section>
      )}
    </>
  );
}

/** Settles once every image is decoded, has failed, or has taken too long. A failed one is left to the browser. */
function whenPhotosAreReady(layer: HTMLElement | null): Promise<unknown> {
  const images = Array.from(layer?.querySelectorAll("img") ?? []);
  const decoded = Promise.all(images.map((image) => image.decode().catch(() => undefined)));
  return Promise.race([decoded, new Promise((resolve) => window.setTimeout(resolve, PHOTO_WAIT_MS))]);
}

/**
 * Puts the report straight under <body>, opens the print dialogue, and cleans
 * up when it closes. The page title is the report's file name meanwhile,
 * because browsers offer it as the name of the saved PDF.
 */
export function ReportPrintLayer({ onDone, ...paper }: ReportPaperProps & { onDone: () => void }) {
  const { fileName } = paper.report;
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const previousTitle = document.title;
    root.setAttribute(PRINTING_ATTRIBUTE, "");
    document.title = fileName;
    window.addEventListener("afterprint", onDone);
    let isCancelled = false;
    let frame = 0;
    // The dialog freezes the page as it is, so every photo has to be decoded first.
    void whenPhotosAreReady(layerRef.current).then(() => {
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

  return createPortal(<div ref={layerRef} className="rp-print-layer"><ReportPaper {...paper} /></div>, document.body);
}
