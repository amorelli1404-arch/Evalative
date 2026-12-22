"use client";

// components/marketing/decisions/Result.tsx
//
// The sample verdict on the glass sheet: the verdict, the number, then the
// reason, the next step and the confidence on hairlines. A live result reads
// at once, so its figures never count up.

import { forwardRef } from "react";
import { SAMPLE_PLACE } from "../SampleEvaluations";
import { Button, StatusTag } from "../ui";
import { GOAL_LABEL } from "./decisions";
import type { DemoResult } from "./demoResult";

/** Where "7-year horizon" starts in the place line: those words stay on one line. */
const HORIZON_AT = SAMPLE_PLACE.lastIndexOf(", ") + 2;

export interface ResultProps {
  result: DemoResult;
  onRestart: () => void;
  onOpenReport: () => void;
}

/** The forwarded ref is the heading, which takes focus when the verdict is ready. */
const Result = forwardRef<HTMLHeadingElement, ResultProps>(function Result({ result, onRestart, onOpenReport }, headingRef) {
  const { goal, project, content, inputs, formula } = result;
  // Too little data: no figure and no score, only words.
  const refused = content.confidence === null;
  return (
    <article aria-labelledby="demo-result-heading" className="outcome mk-swap">
      <div className="outcome__head">
        <h4 id="demo-result-heading" ref={headingRef} tabIndex={-1}>
          Sample verdict: {GOAL_LABEL[goal]}
        </h4>
        <StatusTag tone="sample" onDark />
        <p>
          {project ? <span className="block">{project}</span> : null}
          {SAMPLE_PLACE.slice(0, HORIZON_AT)}
          <span className="whitespace-nowrap">{SAMPLE_PLACE.slice(HORIZON_AT)}</span>
        </p>
      </div>

      <p className="title title--sm outcome__verdict">{content.verdict}</p>
      <div className="outcome__number">
        <p className="figure" aria-hidden={refused || undefined}>
          {content.number}
        </p>
        <p>{content.numberCaption}</p>
      </div>

      <dl className="outcome__rows">
        <div>
          <dt>The reason</dt>
          <dd>{content.reason}</dd>
        </div>
        <div>
          <dt>The next step</dt>
          <dd>{content.next}</dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd>
            <strong>{refused ? content.confidenceNote : `${content.confidence}%`}</strong>
            {refused ? null : <span>A sample score. Below a set minimum, the card is designed to give no verdict at all.</span>}
          </dd>
        </div>
      </dl>

      <details className="outcome__math">
        <summary>
          <span className="text-link">Show the inputs and formula</span>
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
        <p>Inputs are fixed sample values, not data about any real address.</p>
      </details>

      <p className="outcome__small">Sample data on a sample home. An estimate, not an appraisal or financial advice.</p>

      <div className="outcome__actions">
        <Button variant="gold" onClick={onOpenReport} aria-haspopup="dialog">
          Open the full sample report
        </Button>
        <button type="button" onClick={onRestart} className="text-link">
          Start over
        </button>
      </div>
    </article>
  );
});

export default Result;
