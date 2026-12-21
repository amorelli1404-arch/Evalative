"use client";

import { useRef, type CSSProperties } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import RuleDraw from "./motion/RuleDraw";
import { useStaggerRise } from "./motion/StaggerRise";

/**
 * components/marketing/ComparisonMatrix.tsx
 *
 * The comparison inside chapter 06 "Independent by design", re-skinned for
 * ink (build-spec §1, §6 WP-E): its "How it's paid for" row is the bridge
 * from the independence statement. It keeps the inner id `compare`; the
 * old section headline is an h3.
 *
 * A factual, neutral contrast (design brief §2.9, fixes C20–C21). No
 * competitor is named, and the "typical" column describes a common
 * pattern, not a specific product. The Evalative column describes the
 * product design; the footnote says so and points at "What works today"
 * (#works-today, the FAQ item that replaced the roadmap).
 *
 * On ink the Evalative column is framed by a 1px gold line instead of the
 * old goldSoft fill. Contrast on #1A1A1A: onDark 16:1, onDarkMuted 6.9:1,
 * gold 8.3:1.
 *
 * Motion: the rule at the head of the comparison draws once (RuleDraw);
 * the heading block and the rows rise in (StaggerRise). Reduced motion,
 * the failsafe or no JS: final state. The root paints ink itself so the
 * block stays readable wherever it is rendered.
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
const GOLD_LINE = `1px solid ${C.gold}`;
const ROW_LINE = `1px solid ${C.navyHairline}`;

/** Borders of an Evalative-column cell: gold on both sides, plus top on the header and bottom on the last row. */
function frame(position: "head" | "body" | "last"): CSSProperties {
  return {
    borderLeft: GOLD_LINE,
    borderRight: GOLD_LINE,
    borderTop: position === "head" ? GOLD_LINE : undefined,
    borderBottom: position === "last" ? GOLD_LINE : position === "body" ? ROW_LINE : undefined,
  };
}

export default function ComparisonMatrix({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div id="compare" ref={rootRef} className={`mk-focus-dark w-full ${className}`} style={{ backgroundColor: C.navy }}>
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-12">
        <div data-rise="">
          <h3
            id="compare-title"
            style={{
              fontFamily: F.display,
              fontWeight: 600,
              fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)",
              lineHeight: 1.2,
              color: C.onDark,
              textWrap: "balance",
            }}
          >
            Most tools price the house. <span style={{ color: C.onDarkMuted }}>Evalative weighs the decision.</span>
          </h3>
          <p className="mt-4 max-w-[56ch]" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: C.onDarkMuted, textWrap: "pretty" }}>
            Free estimate tools are useful for a ballpark price. Evalative starts where they stop: what you should do about it.
          </p>
        </div>

        <div>
          {/* The comparison's head rule draws once. */}
          <RuleDraw className="h-px w-full" color={C.onDarkMuted} />

          {/* Mobile: stacked definition cards, one per row. No horizontal scrolling. */}
          <dl className="sm:hidden">
            {ROWS.map((r) => (
              <div key={r.feature} data-rise="" className="py-5" style={{ borderBottom: ROW_LINE }}>
                <dt style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.onDark }}>{r.feature}</dt>
                <dd className="mt-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55 }}>
                  <span className="block" style={{ ...colLabel, color: C.onDarkMuted }}>
                    Typical free estimate tools
                  </span>
                  <span className="mt-1 block" style={{ color: C.onDarkMuted }}>
                    {r.typical}
                  </span>
                </dd>
                <dd className="mt-3 px-4 py-3" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, border: GOLD_LINE, borderRadius: 2 }}>
                  <span className="block" style={{ ...colLabel, color: C.gold }}>
                    Evalative
                  </span>
                  <span className="mt-1 block" style={{ color: C.onDark, fontWeight: 500 }}>
                    {r.evalative}
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          {/* Desktop: a real table with the Evalative column framed in gold. */}
          <table className="hidden w-full sm:table" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <caption className="pb-4 pt-4 text-left" style={{ ...colLabel, color: C.onDarkMuted }}>
              Typical free estimate tools compared with Evalative
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-[26%] pb-4 pr-4 text-left align-bottom" style={{ ...colLabel, color: C.onDarkMuted, borderBottom: `1px solid ${C.onDarkMuted}` }}>
                  Aspect
                </th>
                <th scope="col" className="pb-4 pr-6 text-left align-bottom" style={{ ...colLabel, color: C.onDarkMuted, borderBottom: `1px solid ${C.onDarkMuted}` }}>
                  Typical free estimate tools
                </th>
                <th scope="col" className="px-5 pb-4 pt-4 text-left align-bottom" style={{ ...colLabel, color: C.gold, ...frame("head"), borderBottom: ROW_LINE }}>
                  Evalative
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => {
                const last = i === ROWS.length - 1;
                return (
                  <tr key={r.feature} data-rise="">
                    <th
                      scope="row"
                      className="py-5 pr-4 text-left align-top"
                      style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.onDark, borderBottom: ROW_LINE }}
                    >
                      {r.feature}
                    </th>
                    <td className="py-5 pr-6 align-top" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: C.onDarkMuted, borderBottom: ROW_LINE }}>
                      {r.typical}
                    </td>
                    <td
                      className="px-5 py-5 align-top"
                      style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, fontWeight: 500, color: C.onDark, ...frame(last ? "last" : "body") }}
                    >
                      {r.evalative}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "13px", fontWeight: 500, lineHeight: 1.5, color: C.onDarkMuted }}>
            The Evalative column describes the product design; today it runs on sample data.{" "}
            <a href="#works-today" className="inline-flex min-h-[44px] items-center gap-1 underline underline-offset-2" style={{ color: C.onDark }}>
              See what works today
              <span aria-hidden="true">&darr;</span>
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
