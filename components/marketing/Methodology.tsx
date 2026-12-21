"use client";

import { useRef } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { DestinationsStrip } from "./Destinations";
import { Lede, StatusTag } from "./ui";
import RuleDraw from "./motion/RuleDraw";
import { useStaggerRise } from "./motion/StaggerRise";

/**
 * components/marketing/Methodology.tsx
 *
 * The body of chapter 05 "How it works" (build-spec §1, §6 WP-E). The
 * chapter wrapper (chapters/ChMethod.tsx) supplies the section, the h2,
 * the aerial photo and the "See it on the sample home" action; the old
 * section headline is an h3 here.
 *
 * How a verdict is made (design brief §2.7): the engine design. Formulas
 * compute every number; in the live version a language model will only
 * phrase the card, and a validator will check its numbers against the
 * formula output. Neither the AI writing nor the validator runs today: the
 * demo always uses a plain template. The data sources are planned, not
 * connected, and the line "None of these is connected yet" stays visible
 * here (chapters.md §1.2). The tense of every step below is deliberate;
 * keep it.
 *
 * Motion: the timeline's 1px rule draws top to bottom tied to scroll
 * (RuleDraw orientation "y", scrub: the chapter's one scrubbed layer, so
 * the opener photo has no parallax); steps, the sources block and the
 * strip rise in (StaggerRise). Reduced motion, the failsafe or no JS: the
 * rule is drawn and everything is in place.
 *
 * Closes with the Destinations photo strip (Destinations.tsx).
 */

interface Step {
  title: string;
  body: string;
  /** Not built yet: tagged "Coming next" and drawn with a hollow marker. */
  next?: boolean;
}

const STEPS: Step[] = [
  {
    title: "You describe the home and your plans.",
    body: "In the live version, the address will only locate the home and its local data. The demo doesn\u2019t look addresses up.",
  },
  {
    title: "Formulas compute every figure.",
    body: "Each decision has its own formulas, covered by automated tests. Their accuracy against real sales hasn\u2019t been tested yet; that test is next on our list.",
  },
  {
    title: "A confidence score is attached.",
    body: "Confidence is designed to reflect how much recent local data supports the number. Below a minimum, the card will say \u201cnot enough data\u201d instead. In the demo, the score is a sample.",
  },
  {
    title: "AI writes the four-part card.",
    body: "The language model is designed to only phrase the result. It never sees an empty slot it could fill with a guess.",
    next: true,
  },
  {
    title: "A validator will check the words.",
    body: "Every number in the text will be matched against the formula output; on any mismatch, a plain template is used. Today the demo always uses the plain template.",
    next: true,
  },
];

const SOURCES = [
  { name: "FRED", what: "Mortgage rates" },
  { name: "Zillow Research", what: "Home price and rent indices" },
  { name: "Redfin Data Center", what: "Market trends" },
  { name: "BLS", what: "Construction costs" },
  { name: "U.S. Census Bureau", what: "Housing characteristics" },
];

function Timeline() {
  // The rule is a sibling of the <ol> (an <ol> may only contain <li>s), so
  // RuleDraw's scrub trigger is this wrapper: it draws as the steps pass.
  return (
    <div className="relative">
      <RuleDraw orientation="y" scrub className="absolute bottom-2 left-[3px] top-2 w-px" color={C.ink} />
      <ol className="relative" aria-label="Five steps from your answers to a verdict">
        {STEPS.map((s, i) => (
          <li key={s.title} data-rise="" className="relative pb-10 pl-8 last:pb-0 sm:pl-10">
            <span
              aria-hidden="true"
              className="absolute left-0 top-[6px] h-[7px] w-[7px]"
              style={{ backgroundColor: s.next ? C.white : C.ink, border: `1px solid ${C.ink}` }}
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span style={{ fontFamily: F.mono, fontSize: "13px", fontWeight: 500, letterSpacing: "0.08em", color: s.next ? C.inkMuted : C.goldText, fontVariantNumeric: "tabular-nums" }}>
                <span className="sr-only">Step </span>
                {String(i + 1).padStart(2, "0")}
              </span>
              {s.next && <StatusTag tone="soon" />}
            </div>
            <h4 className="mt-3" style={{ fontFamily: F.display, fontSize: "clamp(1.25rem, 1.1rem + 0.5vw, 1.5rem)", fontWeight: 600, lineHeight: 1.2, color: C.ink, textWrap: "balance" }}>
              {s.title}
            </h4>
            <p className="mt-2 max-w-[56ch]" style={{ fontFamily: F.sans, fontSize: "16px", lineHeight: 1.65, color: C.inkMuted, textWrap: "pretty" }}>
              {s.body}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Methodology({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef} className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12 ${className}`}>
      <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-x-20 lg:gap-y-12">
        {/* Old headline (now an h3) and lede: first on every screen size. */}
        <div data-rise="" className="lg:col-start-1 lg:row-start-1">
          <h3
            id="method-title"
            style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)", lineHeight: 1.2, color: C.ink, textWrap: "balance" }}
          >
            Formulas do the math. <span style={{ color: C.inkMuted }}>AI will only write it up.</span>
          </h3>
          <Lede className="mt-4 max-w-[56ch]">
            Language models explain well and calculate badly, so in Evalative they never decide a number. Below is the
            engine design. Today&apos;s demo runs the formulas on a fixed sample home, with plain templates instead of AI
            writing.
          </Lede>
        </div>

        {/* Timeline: right column on desktop, second on mobile. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Timeline />
        </div>

        {/* Planned data sources: under the heading on desktop, after the timeline on mobile. */}
        <div data-rise="" className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${C.ink}` }}>
            <h4 id="method-sources-title" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase", color: C.ink }}>
              Planned public US data sources
            </h4>
            <StatusTag tone="soon" />
          </div>
          <ul aria-labelledby="method-sources-title">
            {SOURCES.map((s) => (
              <li key={s.name} className="flex items-baseline justify-between gap-4 py-3" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <span style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{s.name}</span>
                <span className="text-right" style={{ fontFamily: F.sans, fontSize: "14px", color: C.inkMuted }}>
                  {s.what}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.inkMuted }}>
            None of these is connected yet. Today&apos;s demo uses one fixed sample home.
          </p>
        </div>
      </div>

      {/* The strip reveals its own photos (Destinations.tsx), so it is not a data-rise item. */}
      <div className="mt-16 pt-10 md:mt-20" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
        <DestinationsStrip />
      </div>
    </div>
  );
}
