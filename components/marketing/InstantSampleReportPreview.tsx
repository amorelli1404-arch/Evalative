"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { SAMPLES, SAMPLE_ORDER, type SampleDecision } from "../../lib/marketingSamples";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import SampleReportModal from "./SampleReportModal";
import { SAMPLE_PHOTOS, SAMPLE_PLACE, SampleCardParts, THIN_DATA_SAMPLE, toCardContent, type SampleCardContent } from "./SampleEvaluations";
import { Button, Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/InstantSampleReportPreview.tsx
 *
 * "The verdict": the product's output format, a four-part card
 * (VERDICT / THE NUMBER / THE REASON / THE NEXT STEP) plus a confidence
 * score, on the sample home. Every figure comes from lib/marketingSamples.ts,
 * which runs the same demo engine the interactive demo uses, so the numbers
 * here always match what a visitor gets from the demo. A fourth tab shows
 * how a refusal ("not enough data") looks.
 *
 * The former "Example verdicts" band (SampleEvaluations) is merged in: its
 * photos are now the image header of each decision tab.
 */

type TabId = SampleDecision | "thin_data";

interface Tab {
  id: TabId;
  label: string;
  card: SampleCardContent;
  photo: { src: string; alt: string } | null;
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
      <img src={tab.photo.src} alt={tab.photo.alt} width={900} height={506} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      <figcaption
        className="absolute bottom-3 left-3 px-2 py-1"
        style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.06em", textTransform: "uppercase", color: C.onDark, backgroundColor: "rgba(26,26,26,0.82)", borderRadius: 2 }}
      >
        Representative photo
      </figcaption>
    </figure>
  );
}

export default function InstantSampleReportPreview({ onGetStarted }: { onGetStarted: () => void }) {
  const [activeId, setActiveId] = useState<TabId>(TABS[0].id);
  const [reportOpen, setReportOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = TABS.find((x) => x.id === activeId) ?? TABS[0];

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = TABS.length;
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setActiveId(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="verdict" aria-labelledby="verdict-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 py-[72px] sm:px-8 md:py-24 lg:grid-cols-12 lg:gap-8 lg:px-12 xl:py-32">
        <Reveal className="lg:sticky lg:top-28 lg:col-span-5">
          <Eyebrow>The verdict</Eyebrow>
          <SectionTitle id="verdict-title" className="mt-5">
            One answer. <span style={{ color: C.inkMuted }}>The number behind it, the reason, and your next step.</span>
          </SectionTitle>
          <Lede className="mt-5 max-w-[56ch]">
            Every evaluation ends in the same four-part card, with a confidence score. When the data is too thin, the card is
            designed to say so instead of guessing.
          </Lede>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button variant="ink" onClick={onGetStarted}>
              Try the sample demo
            </Button>
            <Button variant="outlineLight" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
              Open the full sample report
            </Button>
          </div>
        </Reveal>

        <Reveal delayMs={100} className="min-w-0 lg:col-span-6 lg:col-start-7">
          <div role="tablist" aria-label="Sample decisions" className="-m-1 flex flex-wrap gap-2 p-1">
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
                  onClick={() => setActiveId(x.id)}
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
          <p className="mt-3 text-[13px]" style={{ fontFamily: F.sans, fontWeight: 500, color: C.inkMuted }}>
            Refinance ·{" "}
            <span style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.06em", textTransform: "uppercase" }}>Coming soon</span>
          </p>

          <div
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
                <SampleCardParts data={tab.card} />
              </div>
            </div>
            <p className="px-6 py-4 text-[13px] sm:px-8" style={{ fontFamily: F.sans, lineHeight: 1.5, color: C.inkMuted, borderTop: `1px solid ${C.hairlineOnLight}` }}>
              Sample data on a sample home. An estimate, not an appraisal or financial advice.
            </p>
          </div>
        </Reveal>
      </div>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </section>
  );
}
