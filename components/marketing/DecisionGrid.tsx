"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/DecisionGrid.tsx
 *
 * The four decisions Evalative is built for. Refinance is not built yet
 * and is labelled "Coming soon".
 */
const DECISIONS = [
  {
    n: "01",
    question: "Renovate now, or wait?",
    weighs: "What the project costs against the value it adds when you sell.",
    answer: "Value added, net of cost",
    soon: false,
  },
  {
    n: "02",
    question: "Sell, or rent it out?",
    weighs: "Selling and investing the proceeds against keeping the home, with rent, costs and appreciation.",
    answer: "Advantage over 3 years",
    soon: false,
  },
  {
    n: "03",
    question: "Keep renting, or buy?",
    weighs: "Monthly cost of owning against renting a comparable home, including closing costs and break-even.",
    answer: "Monthly gap and break-even",
    soon: false,
  },
  {
    n: "04",
    question: "Refinance, or keep my rate?",
    weighs: "Today's rates and fees against your current loan, to see whether switching pays and when.",
    answer: "Savings and break-even month",
    soon: true,
  },
];

export default function DecisionGrid() {
  return (
    <section id="decisions" aria-labelledby="decisions-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <div>
            <Eyebrow>Four decisions</Eyebrow>
            <SectionTitle id="decisions-title" className="mt-5">
              Built for the calls that move the most money.
            </SectionTitle>
          </div>
          <p className="max-w-[460px] lg:justify-self-end" style={{ fontFamily: F.sans, fontSize: "16px", lineHeight: 1.65, color: C.inkMuted }}>
            Each decision has its own model. You answer a few plain questions, and the verdict comes back in the same
            four-part format every time.
          </p>
        </Reveal>

        <ol className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ borderTop: `1px solid ${C.ink}` }}>
          {DECISIONS.map((d, i) => (
            <Reveal
              as="li"
              key={d.n}
              delayMs={i * 70}
              className="flex flex-col py-7 sm:px-6 lg:first:pl-0"
              style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}
            >
              <div className="flex items-center justify-between gap-3">
                <span style={{ fontFamily: F.mono, fontSize: "13px", color: d.soon ? "#8A8A8A" : C.goldText }}>{d.n}</span>
                {d.soon && <StatusTag tone="soon">Coming soon</StatusTag>}
              </div>
              <h3 className="mt-6" style={{ fontFamily: F.display, fontSize: "26px", fontWeight: 600, lineHeight: 1.15, color: d.soon ? C.inkMuted : C.ink }}>
                {d.question}
              </h3>
              <p className="mt-4 flex-1" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
                {d.weighs}
              </p>
              <p className="mt-6 pt-4" style={{ borderTop: `1px dashed ${C.hairlineOnLight}`, fontFamily: F.sans, fontSize: "13px", color: C.ink }}>
                <span style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: C.inkMuted }}>You get </span>
                <span style={{ fontWeight: 600 }}>{d.answer}</span>
              </p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
