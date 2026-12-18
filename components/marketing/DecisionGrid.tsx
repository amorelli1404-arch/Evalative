"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag } from "./ui";

/**
 * components/marketing/DecisionGrid.tsx
 *
 * The four decisions Evalative is built for (design brief §2.5). Refinance
 * is not built yet: it is labelled "Coming soon" and says what it will do,
 * in the future tense, instead of what it weighs today. Inputs that the
 * demo engine holds fixed (local trend, appreciation) say so in the row.
 */

interface Decision {
  n: string;
  question: string;
  weighs?: string;
  gets?: string;
  /** Not built yet. Replaces "It weighs" / "You get". */
  soonText?: string;
}

const DECISIONS: Decision[] = [
  {
    n: "01",
    question: "Renovate now, or wait?",
    weighs: "Project cost, the share of cost a project typically recovers, your local price trend (a fixed sample value in the demo).",
    gets: "Value added vs. cost, and a go / wait / skip verdict.",
  },
  {
    n: "02",
    question: "Sell, or rent it out?",
    weighs: "Sale proceeds after selling costs, rent after expenses, local appreciation (a fixed sample value in the demo), your time horizon.",
    gets: "Which path leaves you further ahead, and by how much.",
  },
  {
    n: "03",
    question: "Keep renting, or buy?",
    weighs: "Rent, purchase price, rate, down payment, taxes, insurance, upkeep, selling costs later.",
    gets: "Which costs less over your horizon, and by how much.",
  },
  {
    n: "04",
    question: "Refinance, or keep my rate?",
    soonText: "Planned. It will compare your current loan with a new one, closing costs included.",
  },
];

const label = { fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase" as const, color: C.inkMuted };

export default function DecisionGrid() {
  return (
    <section id="decisions" aria-labelledby="decisions-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <div>
            <Eyebrow>Four decisions</Eyebrow>
            <SectionTitle id="decisions-title" className="mt-5">
              One method. <span style={{ color: C.inkMuted }}>Four of the biggest calls a homeowner makes.</span>
            </SectionTitle>
          </div>
          <Lede className="max-w-[56ch] lg:justify-self-end">
            Each decision has its own formulas. You answer a few plain questions, and the verdict comes back in the same
            four-part format: the verdict, the number, the reason and the next step. Today the demo runs them on a sample
            home.
          </Lede>
        </Reveal>

        <ol className="mt-12 grid grid-cols-1 lg:grid-cols-4" style={{ borderTop: `1px solid ${C.ink}` }}>
          {DECISIONS.map((d, i) => {
            const soon = Boolean(d.soonText);
            return (
              <Reveal
                as="li"
                key={d.n}
                delayMs={i * 60}
                className="group relative flex flex-col py-7 lg:px-6 lg:first:pl-0 lg:last:pr-0"
                style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}
              >
                {/* Gold 2px rule on hover, fine pointers only. Decorative. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 top-[-1px] h-[2px] origin-left scale-x-0 transition-transform duration-300 ease-out lg:left-6 lg:group-first:left-0 lg:group-last:right-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-x-100"
                  style={{ backgroundColor: C.gold }}
                />
                <div className="flex min-h-[24px] items-center justify-between gap-3">
                  <span style={{ fontFamily: F.mono, fontSize: "13px", fontWeight: 500, color: soon ? C.inkMuted : C.goldText, fontVariantNumeric: "tabular-nums" }}>
                    {d.n}
                  </span>
                  {soon && <StatusTag tone="soon">Coming soon</StatusTag>}
                </div>
                <h3
                  className="mt-5"
                  style={{ fontFamily: F.display, fontSize: "24px", fontWeight: 600, lineHeight: 1.2, color: soon ? C.inkMuted : C.ink, textWrap: "balance" }}
                >
                  {d.question}
                </h3>

                {soon ? (
                  <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
                    {d.soonText}
                  </p>
                ) : (
                  <dl className="mt-4 flex flex-1 flex-col">
                    <dt style={label}>It weighs</dt>
                    <dd className="mt-1.5 flex-1" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
                      {d.weighs}
                    </dd>
                    <dt className="mt-5 pt-4" style={{ ...label, borderTop: `1px dashed ${C.hairlineOnLight}` }}>
                      You get
                    </dt>
                    <dd className="mt-1.5" style={{ fontFamily: F.mono, fontSize: "13px", lineHeight: 1.5, color: C.ink }}>
                      {d.gets}
                    </dd>
                  </dl>
                )}
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
