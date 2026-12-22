"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { SAMPLES, SAMPLE_ORDER, type SampleDecision } from "../../lib/marketingSamples";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import dynamic from "next/dynamic";
import {
  SAMPLE_PHOTOS,
  SAMPLE_PLACE,
  SampleCardParts,
  THIN_DATA_SAMPLE,
  samplePhotoImageProps,
  toCardContent,
  type SampleCardContent,
  type SamplePhoto,
} from "./SampleEvaluations";
import CalcTape from "./cards/CalcTape";
import { useSeen } from "./cards/useSeen";
import { TAPES } from "../../lib/calcTape";
import { Button, StatusTag } from "./ui";

// Loaded on first open (it renders nothing while closed): keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InstantSampleReportPreview.tsx
 *
 * Body of chapter 03 "Get your verdict" (the chapter frame, opener and
 * photo live in chapters/ChVerdict.tsx). The product's output format: a
 * four-part card (VERDICT / THE NUMBER / THE REASON / THE NEXT STEP) plus a
 * confidence score, on the sample home. Every figure comes from
 * lib/marketingSamples.ts, which runs the same demo engine the interactive
 * demo uses, so the numbers here always match what a visitor gets from the
 * demo. A fourth tab shows how a refusal ("not enough data") looks.
 *
 * - A paper sheet with index tabs; a photo print clipped to its corner. On a
 *   tab change it turns over its edge and comes back with the next verdict.
 * - THE NUMBER is on drums, the score on a gauge; both move once, when the
 *   sheet is first seen. Reduced motion / no JS: final figures, still.
 * - Beside it, the adding machine prints the working (lib/calcTape.ts).
 * - The sample report dialog is controlled by the chapter wrapper when it
 *   passes `reportOpen` / `onReportOpenChange` (the opener's primary
 *   action opens it); otherwise this body keeps its own state.
 * - Tab photos are the self-hosted decision photos (next/image), each
 *   labelled "Representative photo".
 */

type TabId = SampleDecision | "thin_data";

interface Tab {
  id: TabId;
  label: string;
  card: SampleCardContent;
  photo: SamplePhoto | null;
  tag: string | null;
}

// Display order on this section: renovation first, refusal last. Every
// engine decision in SAMPLE_ORDER is shown; anything not listed in
// DISPLAY_FIRST keeps its SAMPLE_ORDER position after these.
const DISPLAY_FIRST: SampleDecision[] = ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"];
const ORDERED: SampleDecision[] = [
  ...DISPLAY_FIRST.filter((id) => SAMPLE_ORDER.includes(id)),
  ...SAMPLE_ORDER.filter((id) => !DISPLAY_FIRST.includes(id)),
];

const TABS: Tab[] = [
  ...ORDERED.map((id) => ({
    id,
    label: SAMPLES[id].tab,
    card: toCardContent(SAMPLES[id]),
    photo: SAMPLE_PHOTOS[id],
    tag: null,
  })),
  { id: "thin_data", label: "Thin data", card: THIN_DATA_SAMPLE, photo: null, tag: "Planned · illustration of a refusal" },
];

/** The photo print clipped to the sheet; for the refusal, an empty frame. */
function Print({ tab }: { tab: Tab }) {
  return (
    <figure className="print">
      <div style={{ backgroundColor: "#e9dcc0" }}>
        {tab.photo ? (
          <Image src={tab.photo.src} alt={tab.photo.alt} fill sizes="(min-width:1024px) 300px, 60vw" quality={60} {...samplePhotoImageProps(tab.photo)} />
        ) : (
          <span aria-hidden="true" className="absolute inset-3" style={{ border: "2px dashed #a58a58" }} />
        )}
      </div>
      <figcaption>{tab.photo ? "Illustrative photo" : "No verdict without enough data"}</figcaption>
    </figure>
  );
}

export interface InstantSampleReportPreviewProps {
  /** "Try the sample": scroll to the demo (chapter 02). */
  onGetStarted: () => void;
  /** Controlled dialog state (chapters/ChVerdict.tsx). Omit both to let this body own it. */
  reportOpen?: boolean;
  onReportOpenChange?: (open: boolean) => void;
}

