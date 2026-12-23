"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { NumberFlowProps } from "@number-flow/react";
import { SAMPLES, SAMPLE_HOME, SAMPLE_ORDER, type SampleDecision } from "../../../lib/marketingSamples";

/**
 * components/marketing/cover/SampleCard.tsx
 *
 * The cover's one glass card: the sample verdict for the decision picked in
 * its three tabs. Every figure comes from lib/marketingSamples.ts, which runs
 * the same engine as the demo. "3 of 4" is a real count: refinancing is only
 * in the sample Max dashboard for now.
 *
 * The figures roll to their new value with NumberFlow (MIT). It is loaded
 * after the page is up; until then, and for screen readers, they are text.
 */

type Flow = ComponentType<NumberFlowProps>;

const READY = SAMPLE_ORDER.length;
const NOT_IN_DEMO = 1; // refinance

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Screen readers get the sr-only text, which stays put when the rolling digits arrive (it sits in a live region). */
function Figure({ text, flow: NumberFlow }: { text: string; flow: Flow | null }) {
  const value = Number(text.replace(/[^\d.]/g, ""));
  return (
    <>
      <span className="sr-only">{text}</span>
      {NumberFlow ? (
        <NumberFlow
          aria-hidden="true"
          value={value}
          prefix={text.startsWith("+$") ? "+$" : text.startsWith("$") ? "$" : undefined}
          suffix={text.endsWith("%") ? "%" : undefined}
          locales="en-US"
          willChange
        />
      ) : (
        <span aria-hidden="true">{text}</span>
      )}
    </>
  );
}

export default function SampleCard({ decision, onDecision }: { decision: SampleDecision; onDecision: (decision: SampleDecision) => void }) {
  const [flow, setFlow] = useState<Flow | null>(null);
  const sample = SAMPLES[decision];

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      import("@number-flow/react")
        .then((m) => alive && setFlow(() => m.default as Flow))
        .catch(() => undefined); // plain text stays
    }, 1500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div role="group" aria-label="Sample verdict" className="cover-card" data-quiet="">
      <p className="cover-card__top">
        <span>Sample verdict</span>
        <span>
          {READY} of {READY + NOT_IN_DEMO} decisions in the demo
        </span>
      </p>

      <fieldset className="cover-card__tabs">
        <legend className="sr-only">Pick a decision</legend>
        {SAMPLE_ORDER.map((id) => (
          <label key={id} htmlFor={`cover-decision-${id}`}>
            <input
              id={`cover-decision-${id}`}
              type="radio"
              name="cover-decision"
              value={id}
              checked={decision === id}
              onChange={() => onDecision(id)}
              className="sr-only"
            />
            <span>{SAMPLES[id].tab}</span>
          </label>
        ))}
      </fieldset>

      <div aria-live="polite" aria-atomic="true">
        <p className="cover-card__verdict">{sample.verdict}</p>
        <dl className="cover-card__rows">
          <div>
            <dt>{SAMPLE_HOME.label}</dt>
            <dd>${SAMPLE_HOME.value.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt>Example confidence</dt>
            <dd>
              <Figure text={`${sample.confidence}%`} flow={flow} />
            </dd>
          </div>
          <div className="cover-card__figure">
            <dt>{decision === "renovation_evaluation" ? "Of the cost comes back as home value" : sentence(sample.numberCaption)}</dt>
            <dd>
              <Figure text={sample.number} flow={flow} />
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
