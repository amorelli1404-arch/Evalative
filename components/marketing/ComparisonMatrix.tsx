"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle } from "./ui";

interface Row {
  feature: string;
  typical: string;
  evalative: string;
}

// Kept general on purpose: no competitor is named, and every "typical"
// statement describes a common pattern, not a specific product.
const ROWS: Row[] = [
  { feature: "Question it answers", typical: "What is my home worth?", evalative: "Should I renovate, sell, rent or buy?" },
  { feature: "What you get", typical: "A price estimate", evalative: "A verdict, the number behind it, the reason and a next step" },
  { feature: "Uncertainty", typical: "A single figure or a range", evalative: "A confidence score, or “not enough data”" },
  { feature: "How it's paid for", typical: "Often supported by agent, lender or partner referrals", evalative: "Subscriptions only" },
];

export default function ComparisonMatrix() {
  return (
    <section id="compare" aria-labelledby="compare-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto grid w-full max-w-7xl items-start gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-12">
        <Reveal>
          <Eyebrow>A different question</Eyebrow>
          <SectionTitle id="compare-title" className="mt-5">
            A home-value estimate is not a decision.
          </SectionTitle>
          <Lede className="mt-5 max-w-[420px]">
            Free estimate tools are useful for a ballpark price. Evalative starts where they stop: what you should do about it.
          </Lede>
        </Reveal>

        <Reveal delayMs={100}>
          <dl className="sm:hidden" style={{ borderTop: `1px solid ${C.ink}` }}>
            {ROWS.map((r) => (
              <div key={r.feature} className="py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <dt style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>{r.feature}</dt>
                <dd className="mt-3 grid grid-cols-[96px_1fr] gap-x-3 gap-y-2" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.5 }}>
                  <span style={{ fontFamily: F.mono, fontSize: "10.5px", letterSpacing: "0.08em", textTransform: "uppercase", color: C.inkMuted, paddingTop: 3 }}>Typical tools</span>
                  <span style={{ color: C.inkMuted }}>{r.typical}</span>
                  <span style={{ fontFamily: F.mono, fontSize: "10.5px", letterSpacing: "0.08em", textTransform: "uppercase", color: C.goldText, paddingTop: 3 }}>Evalative</span>
                  <span style={{ color: C.ink, fontWeight: 500 }}>{r.evalative}</span>
                </dd>
              </div>
            ))}
          </dl>
          <table className="hidden w-full border-collapse sm:table">
            <caption className="sr-only">How typical free home-value tools compare with Evalative</caption>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.ink}` }}>
                <th scope="col" className="w-[28%] pb-4 text-left">
                  <span className="sr-only">Aspect</span>
                </th>
                <th scope="col" className="pb-4 pr-4 text-left align-bottom" style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 500, color: C.inkMuted }}>
                  Typical free estimate tools
                </th>
                <th scope="col" className="pb-4 text-left align-bottom" style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 500, color: C.goldText }}>
                  Evalative
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.feature} style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <th scope="row" className="py-5 pr-4 text-left align-top" style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>
                    {r.feature}
                  </th>
                  <td className="py-5 pr-6 align-top" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: C.inkMuted }}>
                    {r.typical}
                  </td>
                  <td className="py-5 align-top" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, fontWeight: 500, color: C.ink }}>
                    {r.evalative}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[12px]" style={{ fontFamily: F.sans, color: C.inkMuted }}>
            The Evalative column describes the product design. <a href="#roadmap" className="underline underline-offset-2">See what works today</a>.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
