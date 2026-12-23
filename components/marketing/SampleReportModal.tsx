"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TAPES } from "../../lib/calcTape";
import { SAMPLES, SAMPLE_ORDER, type SampleDecision } from "../../lib/marketingSamples";
import { SAMPLE_PLACE, THIN_DATA_SAMPLE, toCardContent } from "./SampleEvaluations";
import { StatusTag } from "./ui";
import Parts from "./verdict/Parts";
import Tabs from "./verdict/Tabs";
import Working from "./verdict/Working";
import "./verdict/report.css";

/**
 * components/marketing/SampleReportModal.tsx
 *
 * The sample report: a dark sheet over the page. The Verdict tab is one of
 * the sample verdicts (lib/marketingSamples.ts, computed by the demo engine)
 * with the working behind its figure (lib/calcTape.ts), and what a refusal
 * looks like. The Decision journal and Full report tabs describe planned
 * features and are labelled as such; their illustrations carry no dated
 * history and no invented figures.
 *
 * Behaviour: the dialog is portalled to <body>, and while it is open every
 * other top-level child of <body> gets the `inert` attribute, so the page
 * behind it can't be clicked, focused or read by a screen reader. Focus
 * moves to the dialog heading on open, Tab is trapped inside the dialog,
 * Escape and the backdrop close it, focus returns to the opener, and page
 * scroll is locked while it is open. All of that ends the moment it is
 * closed; the sheet itself is in the page 200 ms longer, to fade. Printing
 * while it is open prints the report.
 */

const EXIT_MS = 200;

type TabId = "verdict" | "journal" | "deep_dive";

/** In two pieces: on small phones each has its own line. */
const planned = (first: string, second: string) => (
  <>
    <span>{first}</span> <span>{second}</span> <span className="report__soon">planned</span>
  </>
);
const TABS: { id: TabId; label: ReactNode }[] = [
  { id: "verdict", label: "Verdict" },
  { id: "journal", label: planned("Decision", "journal") },
  { id: "deep_dive", label: planned("Full report", "(PDF)") },
];

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

function Verdict({ decision }: { decision: SampleDecision }) {
  const sample = SAMPLES[decision];
  return (
    <>
      <Parts cards={[toCardContent(sample)]} place={`${sample.tab}. ${SAMPLE_PLACE}`} note="A sample score. Below a set minimum, the card is designed to give no verdict at all." />
      <section className="report__part" aria-labelledby="sample-report-working">
        <div>
          <h3 id="sample-report-working" className="report__title">
            How the number was made
          </h3>
          <p className="report__quiet">Sample inputs. The formulas are the ones in the demo.</p>
        </div>
        <Working lines={TAPES[decision]} labelledBy="sample-report-working" />
      </section>
      <section className="report__part" aria-labelledby="sample-report-thin">
        <div>
          <h3 id="sample-report-thin" className="report__title">
            {THIN_DATA_SAMPLE.verdict}
          </h3>
          <p className="report__quiet">Planned, illustration of a refusal</p>
        </div>
        <div className="report__text">
          <p>{THIN_DATA_SAMPLE.reason}</p>
          <p>{THIN_DATA_SAMPLE.next}</p>
        </div>
      </section>
    </>
  );
}

