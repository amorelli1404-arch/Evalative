"use client";

import { useRef, useState, type ComponentType } from "react";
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
 * when someone comes near the card; until then, and for screen readers, they
 * are text.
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

  // The rolling digits come when someone comes near the card, not into the first scroll.
  const near = useRef(false);
  const fetchFlow = () => {
    if (near.current) return;
    near.current = true;
    import("@number-flow/react").then((m) => setFlow(() => m.default as Flow)).catch(() => {
      near.current = false; // plain text stays, until the next time
    });
  };

  return (
    <div role="group" aria-label="Sample verdict" className="cover-card" data-quiet="" onPointerEnter={(e) => e.pointerType === "mouse" && fetchFlow()} onFocusCapture={fetchFlow}>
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
              onChange={() => {
                fetchFlow(); // on Apple's touch screens a tap gives no focus
                onDecision(id);
              }}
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
