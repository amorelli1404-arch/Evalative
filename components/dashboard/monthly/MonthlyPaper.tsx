"use client";

/**
 * components/dashboard/monthly/MonthlyPaper.tsx
 *
 * The client update on white paper, the same on screen as in print. It uses
 * the property report's styles and print rules (globals.css and
 * reportPaper.module.css), and like it avoids header, nav and footer
 * elements, which those rules hide.
 */

import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { MonthlyDocument, MonthlySection, PaperTable } from "../../../lib/monthlyReport";
import BrandWordmark from "../../BrandWordmark";
import PaperBrand from "../PaperBrand";
import styles from "../reportPaper.module.css";

/** Set on <html> while the report prints, so the print rules hide everything else. */
const PRINTING_ATTRIBUTE = "data-printing-report";
/** Tables up to this many rows are kept on one page; longer ones may break between rows. */
const KEEP_TOGETHER_ROWS = 12;
/** Wider tables keep their column widths on a phone and scroll sideways instead. */
const MAX_NARROW_COLUMNS = 3;

function Table({ table }: { table: PaperTable }) {
  const isWide = table.columns.length > MAX_NARROW_COLUMNS;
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
            <tr key={`${row[0]}-${rowIndex}`}>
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

function Section({ section }: { section: MonthlySection }) {
  return (
    <section className="rp-section">
      <div className="rp-section-head">
        <span className="rp-number" aria-hidden="true">{section.number}</span>
        <h3>{section.title}</h3>
      </div>
      {section.lines.map((line) => <p key={line} style={{ marginTop: "8pt" }}>{line}</p>)}
      {section.tables.map((table) => <Table key={table.caption} table={table} />)}
      {section.lists.map((list, index) => (
        <div key={index}>
          {list.title && <h4>{list.title}</h4>}
          <ul style={list.title ? undefined : { marginTop: "8pt" }}>
            {list.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                {item.text}
                {item.detail && <span className="rp-row-note">{item.detail}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {section.notes.map((note) => <p key={note} className="rp-note">{note}</p>)}
    </section>
  );
}

export default function MonthlyPaper({ report }: { report: MonthlyDocument }) {
  return (
    <article className={`rp ${styles.paper}`} aria-label={`${report.title}, ${report.monthName}`}>
      <PaperBrand mark={<BrandWordmark height={20} />} date={report.monthName} />
      <div className={styles.identity}>
        <div>
          <p className={styles.small}>Monthly property update</p>
          <h2 className={styles.name}>{report.title}</h2>
          {report.preparedFor && <p className={styles.preparedBy}>Prepared for <span>{report.preparedFor}</span></p>}
          {report.preparedBy.length > 0 && <p className={styles.preparedBy}>Prepared by <span>{report.preparedBy.join(" · ")}</span></p>}
        </div>
      </div>
      <dl className={styles.figures}>
        {report.figures.map((figure) => (
          <div key={figure.label}>
            <dt>{figure.label}</dt>
            <dd className={styles.figure}>{figure.value}</dd>
          </div>
        ))}
      </dl>
      <p className="rp-note">{report.preparation}</p>
      <p className="rp-note">{report.disclaimer}</p>
      {report.sections.map((section) => <Section key={section.number} section={section} />)}
    </article>
  );
}

/**
 * Puts the report straight under <body>, opens the print dialog, and cleans
 * up when it closes. The page title is the file name meanwhile, because
 * browsers offer it as the name of the saved PDF.
 */
export function MonthlyPrintLayer({ report, onDone }: { report: MonthlyDocument; onDone: () => void }) {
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

  return createPortal(<div className="rp-print-layer"><MonthlyPaper report={report} /></div>, document.body);
}
