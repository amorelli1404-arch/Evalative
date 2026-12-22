"use client";

import { useRef, type CSSProperties } from "react";
import { useSeen } from "./cards/useSeen";
import { useStaggerRise } from "./motion/StaggerRise";
import "./independence.css";

/**
 * components/marketing/ComparisonMatrix.tsx
 *
 * The comparison inside chapter 05 "Independent by design". It keeps the
 * inner id `compare`; its "How it's paid for" row is the bridge from the
 * independence statement.
 *
 * A factual, neutral contrast (design brief §2.9, fixes C20-C21). No
 * competitor is named, and the "typical" column describes a common
 * pattern, not a specific product. The Evalative column describes the
 * product design; the footnote says so and points at "What works today"
 * (#works-today, the FAQ item that replaced the roadmap).
 *
 * Two houses wall to wall, at night, each under the sentence that names it.
 * A storey is a row of the table, a window an answer. In the one that prices
 * the house a single light is on: the estimate, which those tools are good
 * for. It is a real table at every width: the name of a storey is the header
 * of its row group, so the two answers have the full width of a phone.
 *
 * Motion: when the houses are first seen the lights come on, storey by
 * storey (independence.css). Reduced motion, the failsafe or no JS: on.
 */

interface Row {
  feature: string;
  typical: string;
  evalative: string;
  /** What the free tools do well: a light in their house too. */
  shared?: boolean;
}

const ROWS: Row[] = [
  {
    feature: "Question it answers",
    typical: "What is my home worth?",
    evalative: "Should I renovate, sell, rent or buy? (Refinance coming soon)",
  },
  {
    feature: "What you get",
    typical: "A price estimate",
    evalative: "A verdict, the number behind it, the reason and a next step",
    shared: true,
  },
  { feature: "Uncertainty", typical: "A single figure or a range", evalative: "A confidence score, or \u201cnot enough data\u201d" },
  {
    feature: "How it\u2019s paid for",
    typical: "Varies; often free and supported by advertising, referrals or related services",
    evalative: "Subscriptions. No commissions or referral fees. Paid plans aren\u2019t open yet.",
  },
];

/** A gable of clapboard with an attic window; the right one has the chimney. */
function Gable({ lit }: { lit?: boolean }) {
  const id = lit ? "b" : "a";
  return (
    <svg viewBox="0 0 552 168" aria-hidden="true">
      <defs>
        <pattern id={`boards-${id}`} width="20" height="13" patternUnits="userSpaceOnUse">
          <rect width="20" height="13" fill={lit ? "#5a3a2c" : "#2a3040"} />
          <rect width="20" height="1.5" fill={lit ? "#7c5440" : "#3a4256"} />
          <rect y="10.5" width="20" height="2.5" fill={lit ? "#341f18" : "#171b27"} />
        </pattern>
        <pattern id={`shingles-${id}`} width="18" height="14" patternUnits="userSpaceOnUse">
          <rect width="18" height="14" fill={lit ? "#2a1c1c" : "#181a24"} />
          <path d="M0 7h18M0 14h18M9 0v7M0 7v7M18 7v7" stroke={lit ? "#150c0d" : "#0c0d14"} strokeWidth="1.5" />
        </pattern>
      </defs>
      {lit ? (
        <g>
          <path d="M392 22h54v86h-54z" fill="#4a2a20" />
          <path d="M386 14h66v13h-66z" fill="#6a4030" />
          <path d="M434 27h12v81h-12z" fill="#2e1812" />
        </g>
      ) : null}
      <path d="M276 10 22 168h508z" fill={`url(#boards-${id})`} />
      <path d="M276 0-8 168h46L276 27l238 141h46z" fill={`url(#shingles-${id})`} />
      <path d="M276 35 51 168h26L276 50l199 118h26z" fill="#000" opacity=".4" />
      <path d="M276 27 38 168h13L276 35l225 133h13z" fill={lit ? "#dccdb4" : "#8f8d92"} />
      <circle cx="276" cy="116" r="29" fill={lit ? "#e9dcc4" : "#8f8d92"} />
      <circle cx="276" cy="116" r="22" fill={lit ? "#ffc873" : "#0f1220"} className={lit ? "houses__attic" : undefined} />
      <path d="M276 94v44M254 116h44" stroke={lit ? "#e9dcc4" : "#8f8d92"} strokeWidth="4" />
    </svg>
  );
}