export default function InstantSampleReportPreview({ onGetStarted, reportOpen, onReportOpenChange }: InstantSampleReportPreviewProps) {
  const [activeId, setActiveId] = useState<TabId>(TABS[0].id);
  // What the sheet shows: it changes while the sheet stands on its edge.
  const [shownId, setShownId] = useState<TabId>(TABS[0].id);
  const [ownReportOpen, setOwnReportOpen] = useState(false);
  const controlled = reportOpen !== undefined;
  const isReportOpen = controlled ? reportOpen : ownReportOpen;
  const setReportOpen = (open: boolean) => {
    if (!controlled) setOwnReportOpen(open);
    onReportOpenChange?.(open);
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const turnRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<HTMLDivElement>(null);
  const turning = useRef<Animation | null>(null);
  const swap = useRef(0);
  useSeen(seenRef);
  const tab = TABS.find((x) => x.id === shownId) ?? TABS[0];

  /** The sheet turns to its edge, takes the next verdict, and turns back: forwards for a tab to the right. */
  const select = (id: TabId) => {
    if (id === activeId) return;
    const way = TABS.findIndex((x) => x.id === id) > TABS.findIndex((x) => x.id === activeId) ? 1 : -1;
    setActiveId(id);
    const el = turnRef.current;
    turning.current?.cancel();
    window.clearTimeout(swap.current);
    if (!el?.animate || !document.documentElement.classList.contains("motion-ok")) {
      setShownId(id);
      return;
    }
    // One animation that always ends face up; the content changes while the sheet is on its edge.
    const turn = (deg: number) => `rotateY(${way * deg}deg)`;
    turning.current = el.animate(
      [
        { transform: turn(0), easing: "cubic-bezier(0.45, 0, 0.9, 0.55)" },
        { transform: turn(-90), offset: 0.235 },
        { transform: turn(90), offset: 0.235, easing: "cubic-bezier(0.2, 0.7, 0.25, 1)" },
        { transform: turn(-6), offset: 0.72, easing: "ease-in-out" },
        { transform: turn(0) },
      ],
      { duration: 800 },
    );
    swap.current = window.setTimeout(() => setShownId(id), 188);
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = TABS.length;
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    select(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-[88px] pt-6 sm:px-8 md:pb-28 lg:px-12 xl:pb-36">
      <div className="grid items-start gap-x-12 gap-y-14 lg:grid-cols-12">
        <div className="min-w-0 lg:order-2 lg:col-span-8">
          <div role="tablist" aria-label="Sample decisions" className="index-tabs">
            {TABS.map((x, i) => {
              const active = x.id === activeId;
              return (
                <button
                  key={x.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`verdict-tab-${x.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls="verdict-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(x.id)}
                  onKeyDown={(e) => onTabKey(e, i)}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          <div style={{ perspective: "1800px" }}>
            <div ref={turnRef} style={{ transformStyle: "preserve-3d" }}>
              <div ref={seenRef} className="needs-seen">
                <div
                  id="verdict-panel"
                  role="tabpanel"
                  aria-labelledby={`verdict-tab-${activeId}`}
                  tabIndex={0}
                  data-tilt="2.5"
                  data-lit=""
                  className="paper has-print px-6 pb-7 pt-7 outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37] sm:px-10 sm:pb-9 sm:pt-9"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-6 sm:pr-[250px]">
                    <p style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 500, color: "#4a4038" }}>{SAMPLE_PLACE}</p>
                    <StatusTag tone="sample">{tab.tag ?? undefined}</StatusTag>
                  </div>
                  <div className="mb-7 w-[62%] sm:absolute sm:-right-3 sm:top-3 sm:mb-0 sm:w-[238px] xl:-right-8">
                    <Print tab={tab} />
                  </div>
                  <SampleCardParts data={tab.card} play />
                  <p className="mt-7 text-[13px]" style={{ fontFamily: F.sans, lineHeight: 1.5, color: "#4a4038" }}>
                    Sample data on a sample home. An estimate, not an appraisal or financial advice.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-28 lg:order-1 lg:col-span-4">
          {tab.id === "thin_data" ? (
            <CalcTape id={tab.id} title="How the number was made" lines={[]} note="Nothing to add up. With too few sales nearby, the formulas stop here." />
          ) : (
            <CalcTape id={tab.id} title="How the number was made" lines={TAPES[tab.id]} note="Sample inputs. The formulas are the ones in the demo." />
          )}
          <p className="mt-8 max-w-[40ch]" data-quiet="" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.6, color: C.onDark, textWrap: "pretty" }}>
            Every card carries a confidence score. When the data is too thin, it is designed to say so instead of guessing.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button variant="outlineDark" onClick={onGetStarted}>
              Try the sample
            </Button>
            {/* In the chapter the opener's primary action opens the report; standalone, this body offers it. */}
            {controlled ? null : (
              <Button variant="outlineDark" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
                Open the full sample report
              </Button>
            )}
          </div>
        </div>
      </div>

      <SampleReportModal open={isReportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}
