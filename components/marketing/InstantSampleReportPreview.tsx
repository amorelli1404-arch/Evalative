"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import SampleReportModal from "./SampleReportModal";
import { Button, Eyebrow, Lede, SectionTitle, StatusTag, spacedFigure } from "./ui";

/**
 * components/marketing/InstantSampleReportPreview.tsx
 *
 * "The verdict": the product's actual output format, a four-part card
 * (VERDICT / THE NUMBER / THE REASON / THE NEXT STEP) plus a confidence
 * score. All figures are sample data and labelled as such; within each
 * card the numbers agree with each other.
 */

interface Verdict {
  id: string;
  tab: string;
  place: string;
  verdict: string;
  number: string;
  numberCaption: string;
  reason: string;
  next: string;
  confidence: number;
}

const VERDICTS: Verdict[] = [
  {
    id: "rent_vs_buy",
    tab: "Rent or buy",
    place: "Denver, CO",
    verdict: "Buying is favored",
    number: "+$18,900",
    numberCaption: "projected equity after 3 years vs. renting",
    reason: "Owning costs $212 a month less than renting a comparable home here, and closing costs are recovered after 2.1 years.",
    next: "Get two mortgage quotes and compare them with the rate this estimate assumes.",
    confidence: 88,
  },
  {
    id: "sell_vs_rent",
    tab: "Sell or rent",
    place: "Austin, TX",
    verdict: "Rent it out",
    number: "+$41,200",
    numberCaption: "projected advantage over selling now, after 3 years",
    reason: "Rent covers the mortgage with about $340 a month to spare, while selling costs would take roughly 7% of the equity.",
    next: "Price local property management before you list, and check your mortgage allows renting.",
    confidence: 79,
  },
  {
    id: "renovation_evaluation",
    tab: "Renovate or wait",
    place: "Springfield, OH",
    verdict: "Renovate the kitchen now",
    number: "+$18,400",
    numberCaption: "estimated value added, net of the project cost",
    reason: "Comparable remodels nearby recovered most of their cost, and local prices are rising faster than the national average.",
    next: "Collect three written contractor quotes and keep the project under the budget this estimate assumes.",
    confidence: 84,
  },
];

function Part({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-[132px_1fr] sm:gap-6" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
      <span style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: C.goldText, paddingTop: 3 }}>{label}</span>
      <div>{children}</div>
    </div>
  );
}

export default function InstantSampleReportPreview({ onGetStarted }: { onGetStarted: () => void }) {
  const [activeId, setActiveId] = useState(VERDICTS[0].id);
  const [reportOpen, setReportOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const v = VERDICTS.find((x) => x.id === activeId)!;

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = VERDICTS.length;
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setActiveId(VERDICTS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="verdict" aria-labelledby="verdict-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto grid w-full max-w-7xl items-start gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-12">
        <Reveal className="lg:sticky lg:top-28">
          <Eyebrow>The verdict</Eyebrow>
          <SectionTitle id="verdict-title" className="mt-5">
            One answer, the number behind it, and your next step.
          </SectionTitle>
          <Lede className="mt-5 max-w-[480px]">
            Most tools stop at a price estimate. Evalative is built to answer the question you actually have, show the math
            that decided it, and say how sure it is.
          </Lede>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="ink" onClick={onGetStarted}>
              Try it with your address
            </Button>
            <Button variant="outlineLight" onClick={() => setReportOpen(true)}>
              Open the sample report
            </Button>
          </div>
        </Reveal>

        <Reveal delayMs={100}>
          <div role="tablist" aria-label="Sample decisions" className="flex flex-wrap gap-2">
            {VERDICTS.map((x, i) => {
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
                  className="mk-press min-h-[44px] px-4 text-[14px]"
                  style={{
                    fontFamily: F.sans,
                    fontWeight: 600,
                    borderRadius: 2,
                    color: active ? C.white : C.ink,
                    backgroundColor: active ? C.ink : "transparent",
                    border: `1px solid ${active ? C.ink : C.hairlineOnLight}`,
                  }}
                >
                  {x.tab}
                </button>
              );
            })}
            <span className="inline-flex min-h-[44px] items-center gap-2 px-4 text-[14px]" style={{ fontFamily: F.sans, fontWeight: 600, color: "#8A8A8A", border: `1px dashed ${C.hairlineOnLight}`, borderRadius: 2 }}>
              Refinance
              <span style={{ fontFamily: F.mono, fontSize: "10px", letterSpacing: "0.08em", textTransform: "uppercase", color: C.goldText }}>Soon</span>
            </span>
          </div>

          <div
            id="verdict-panel"
            role="tabpanel"
            aria-labelledby={`verdict-tab-${v.id}`}
            className="mt-5"
            style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2, boxShadow: "0 1px 2px rgba(26,26,26,0.06), 0 40px 80px -48px rgba(26,26,26,0.45)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 sm:px-8" style={{ backgroundColor: C.ivory, borderBottom: `1px solid ${C.hairlineOnLight}` }}>
              <span style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>
                {v.tab} · {v.place}
              </span>
              <StatusTag tone="sample" />
            </div>

            <div key={v.id} className="mk-swap px-6 pb-2 sm:px-8">
              <Part label="Verdict">
                <p style={{ fontFamily: F.display, fontSize: "clamp(26px, 1.3rem + 1vw, 34px)", fontWeight: 600, lineHeight: 1.1, color: C.ink }}>{v.verdict}</p>
              </Part>
              <Part label="The number">
                <p className="key-underline inline-block" style={{ fontFamily: F.display, fontSize: "clamp(34px, 1.6rem + 1.8vw, 48px)", fontWeight: 600, lineHeight: 1, color: C.ink, fontVariantNumeric: "lining-nums tabular-nums" }}>
                  {spacedFigure(v.number)}
                </p>
                <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "14px", color: C.inkMuted }}>{v.numberCaption}</p>
              </Part>
              <Part label="The reason">
                <p style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.ink }}>{v.reason}</p>
              </Part>
              <Part label="Next step">
                <p style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.ink }}>{v.next}</p>
              </Part>
              <Part label="Confidence">
                <div className="flex items-center gap-4">
                  <div className="h-[6px] flex-1 overflow-hidden" style={{ backgroundColor: C.goldSoft, borderRadius: 2 }} role="img" aria-label={`Confidence ${v.confidence} percent`}>
                    <div className="mk-bar h-full" style={{ width: `${v.confidence}%`, backgroundColor: C.gold }} />
                  </div>
                  <span style={{ fontFamily: F.mono, fontSize: "15px", fontWeight: 500, color: C.ink }}>{v.confidence}%</span>
                </div>
                <p className="mt-2" style={{ fontFamily: F.sans, fontSize: "13px", color: C.inkMuted }}>
                  When the data is too thin, the card says &ldquo;not enough data&rdquo; instead of guessing.
                </p>
              </Part>
            </div>
            <p className="px-6 py-4 text-[12px] sm:px-8" style={{ fontFamily: F.sans, color: C.inkMuted, borderTop: `1px solid ${C.hairlineOnLight}` }}>
              Sample figures for illustration. An estimate, not an appraisal or financial advice.
            </p>
          </div>
        </Reveal>
      </div>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </section>
  );
}
