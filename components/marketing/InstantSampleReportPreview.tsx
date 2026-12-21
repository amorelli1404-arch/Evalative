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
import { useStaggerRise } from "./motion/StaggerRise";
import { Button, Lede, StatusTag } from "./ui";

// Loaded on first open (it renders nothing while closed): keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InstantSampleReportPreview.tsx
 *
 * Body of chapter 04 "Get your verdict" (the chapter frame, opener and
 * photo live in chapters/ChVerdict.tsx). The product's output format: a
 * four-part card (VERDICT / THE NUMBER / THE REASON / THE NEXT STEP) plus a
 * confidence score, on the sample home. Every figure comes from
 * lib/marketingSamples.ts, which runs the same demo engine the interactive
 * demo uses, so the numbers here always match what a visitor gets from the
 * demo. A fourth tab shows how a refusal ("not enough data") looks.
 *
 * - The old section headline is now an h3 under the chapter opener.
 * - THE NUMBER counts up once on the first view of the default tab
 *   (CountUp); later tab switches swap with the opacity fade (.mk-swap)
 *   and show final figures. Reduced motion / no JS: final figures.
 * - The left column and the tab row rise in (StaggerRise).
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

function CardMedia({ tab }: { tab: Tab }) {
  if (!tab.photo) {
    return (
      <div
        className="flex aspect-video w-full flex-col items-center justify-center gap-3"
        style={{
          backgroundColor: C.ivory,
          backgroundImage: `repeating-linear-gradient(135deg, transparent 0 14px, ${C.hairlineOnLight} 14px 15px)`,
          borderBottom: `1px solid ${C.hairlineOnLight}`,
        }}
      >
        <span aria-hidden="true" style={{ fontFamily: F.display, fontSize: "56px", lineHeight: 1, color: C.inkMuted }}>
          {"\u2014"}
        </span>
        <span className="px-3 py-1" style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.08em", textTransform: "uppercase", color: C.inkMuted, backgroundColor: C.ivory }}>
          No verdict without enough data
        </span>
      </div>
    );
  }
  return (
    <figure className="relative m-0 aspect-video w-full overflow-hidden" style={{ backgroundColor: C.ivory, borderBottom: `1px solid ${C.hairlineOnLight}` }}>
      <Image src={tab.photo.src} alt={tab.photo.alt} fill sizes="(min-width:1024px) 40vw, 100vw" quality={60} {...samplePhotoImageProps(tab.photo)} />
      <figcaption
        className="absolute bottom-3 left-3 px-2 py-1"
        style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.06em", textTransform: "uppercase", color: C.onDark, backgroundColor: "rgba(26,26,26,0.82)", borderRadius: 2 }}
      >
        Representative photo
      </figcaption>
    </figure>
  );
}

export interface InstantSampleReportPreviewProps {
  /** "Try the sample": scroll to the demo (chapter 03). */
  onGetStarted: () => void;
  /** Controlled dialog state (chapters/ChVerdict.tsx). Omit both to let this body own it. */
  reportOpen?: boolean;
  onReportOpenChange?: (open: boolean) => void;
}

export default function InstantSampleReportPreview({ onGetStarted, reportOpen, onReportOpenChange }: InstantSampleReportPreviewProps) {
  const [activeId, setActiveId] = useState<TabId>(TABS[0].id);
  // THE NUMBER counts up only on the first view of the default tab.
  const [switched, setSwitched] = useState(false);
  const [ownReportOpen, setOwnReportOpen] = useState(false);
  const controlled = reportOpen !== undefined;
  const isReportOpen = controlled ? reportOpen : ownReportOpen;
  const setReportOpen = (open: boolean) => {
    if (!controlled) setOwnReportOpen(open);
    onReportOpenChange?.(open);
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  const tab = TABS.find((x) => x.id === activeId) ?? TABS[0];

  const select = (id: TabId) => {
    if (id !== activeId) setSwitched(true);
    setActiveId(id);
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
    <div ref={rootRef} className="w-full">
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 pb-[72px] pt-12 sm:px-8 md:pb-24 md:pt-16 lg:grid-cols-12 lg:gap-8 lg:px-12 xl:pb-32">
        <div className="lg:sticky lg:top-28 lg:col-span-5">
          <h3
            data-rise=""
            style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)", lineHeight: 1.2, color: C.ink, textWrap: "balance" }}
          >
            One answer. <span style={{ color: C.inkMuted }}>The number behind it, the reason, and your next step.</span>
          </h3>
          <div data-rise="">
            <Lede className="mt-4 max-w-[56ch]">
              Every evaluation ends in the same four-part card, with a confidence score. When the data is too thin, the card is
              designed to say so instead of guessing.
            </Lede>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button variant="outlineLight" onClick={onGetStarted}>
                Try the sample
              </Button>
              {/* In the chapter the opener's primary action opens the report; standalone, this body offers it. */}
              {controlled ? null : (
                <Button variant="outlineLight" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
                  Open the full sample report
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6 lg:col-start-7">
          <div data-rise="" role="tablist" aria-label="Sample decisions" className="-m-1 flex flex-wrap gap-2 p-1">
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
                  className="mk-press min-h-[44px] shrink-0 whitespace-nowrap px-4 text-[14px]"
                  style={{
                    fontFamily: F.sans,
                    fontWeight: 600,
                    borderRadius: 2,
                    color: active ? C.white : C.ink,
                    backgroundColor: active ? C.ink : "transparent",
                    border: `1px solid ${active ? C.ink : C.hairlineOnLight}`,
                  }}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          <p data-rise="" className="mt-3 text-[13px]" style={{ fontFamily: F.sans, fontWeight: 500, color: C.inkMuted }}>
            Refinance ·{" "}
            <span style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.06em", textTransform: "uppercase" }}>Coming soon</span>
          </p>

          <div
            data-rise=""
            id="verdict-panel"
            role="tabpanel"
            aria-labelledby={`verdict-tab-${tab.id}`}
            tabIndex={0}
            className="mt-5 overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
            style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2, boxShadow: "0 1px 2px rgba(26,26,26,0.06), 0 40px 80px -48px rgba(26,26,26,0.45)" }}
          >
            <div key={tab.id} className="mk-swap">
              <CardMedia tab={tab} />
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 sm:px-8" style={{ backgroundColor: C.ivory, borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <div className="min-w-0">
                  <span className="block" style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>
                    {tab.label}
                  </span>
                  <span className="mt-0.5 block" style={{ fontFamily: F.mono, fontSize: "12px", color: C.inkMuted, fontVariantNumeric: "tabular-nums" }}>
                    {SAMPLE_PLACE}
                  </span>
                </div>
                <StatusTag tone="sample">{tab.tag ?? undefined}</StatusTag>
              </div>

              <div className="px-6 pb-2 sm:px-8">
                <SampleCardParts data={tab.card} countUp={!switched && tab.id === TABS[0].id} />
              </div>
            </div>
            <p className="px-6 py-4 text-[13px] sm:px-8" style={{ fontFamily: F.sans, lineHeight: 1.5, color: C.inkMuted, borderTop: `1px solid ${C.hairlineOnLight}` }}>
              Sample data on a sample home. An estimate, not an appraisal or financial advice.
            </p>
          </div>
        </div>
      </div>

      <SampleReportModal open={isReportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}
