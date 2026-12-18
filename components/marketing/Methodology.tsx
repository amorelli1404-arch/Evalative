"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/Methodology.tsx
 *
 * How a verdict is made: the engine design. Formulas compute every
 * number; the language model only writes the card; a validator checks
 * the text against the formula output. The data sources are planned, not
 * connected, and are labelled that way.
 */

const STEPS = [
  {
    title: "You answer a few plain questions",
    body: "About the property and your plans. The address is used to place the home on a map, never to set a price.",
  },
  {
    title: "Formulas compute every number",
    body: "Each decision has its own tested formulas. They produce every figure on the card. The AI never invents a number.",
  },
  {
    title: "AI writes the card, nothing more",
    body: "A language model turns the result into four parts: the verdict, the number, the reason and the next step.",
  },
  {
    title: "A validator checks the words",
    body: "Every number in the text is matched against the formula output. On any mismatch, a plain template is used instead.",
  },
  {
    title: "Confidence, or “not enough data”",
    body: "Each verdict carries a confidence score. When the data is too thin, it says so rather than showing a guess.",
  },
];

const SOURCES = [
  { name: "FRED", what: "Mortgage rates and economic series" },
  { name: "Zillow Research", what: "Home value and rent indexes" },
  { name: "Redfin Data Center", what: "Sales, prices and inventory" },
  { name: "BLS", what: "Construction and material cost indexes" },
  { name: "U.S. Census Bureau", what: "Housing and vacancy data" },
];

export default function Methodology() {
  return (
    <section id="how-it-works" aria-labelledby="method-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto grid w-full max-w-7xl gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20 lg:px-12">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <Eyebrow>How a verdict is made</Eyebrow>
          <SectionTitle id="method-title" className="mt-5">
            Formulas do the math. AI only writes it up.
          </SectionTitle>
          <Lede className="mt-5 max-w-[480px]">
            Language models are good at explaining and bad at arithmetic, so Evalative never lets one decide a number.
            This is the engine design; today&apos;s demo runs it on sample inputs while live data is connected.
          </Lede>

          <div className="mt-10">
            <div className="flex items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${C.ink}` }}>
              <span style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: C.ink }}>Public US data sources</span>
              <StatusTag tone="soon">Being connected</StatusTag>
            </div>
            <ul>
              {SOURCES.map((s) => (
                <li key={s.name} className="flex items-baseline justify-between gap-4 py-3" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <span style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{s.name}</span>
                  <span className="text-right" style={{ fontFamily: F.sans, fontSize: "14px", color: C.inkMuted }}>
                    {s.what}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <ol className="relative">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delayMs={i * 60} className="relative grid grid-cols-[48px_1fr] gap-5 pb-10 last:pb-0 sm:grid-cols-[64px_1fr]">
              <span className="relative flex flex-col items-center">
                <span
                  className="flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14"
                  style={{ border: `1px solid ${i === 1 ? C.gold : C.hairlineOnLight}`, backgroundColor: i === 1 ? C.goldSoft : C.white, borderRadius: 999, fontFamily: F.mono, fontSize: "14px", color: C.ink }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                {i < STEPS.length - 1 && <span aria-hidden="true" className="mt-2 w-px flex-1" style={{ backgroundColor: C.hairlineOnLight }} />}
              </span>
              <div className="pt-2 sm:pt-3">
                <h3 style={{ fontFamily: F.display, fontSize: "24px", fontWeight: 600, lineHeight: 1.2, color: C.ink }}>{s.title}</h3>
                <p className="mt-2 max-w-[520px]" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.65, color: C.inkMuted }}>
                  {s.body}
                </p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
