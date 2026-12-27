"use client";

import { useRef } from "react";
import DashboardLink from "./DashboardLink";
import { OPEN_DASHBOARD, dashboardHref } from "./dashboard/links";
import Fold from "./closing/Fold";
import { useFolds } from "./closing/useFolds";
import { useLinkedFold } from "./closing/useLinkedFold";
import { useStaggerRise } from "./motion/StaggerRise";
import { StatusTag } from "./ui";
import "./independence.css";

/**
 * components/marketing/ComparisonMatrix.tsx
 *
 * The comparison inside chapter 01 "About Evalative", folded: the heading above
 * the chapter's second part (ValueProps.tsx) says the same in one line. The fold has the id `compare`,
 * and a link to it opens it. Its "How it's paid for" row is the bridge from
 * the independence statement.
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
    evalative: "Which choice leaves you better off, by how much, why, and what to do next",
  },
  {
    feature: "Your own numbers",
    typical: "Often you can't enter them",
    evalative: "Type in your price, loan and rent, and see every step of the math",
  },
  {
    feature: "How it\u2019s paid for",
    typical: "It varies. Many are free to use, and earn money from ads or referral fees",
    evalative: "Free to try. We earn money only from our plans and reports.",
  },
];

const NAMES = ["compare"];

function Versus() {
  return (
    <>
      <p className="lede">A free estimate tells you roughly what a home is worth. Evalative helps with the next question: what should you do?</p>

      <table role="table" className="versus">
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

      <div className="compare__foot">
        <StatusTag tone="sample" onDark>
          The dashboard opens with a sample home. You can type in your own numbers.
        </StatusTag>
        <DashboardLink href={dashboardHref()} className="text-link">
          {OPEN_DASHBOARD}
        </DashboardLink>
      </div>
    </>
  );
}

export default function ComparisonMatrix() {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  useFolds(rootRef);
  useLinkedFold(NAMES);

  return (
    <div ref={rootRef} className="compare">
      <div data-rise="">
        <Fold id={NAMES[0]} className="fold--large" label="Compare with a free estimate">
          <Versus />
        </Fold>
      </div>
    </div>
  );
}