function Journal({ decision }: { decision: SampleDecision }) {
  const sample = SAMPLES[decision];
  // Month 1 restates the sample; later rows are qualitative only, so nothing here reads as real tracked history.
  const entries: [month: string, note: string][] = [
    ["Month 1", `Starting verdict: ${sample.verdict}. ${sample.number} ${sample.numberCaption}; confidence ${sample.confidence}%.`],
    ["Month 2", "Illustration: nearby sale prices move a little. The verdict holds."],
    ["Month 3", "Illustration: a cost assumption changes. The margin narrows, and the verdict still holds."],
    ["Month 4", "Illustration: the numbers are re-run again. The verdict is unchanged."],
  ];
  return (
    <>
      <StatusTag tone="soon" onDark />
      <p className="report__lead">
        Planned: Evalative will re-run the numbers each month and log what changed, so you can see whether a verdict still holds before you act on
        it. Nothing is tracked today; the rows below illustrate the idea on the sample home.
      </p>
      <p className="report__quiet">Illustration of a planned feature</p>
      <ol className="report__rows">
        {entries.map(([month, note]) => (
          <li key={month}>
            <strong>{month}</strong>
            <p>{note}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

function FullReport({ decision }: { decision: SampleDecision }) {
  const sample = SAMPLES[decision];
  const parts: [title: string, body: string][] = [
    [
      "Confidence score",
      "Sample confidence score. In the live product, confidence is designed to reflect how much recent local data supports the number; below a minimum, the card will say \u201cnot enough data\u201d.",
    ],
    ["The number", `In this sample, ${sample.number} ${sample.numberCaption}, computed by the demo formulas on the sample home.`],
    ["Comparable sales", "Planned: the comparable sales behind the number, once live sales data is connected."],
  ];
  return (
    <>
      <StatusTag tone="soon" onDark />
      <p className="report__lead">
        Planned: a full report you can save as a PDF, with the inputs, the assumptions you can change, and the math behind the verdict.
      </p>
      <p className="report__quiet">Illustration of a planned feature</p>
      <ol className="report__rows">
        {parts.map(([title, body]) => (
          <li key={title}>
            <strong>{title}</strong>
            <p>{body}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

export interface SampleReportModalProps {
  open: boolean;
  onClose: () => void;
  /** Which sample verdict the report is about. Default: the one the cover and chapter 03 open with. */
  decision?: SampleDecision;
}

export default function SampleReportModal({ open, onClose, decision = SAMPLE_ORDER[0] }: SampleReportModalProps) {
  const [tab, setTab] = useState<TabId>("verdict");
  // Closed, the sheet stays in the page just long enough to fade; opened again meanwhile, it turns back.
  const [wasOpen, setWasOpen] = useState(open);
  const [leaving, setLeaving] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    setLeaving(!open);
  }
  const boxRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Whether the press began on the dark ground: marking text and letting go beside the sheet doesn't close it. */
  const pressedBeside = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setTab("verdict");
    const opener = document.activeElement as HTMLElement | null;
    headingRef.current?.focus({ preventScroll: true });
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      // Keep keyboard focus inside the dialog.
      const box = boxRef.current;
      const items = box ? Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.tabIndex >= 0) : [];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement as HTMLElement | null;
      const inside = !!current && items.includes(current);
      if (e.shiftKey && (current === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    // The Back button closes the report. Android's Chrome asks a CloseWatcher; elsewhere the browser goes one page back,
    // and the report must not stay open over it.
    const goBack = () => onCloseRef.current();
    const Watcher = (window as Window & { CloseWatcher?: new () => { onclose: (() => void) | null; destroy: () => void } }).CloseWatcher;
    const watcher = Watcher ? new Watcher() : null;
    if (watcher) watcher.onclose = goBack;
    window.addEventListener("popstate", goBack);
    // Where the scrollbar takes room, that room stays: the page behind the sheet must not get wider and move aside.
    // --lock says it to what is fixed to the window (nav.css, evening.css).
    const { style } = document.body;
    const page = document.documentElement;
    const bar = window.innerWidth - page.clientWidth;
    const evening = document.querySelector(".evening");
    const ground = bar > 0 && evening ? getComputedStyle(evening).backgroundColor : "";
    const { overflow: prevOverflow, paddingRight: prevPadding, backgroundColor: prevGround } = style;
    style.overflow = "hidden";
    if (bar > 0) {
      style.paddingRight = `${bar}px`;
      if (ground) style.backgroundColor = ground; // the body is white, and it shows in that room
      page.style.setProperty("--lock", `${bar}px`);
    }
    // Make the rest of the page inert. Only elements we changed are restored,
    // so anything that was already inert stays that way.
    const backdrop = backdropRef.current;
    const madeInert: Element[] = [];
    Array.from(document.body.children).forEach((el) => {
      if (el === backdrop || el.hasAttribute("inert")) return;
      el.setAttribute("inert", "");
      madeInert.push(el);
    });
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("popstate", goBack);
      watcher?.destroy();
      style.overflow = prevOverflow;
      style.paddingRight = prevPadding;
      style.backgroundColor = prevGround;
      page.style.removeProperty("--lock");
      // Remove inert before returning focus, or the opener can't take it.
      madeInert.forEach((el) => el.removeAttribute("inert"));
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  if ((!open && !leaving) || typeof document === "undefined") return null;

  const pick = (id: TabId) => {
    setTab(id);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  return createPortal(
    <div
      ref={backdropRef}
      data-lenis-prevent=""
      data-leaving={open ? undefined : ""}
      className="evening-dialog report-room mk-focus-dark"
      onPointerDown={(e) => {
        pressedBeside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBeside.current && e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="sample-report-title" className="report">
        <div className="report__head">
          <div>
            <h2 id="sample-report-title" ref={headingRef} tabIndex={-1} className="report__name">
              What a verdict looks like (sample)
            </h2>
            <StatusTag tone="sample" onDark />
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="report__close" data-magnet="">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </div>

        <Tabs label="Sample report sections" items={TABS} active={tab} onSelect={pick} idPrefix="sample-report-tab-" panelId="sample-report-panel" className="report-tabs" />

        <div ref={scrollRef} className="report__scroll">
          <div id="sample-report-panel" role="tabpanel" aria-labelledby={`sample-report-tab-${tab}`} tabIndex={0} className="report__panel">
            <div key={tab} className="mk-swap">
              {tab === "verdict" ? <Verdict decision={decision} /> : tab === "journal" ? <Journal decision={decision} /> : <FullReport decision={decision} />}
            </div>
          </div>
          <p className="report__foot">
            Sample data on a sample home. An estimate, not an appraisal or financial advice. Reports built from your own property are planned and not
            available yet.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
