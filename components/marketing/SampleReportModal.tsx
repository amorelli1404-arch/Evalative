"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { SAMPLES } from "../../lib/marketingSamples";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { SAMPLE_PLACE, SampleCardParts, toCardContent } from "./SampleEvaluations";
import { buttonProps, StatusTag } from "./ui";

/**
 * components/marketing/SampleReportModal.tsx
 *
 * The sample report dialog opened from the verdict section. The Verdict tab
 * shows the same canonical renovation sample as the section (from
 * lib/marketingSamples.ts, computed by the demo engine). The Decision
 * journal and Full report tabs describe planned features and are labelled
 * as such; their illustrations carry no dated history and no invented
 * figures.
 *
 * Behaviour: the dialog is portalled to <body>, and while it is open every
 * other top-level child of <body> gets the `inert` attribute, so the page
 * behind it can't be clicked, focused or read by a screen reader. Focus
 * moves to the dialog heading on open, Tab is trapped inside the dialog,
 * Escape and the backdrop close it, focus returns to the opener, and page
 * scroll is locked while it is open.
 */

type TabId = "verdict" | "journal" | "deep_dive";

const TABS: { id: TabId; label: string; soon: boolean }[] = [
  { id: "verdict", label: "Verdict", soon: false },
  { id: "journal", label: "Decision journal", soon: true },
  { id: "deep_dive", label: "Full report (PDF)", soon: true },
];

const SAMPLE = SAMPLES.renovation_evaluation;

// Month 1 restates the canonical sample; later rows are qualitative only,
// so nothing here reads as real tracked history.
const JOURNAL_ENTRIES: { month: string; note: string }[] = [
  { month: "Month 1", note: `Starting verdict: ${SAMPLE.verdict}. ${SAMPLE.number} of the cost comes back as value; confidence ${SAMPLE.confidence}%.` },
  { month: "Month 2", note: "Illustration: nearby sale prices move a little. The verdict holds." },
  { month: "Month 3", note: "Illustration: a cost assumption changes. The margin narrows, and the verdict still holds." },
  { month: "Month 4", note: "Illustration: the numbers are re-run again. The verdict is unchanged." },
];

const HOTSPOTS: { id: number; top: string; left: string; title: string; body: string; soon: boolean }[] = [
  {
    id: 1,
    top: "20%",
    left: "16%",
    title: "Confidence score",
    body: "Sample confidence score. In the live product, confidence is designed to reflect how much recent local data supports the number; below a minimum, the card will say \u201cnot enough data\u201d.",
    soon: false,
  },
  {
    id: 2,
    top: "42%",
    left: "70%",
    title: "The number",
    body: `In this sample, ${SAMPLE.number} ${SAMPLE.numberCaption}, computed by the demo formulas on the sample home.`,
    soon: false,
  },
  {
    id: 3,
    top: "74%",
    left: "22%",
    title: "Comparable sales",
    body: "Planned: the comparable sales behind the number, once live sales data is connected.",
    soon: true,
  },
];

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

function PlannedLabel() {
  return (
    <span className="block" style={{ fontFamily: F.sans, fontSize: "13px", fontWeight: 600, color: "#735412" }}>
      Illustration of a planned feature
    </span>
  );
}