/** The two front doors stand side by side, as in a row house (from 1024px). */
function Door({ lit }: { lit?: boolean }) {
  const trim = lit ? "#efe3cc" : "#97959c";
  const leaf = lit ? "#7e2418" : "#1c2131";
  const [hi, low] = lit ? ["#b0442f", "#4c120b"] : ["#39415a", "#0e111c"];
  const glass = lit ? "#ffd48a" : "#0e111c";
  return (
    <svg className="houses__door" viewBox="0 0 132 206" aria-hidden="true">
      <path d="M8 0h116v206H8z" fill={trim} />
      <path d="M2-3h128v11H2z" fill={trim} stroke="#000" strokeOpacity=".28" />
      <path d="M8 8h116v6H8z" fill="#000" opacity=".3" />
      <path d="M20 20h92v186H20z" fill="#0a0709" />
      <g fill={glass} className={lit ? "houses__attic" : undefined}>
        <path d="M24 24h26v18H24zM53 24h26v18H53zM82 24h26v18H82z" />
      </g>
      <path d="M22 48h88v158H22z" fill={leaf} />
      {[
        [31, 58, 50],
        [70, 58, 50],
        [31, 120, 72],
        [70, 120, 72],
      ].map(([x, y, h]) => (
        <g key={`${x} ${y}`}>
          <path d={`M${x} ${y}h31v${h}h-31z`} fill={low} />
          <path d={`M${x + 3} ${y + 4}h28v${h - 4}h-28z`} fill={hi} />
          <path d={`M${x + 3} ${y + 4}h26v${h - 7}h-26z`} fill={leaf} />
        </g>
      ))}
      <circle cx="102" cy="125" r="4.5" fill="#1a0f08" opacity=".5" />
      <circle cx="101" cy="123" r="4.5" fill={lit ? "#e2c06c" : "#7d7f8c"} />
      <circle cx="99.5" cy="121.5" r="1.5" fill="#fff6dc" opacity={lit ? 0.9 : 0.4} />
    </svg>
  );
}

function Answer({ lit, floor, children }: { lit?: boolean; floor: number; children: string }) {
  return (
    <div className="window" data-on={lit ? "" : undefined} style={lit ? ({ "--floor": floor } as CSSProperties) : undefined}>
      <span className="window__top" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="window__glass">{children}</span>
    </div>
  );
}

export default function ComparisonMatrix({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const houseRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  useSeen(houseRef, 0.2);

  return (
    <div id="compare" ref={rootRef} className={`compare ${className}`}>
      <div data-rise="" data-quiet="" className="compare__head">
        <h3 id="compare-title">
          <span>Most tools price the house.</span> <span>Evalative weighs the decision.</span>
        </h3>
        <p>Free estimate tools are useful for a ballpark price. Evalative starts where they stop: what you should do about it.</p>
      </div>

      <div ref={houseRef} className="houses needs-seen">
        <div className="houses__roof" aria-hidden="true">
          <Gable />
          <Gable lit />
        </div>
        <table>
          <caption className="sr-only">Typical free estimate tools compared with Evalative</caption>
          <thead>
            <tr>
              <th scope="col">
                <span>Typical free estimate tools</span>
              </th>
              <th scope="col">
                <span>Evalative</span>
              </th>
            </tr>
          </thead>
          {ROWS.map((r, i) => {
            const ground = i === ROWS.length - 1;
            return (
              <tbody key={r.feature}>
                <tr>
                  <th scope="rowgroup" colSpan={2}>
                    {r.feature}
                  </th>
                </tr>
                <tr>
                  <td>
                    <Answer floor={i} lit={r.shared}>
                      {r.typical}
                    </Answer>
                    {ground ? <Door /> : null}
                  </td>
                  <td>
                    <Answer floor={i} lit>
                      {r.evalative}
                    </Answer>
                    {ground ? <Door lit /> : null}
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
        <div className="houses__ground" aria-hidden="true">
          <i />
          <i />
        </div>
      </div>

      <div className="compare__foot" data-quiet="">
        <p>
          The Evalative column describes the product design; today it runs on sample data. <a href="#works-today">See what works today</a>
        </p>
      </div>
    </div>
  );
}
