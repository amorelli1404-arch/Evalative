import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle } from "./ui";

/**
 * components/marketing/ComparisonMatrix.tsx
 *
 * A factual, neutral contrast (design brief §2.9, fixes C20–C21). No
 * competitor is named, and the "typical" column describes a common
 * pattern, not a specific product. The Evalative column describes the
 * product design; the footnote says so and points at the roadmap.
 */

interface Row {
  feature: string;
  typical: string;
  evalative: string;
}

const ROWS: Row[] = [
  { feature: "Question it answers", typical: "What is my home worth?", evalative: "Should I renovate, sell, rent or buy? (Refinance coming soon)" },
  { feature: "What you get", typical: "A price estimate", evalative: "A verdict, the number behind it, the reason and a next step" },
  { feature: "Uncertainty", typical: "A single figure or a range", evalative: "A confidence score, or \u201cnot enough data\u201d" },
  {
    feature: "How it\u2019s paid for",
    typical: "Varies; often free and supported by advertising, referrals or related services",
    evalative: "Subscriptions. No commissions or referral fees. Paid plans aren\u2019t open yet.",
  },
];

const colLabel = { fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.08em", textTransform: "uppercase" as const, fontWeight: 500 };

export default function ComparisonMatrix() {
  return (
    <section id="compare" aria-labelledby="compare-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 py-[72px] sm:px-8 md:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-12 xl:py-32">
        <Reveal>
          <Eyebrow>A different question</Eyebrow>
          <SectionTitle id="compare-title" className="mt-5">
            Most tools price the house. <span style={{ color: C.inkMuted }}>Evalative weighs the decision.</span>
          </SectionTitle>
          <Lede className="mt-5 max-w-[56ch]">
            Free estimate tools are useful for a ballpark price. Evalative starts where they stop: what you should do about it.
          </Lede>
        </Reveal>

        <Reveal delayMs={100}>
          {/* Mobile: stacked definition cards, one per row. No horizontal scrolling. */}
          <dl className="sm:hidden" style={{ borderTop: `1px solid ${C.ink}` }}>
            {ROWS.map((r) => (
              <div key={r.feature} className="py-5" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <dt style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{r.feature}</dt>
                <dd className="mt-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55 }}>
                  <span className="block" style={{ ...colLabel, color: C.inkMuted }}>
                    Typical free estimate tools
                  </span>
                  <span className="mt-1 block" style={{ color: C.inkMuted }}>
                    {r.typical}
                  </span>
                </dd>
                <dd className="mt-3 px-4 py-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, backgroundColor: C.goldSoft, borderRadius: 2 }}>
                  <span className="block" style={{ ...colLabel, color: C.goldText }}>
                    Evalative
                  </span>
                  <span className="mt-1 block" style={{ color: C.ink, fontWeight: 500 }}>
                    {r.evalative}
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          {/* Desktop: a real table with the Evalative column highlighted. */}
          <table className="hidden w-full border-collapse sm:table">
            <caption className="pb-4 text-left" style={{ ...colLabel, color: C.inkMuted }}>
              Typical free estimate tools compared with Evalative
            </caption>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.ink}` }}>
                <th scope="col" className="w-[26%] pb-4 pr-4 text-left align-bottom" style={{ ...colLabel, color: C.inkMuted }}>
                  Aspect
                </th>
                <th scope="col" className="pb-4 pr-6 text-left align-bottom" style={{ ...colLabel, color: C.inkMuted }}>
                  Typical free estimate tools
                </th>
                <th scope="col" className="px-5 pb-4 pt-4 text-left align-bottom" style={{ ...colLabel, color: C.goldText, backgroundColor: C.goldSoft }}>
                  Evalative
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.feature} style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                  <th scope="row" className="py-5 pr-4 text-left align-top" style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>
                    {r.feature}
                  </th>
                  <td className="py-5 pr-6 align-top" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: C.inkMuted }}>
                    {r.typical}
                  </td>
                  <td className="px-5 py-5 align-top" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, fontWeight: 500, color: C.ink, backgroundColor: C.goldSoft }}>
                    {r.evalative}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "13px", fontWeight: 500, lineHeight: 1.5, color: C.inkMuted }}>
            The Evalative column describes the product design; today it runs on sample data.{" "}
            <a
              href="#roadmap"
              className="inline-flex min-h-[44px] items-center gap-1 underline underline-offset-2"
              style={{ color: C.ink }}
            >
              See what works today
              <span aria-hidden="true">&darr;</span>
            </a>
          </p>
        </Reveal>
      </div>
    </section>
  );
}