export default function SampleReportModal({
  open,
  onClose,
  initialTab = "verdict",
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: TabId;
}) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [activeHotspot, setActiveHotspot] = useState<number>(1);
  const boxRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const opener = document.activeElement as HTMLElement | null;
    headingRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      // Keep keyboard focus inside the dialog.
      const box = boxRef.current;
      const items = box ? Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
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
      document.body.style.overflow = prevOverflow;
      // Remove inert before returning focus, or the opener can't take it.
      madeInert.forEach((el) => el.removeAttribute("inert"));
      opener?.focus?.();
    };
  }, [open, initialTab]);

  if (!open || typeof document === "undefined") return null;

  const activeHotspotData = HOTSPOTS.find((h) => h.id === activeHotspot) ?? HOTSPOTS[0];

  const onTabKey = (e: ReactKeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = TABS.length;
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return createPortal(
    <div
      ref={backdropRef}
      data-lenis-prevent=""
      className="evening-dialog fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: "rgb(12 8 12 / 0.78)" }}
      onClick={onClose}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sample-report-title"
        className="report-dialog paper w-full max-w-[860px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-9 sm:pt-8">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <h2
              id="sample-report-title"
              ref={headingRef}
              tabIndex={-1}
              className="outline-none"
              style={{ fontFamily: F.display, fontSize: "clamp(1.5rem, 1.2rem + 1.4vw, 2.125rem)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.01em", color: C.ink }}
            >
              What a verdict looks like (sample)
            </h2>
            <StatusTag tone="sample" />
          </div>
          <button type="button" onClick={onClose} {...buttonProps("outlineLight", "!min-h-[44px] !px-4 shrink-0")}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
            Close
          </button>
        </div>

        <div role="tablist" aria-label="Sample report sections" className="report-tabs px-6 sm:px-9">
          {TABS.map((t, i) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={`sample-report-tab-${t.id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls="sample-report-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
                {t.soon && <span className="report-tabs__soon">coming next</span>}
              </button>
            );
          })}
        </div>
        <hr className="groove mx-6 sm:mx-9" />

        <div className="report-scroll">
        <div id="sample-report-panel" role="tabpanel" aria-labelledby={`sample-report-tab-${tab}`} tabIndex={0} className="report-panel px-6 py-7 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#1A1A1A] sm:px-9">
          {tab === "verdict" && (
            <div key="verdict" className="mk-swap">
              <p className="mb-6" style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 500, color: "#4a4038" }}>
                {SAMPLE.tab}. {SAMPLE_PLACE}
              </p>
              <SampleCardParts data={toCardContent(SAMPLE)} compact />
            </div>
          )}

          {tab === "journal" && (
            <div key="journal" className="mk-swap max-w-2xl">
              <div className="mb-4 flex flex-wrap gap-2">
                <StatusTag tone="soon" />
                <StatusTag tone="sample">Sample of a planned feature</StatusTag>
              </div>
              <p className="mb-6 text-[15px] leading-relaxed" style={{ fontFamily: F.sans, color: C.ink }}>
                Planned: Evalative will re-run the numbers each month and log what changed, so you can see whether a verdict still
                holds before you act on it. Nothing is tracked today; the rows below illustrate the idea on the sample home.
              </p>
              <div className="p-5" style={{ border: "1.5px dashed #a58a58", borderRadius: 3 }}>
                <PlannedLabel />
                <ol className="mt-4 flex flex-col">
                  {JOURNAL_ENTRIES.map((entry, i) => (
                    <li key={entry.month} className="flex gap-4">
                      <div className="flex flex-col items-center" aria-hidden="true">
                        <div className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: C.inkMuted }} />
                        {i < JOURNAL_ENTRIES.length - 1 && <div className="w-px flex-1" style={{ backgroundColor: "#dccaa3" }} />}
                      </div>
                      <div className="pb-5">
                        <span className="block text-[14px] font-semibold" style={{ fontFamily: F.sans, color: C.ink }}>
                          {entry.month}
                        </span>
                        <p className="mt-1 text-[14px] leading-relaxed" style={{ fontFamily: F.sans, color: C.inkMuted, fontVariantNumeric: "tabular-nums" }}>
                          {entry.note}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {tab === "deep_dive" && (
            <div key="deep_dive" className="mk-swap">
              <div className="mb-4 flex flex-wrap gap-2">
                <StatusTag tone="soon" />
              </div>
              <p className="mb-6 max-w-[60ch] text-[15px] leading-relaxed" style={{ fontFamily: F.sans, color: C.ink }}>
                Planned: a full report you can save as a PDF, with the inputs, the assumptions you can change, and the math behind the
                verdict. Select a numbered marker to see what each part will show.
              </p>
              <div className="grid gap-6 md:grid-cols-[1fr_260px]">
                <div
                  className="relative mx-auto aspect-[8.5/11] w-full max-w-sm p-5"
                  style={{ border: "1.5px dashed #a58a58", borderRadius: 3 }}
                >
                  <PlannedLabel />
                  <div aria-hidden="true">
                    <div className="mt-3 h-3" style={{ backgroundColor: "#dccaa3", width: "70%", borderRadius: 2 }} />
                    <div className="mt-2 h-2" style={{ backgroundColor: "#dccaa3", width: "45%", borderRadius: 2 }} />
                    <div className="mt-5 flex h-16 items-end gap-1.5">
                      {[40, 55, 48, 70, 62, 80].map((h, i) => (
                        <div key={i} className="flex-1" style={{ height: `${h}%`, backgroundColor: "#dccaa3", borderRadius: "2px 2px 0 0" }} />
                      ))}
                    </div>
                    <div className="mt-5 flex flex-col gap-1.5">
                      <div className="h-2" style={{ backgroundColor: "#dccaa3", width: "90%", borderRadius: 2 }} />
                      <div className="h-2" style={{ backgroundColor: "#dccaa3", width: "85%", borderRadius: 2 }} />
                      <div className="h-2" style={{ backgroundColor: "#dccaa3", width: "60%", borderRadius: 2 }} />
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="h-8" style={{ backgroundColor: "#dccaa3", borderRadius: 2 }} />
                      ))}
                    </div>
                  </div>

                  {HOTSPOTS.map((h) => {
                    const active = activeHotspot === h.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setActiveHotspot(h.id)}
                        aria-pressed={active}
                        aria-label={`Marker ${h.id}: ${h.title}`}
                        className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                        style={{ top: h.top, left: h.left, borderRadius: 999 }}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 items-center justify-center text-[12px] font-semibold"
                          style={{
                            borderRadius: 999,
                            backgroundColor: active ? C.ink : C.gold,
                            color: active ? C.white : C.ink,
                            fontFamily: F.sans,
                            boxShadow: "0 2px 8px rgba(26,26,26,0.25)",
                          }}
                        >
                          {h.id}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4" style={{ borderLeft: "2px solid #b8892f", height: "fit-content" }} aria-live="polite">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-[13px]" style={{ fontFamily: F.sans, fontWeight: 600, color: "#735412" }}>
                      Marker {activeHotspotData.id}
                    </span>
                    {activeHotspotData.soon && <StatusTag tone="soon" />}
                  </div>
                  <h3 className="mb-2 text-[16px]" style={{ fontFamily: F.display, fontWeight: 600, color: C.ink }}>
                    {activeHotspotData.title}
                  </h3>
                  <p className="text-[14px] leading-relaxed" style={{ fontFamily: F.sans, color: C.ink }}>
                    {activeHotspotData.body}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 pb-7 sm:px-9">
          <span className="text-[13px]" style={{ fontFamily: F.sans, color: "#4a4038" }}>
            Sample data on a sample home. Reports built from your own property are planned and not available yet.
          </span>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
