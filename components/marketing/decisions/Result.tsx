"use client";

// components/marketing/decisions/Result.tsx
//
// The answer on the glass sheet, in the order the dashboard gives it: the
// better option, the number, then the reason, what it depends on most and the
// next step on hairlines, and the way into the dashboard. It reads at once, so
// its figures never count up.

import { forwardRef } from "react";
import { ANSWER_LABELS, influenceLine } from "../../../lib/decisionInsight";
import DashboardLink from "../DashboardLink";
import { dashboardHref, decisionHref } from "../dashboard/links";
import { SAMPLE_PLACE } from "../SampleEvaluations";
import { StatusTag, buttonProps } from "../ui";
import { GOAL_LABEL } from "./decisions";
import type { DemoResult } from "./demoResult";

/** Where "kept for 7 years" starts in the place line: those words stay on one line. */
const YEARS_AT = SAMPLE_PLACE.lastIndexOf(", ") + 2;

export interface ResultProps {
  result: DemoResult;
  onRestart: () => void;
}

/** The forwarded ref is the heading, which takes focus when the answer is ready. */
const Result = forwardRef<HTMLHeadingElement, ResultProps>(function Result({ result, onRestart }, headingRef) {
  const { goal, project, content, influence, inputs, formula } = result;
  const gold = buttonProps("gold");
  return (
    <article aria-labelledby="demo-result-heading" className="outcome mk-swap">
      <div className="outcome__head">
        <h4 id="demo-result-heading" ref={headingRef} tabIndex={-1}>
          Sample answer: {GOAL_LABEL[goal]}
        </h4>
        <StatusTag tone="sample" onDark />
        <p>
          {project ? <span className="block">{project}</span> : null}
          {SAMPLE_PLACE.slice(0, YEARS_AT)}
          <span className="whitespace-nowrap">{SAMPLE_PLACE.slice(YEARS_AT)}</span>
        </p>
      </div>

      <p className="outcome__label">{ANSWER_LABELS.option}</p>
      <p className="title title--sm outcome__verdict">{content.verdict}</p>
      <div className="outcome__number">
        <p className="figure">{content.number}</p>
        <p>{content.numberCaption}</p>
      </div>

      <dl className="outcome__rows">
        <div>
          <dt>{ANSWER_LABELS.reason}</dt>
          <dd>{content.reason}</dd>
        </div>
        <div>
          <dt>{ANSWER_LABELS.influence}</dt>
          <dd>
            {influenceLine(influence)} <strong>{influence.dependence}</strong>
          </dd>
        </div>
        <div>
          <dt>{ANSWER_LABELS.next}</dt>
          <dd>{content.next}</dd>
        </div>
      </dl>

      <details className="outcome__math">
        <summary>
          <span className="text-link">Show the math</span>
        </summary>
        <dl>
          {inputs.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <ul>
          {formula.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>

      <p className="outcome__small">A sample home, not a real address. An estimate, not an appraisal or financial advice.</p>

      <div className="outcome__actions">
        <DashboardLink href={goal === "renovation_evaluation" ? dashboardHref("renovation") : decisionHref(goal)} className={gold.className} style={gold.style}>
          <span>See it in the dashboard</span>
        </DashboardLink>
        <button type="button" onClick={onRestart} className="text-link">
          Start over
        </button>
      </div>
    </article>
  );
});

export default Result;
