"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { DestinationsStrip } from "./Destinations";
import { useScrollReveal } from "./useScrollReveal";
import { Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/Methodology.tsx
 *
 * How a verdict is made (design brief §2.7): the engine design. Formulas
 * compute every number; in the live version a language model will only
 * phrase the card, and a validator will check its numbers against the
 * formula output. Neither the AI writing nor the validator runs today: the
 * demo always uses a plain template. The data sources are planned, not
 * connected. The tense of every step below is deliberate; keep it.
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
    body: "Each decision has its own formulas, covered by automated tests. Their accuracy against real sales hasn\u2019t been tested yet; that test is on the roadmap.",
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
  // Observe the list itself (never the clipped rule), then draw the 1px ink
  // rule top to bottom once. Without JS the rule is simply there; under
  // reduced motion the global override makes the change instant.
  const { ref, isRevealed } = useScrollReveal<HTMLOListElement>();
  return (
    <ol ref={ref} className="relative" aria-label="Five steps from your answers to a verdict">
      <span
        aria-hidden="true"
        className={`reveal reveal--clip absolute bottom-2 left-[3px] top-2 w-px ${isRevealed ? "reveal--visible" : ""}`}
        style={{ backgroundColor: C.ink, transitionDuration: "900ms" }}
      />
      {STEPS.map((s, i) => (
        <Reveal as="li" key={s.title} delayMs={150 + i * 90} className="relative pb-10 pl-8 last:pb-0 sm:pl-10">
          <span
            aria-hidden="true"
            className="absolute left-0 top-[6px] h-[7px] w-[7px]"
            style={{ backgroundColor: s.next ? C.ivory : C.ink, border: `1px solid ${C.ink}` }}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span style={{ fontFamily: F.mono, fontSize: "13px", fontWeight: 500, letterSpacing: "0.08em", color: s.next ? C.inkMuted : C.goldText, fontVariantNumeric: "tabular-nums" }}>
              <span className="sr-only">Step </span>
              {String(i + 1).padStart(2, "0")}
            </span>
            {s.next && <StatusTag tone="soon" />}
          </div>
          <h3 className="mt-3" style={{ fontFamily: F.display, fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)", fontWeight: 600, lineHeight: 1.2, color: C.ink, textWrap: "balance" }}>
            {s.title}
          </h3>
          <p className="mt-2 max-w-[56ch]" style={{ fontFamily: F.sans, fontSize: "16px", lineHeight: 1.65, color: C.inkMuted, textWrap: "pretty" }}>
            {s.body}
          </p>
        </Reveal>
      ))}
    </ol>
  );
}

export default function Methodology() {
  return (
    <section id="how-it-works" aria-labelledby="method-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-x-20 lg:gap-y-12">
          {/* Heading and lede: first on every screen size. */}
          <Reveal className="lg:col-start-1 lg:row-start-1">
            <Eyebrow>How a verdict is made</Eyebrow>
            <SectionTitle id="method-title" className="mt-5">
              Formulas do the math. <span style={{ color: C.inkMuted }}>AI will only write it up.</span>
            </SectionTitle>
            <Lede className="mt-5 max-w-[56ch]">
              Language models explain well and calculate badly, so in Evalative they never decide a number. Below is the
              engine design. Today&apos;s demo runs the formulas on a fixed sample home, with plain templates instead of AI
              writing.
            </Lede>
          </Reveal>

          {/* Timeline: right column on desktop, second on mobile. */}
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Timeline />
          </div>

          {/* Planned data sources: under the heading on desktop, after the timeline on mobile. */}
          <Reveal className="lg:col-start-1 lg:row-start-2 lg:self-start">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <h3 id="method-sources-title" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase", color: C.ink }}>
                Planned public US data sources
              </h3>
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
          </Reveal>
        </div>

        <Reveal className="mt-16 pt-10 md:mt-20" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
          <DestinationsStrip />
        </Reveal>
      </div>
    </section>
  );
}
