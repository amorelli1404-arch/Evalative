"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import { StatusTag } from "./ui";
import "./independence.css";

/**
 * components/marketing/ComparisonMatrix.tsx
 *
 * The comparison inside chapter 01 "About Evalative". It keeps the
 * inner id `compare`; its "How it's paid for" row is the bridge from the
 * independence statement.
 *
 * A factual, neutral contrast (design brief §2.9, fixes C20-C21). No
 * competitor is named, and the "typical" column describes a common
 * pattern, not a specific product. The Evalative column says what the
 * dashboard does; the link below the table goes there.
 *
 * A plain table with hairlines; only the Evalative column stands on a lighter
 * ground. On phones the name of a row moves above its two answers, so both
 * keep half the screen. That takes display: grid, which can cost a table its
 * meaning for screen readers: the roles are written out for that reason.
 */

const ROWS: { feature: string; typical: string; evalative: string }[] = [
  {
    feature: "Question it answers",
    typical: "What is my home worth?",
    evalative: "Should I renovate, sell, rent, buy or refinance?",
  },
  {
    feature: "What you get",
    typical: "A price estimate",
    evalative: "A clear answer, the number behind it, the reason and a next step",
  },
  {
    feature: "Your own numbers",
    typical: "Often not part of it",
    evalative: "Type in your price, loan and rent, and see every step of the math",
  },
  {
    feature: "How it\u2019s paid for",
    typical: "It varies. Often free, and paid for by ads, referral fees or related services",
    evalative: "Free to try. Our business is our plans and reports, not commissions or referral fees.",
  },
];

export default function ComparisonMatrix({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div id="compare" ref={rootRef} className={`compare ${className}`}>
      <div data-rise="" className="ind-head">
        <h3 id="compare-title" className="title">
          <span>Most tools price the house.</span> <span>Evalative weighs the decision.</span>
        </h3>
        <p className="lede">
          A free estimate tells you roughly what a home is worth. Evalative helps with the next question: what should you do?
        </p>
      </div>

      <table data-rise="" role="table" className="versus">
        <caption className="sr-only">Typical free estimate tools compared with Evalative</caption>
        <thead role="rowgroup">
          <tr role="row">
            <td role="cell" />
            <th role="columnheader" scope="col">
              Typical free estimate tools
            </th>
            <th role="columnheader" scope="col">
              Evalative
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {ROWS.map((r) => (
            <tr key={r.feature} role="row">
              <th role="rowheader" scope="row">
                {r.feature}
              </th>
              <td role="cell">{r.typical}</td>
              <td role="cell">{r.evalative}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div data-rise="" className="compare__foot">
        <StatusTag tone="sample" onDark>
          The dashboard opens with a sample home. You can type in your own numbers.
        </StatusTag>
        <a href="#dashboard" className="text-link">
          See the dashboard
        </a>
      </div>
    </div>
  );
}
