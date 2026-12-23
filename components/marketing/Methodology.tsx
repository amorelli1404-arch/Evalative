"use client";

import { useRef, type MouseEvent } from "react";
import { getChapter } from "./chapters/chapters";
import MethodScene from "./method/MethodScene";
import { useStaggerRise } from "./motion/StaggerRise";
import { buttonProps, StatusTag } from "./ui";
import "./method.css";

/**
 * components/marketing/Methodology.tsx
 *
 * Chapter 05 "How it works": how a verdict is made. The wrapper
 * (chapters/ChMethod.tsx) supplies the section and the photo of the city.
 *
 *   MethodScene   the opener and the three steps that are built
 *   Coming next   the two that are not: the language model will only phrase
 *                 the card, and a validator will check its numbers against the
 *                 formula output. Neither runs today: the demo always uses a
 *                 plain template.
 *   Sources       planned, not connected. The line "None of these is
 *                 connected yet" stays visible here (chapters.md §1.2).
 *   The way on    to the sample home (#demo).
 */

const NEXT = [
  {
    title: "AI writes the four-part card.",
    body: "The language model is designed to only phrase the result. It never sees an empty slot it could fill with a guess.",
  },
  {
    title: "A validator will check the words.",
    body: "Every number in the text will be matched against the formula output; on any mismatch, a plain template is used. Today the demo always uses the plain template.",
  },
];

const SOURCES = [
  { name: "FRED", what: "Mortgage rates" },
  { name: "Zillow Research", what: "Home price and rent indices" },
  { name: "Redfin Data Center", what: "Market trends" },
  { name: "BLS", what: "Construction costs" },
  { name: "U.S. Census Bureau", what: "Housing characteristics" },
];

function SeeSample({ onTrySample }: { onTrySample: () => void }) {
  const { cta } = getChapter("how-it-works");
  if (!cta) return null;
  const { className, style } = buttonProps("gold");
  // Without JS it is a plain #demo link.
  const go = (e: MouseEvent) => {
    e.preventDefault();
    onTrySample();
  };
  return (
    <a href={cta.href} className={className} style={style} onClick={go}>
      <span>{cta.label}</span>
    </a>
  );
}

export default function Methodology({ onTrySample }: { onTrySample: () => void }) {
  const more = useRef<HTMLDivElement>(null);
  useStaggerRise(more);

  return (
    <div className="method">
      <MethodScene />
      <div ref={more} className="method-more">
        <div className="wrap">
          <div className="method-part">
            <div data-rise="" className="method-part__head">
              <h3 className="title title--sm">Coming next</h3>
              <p>
                This is the engine design. Today&apos;s demo runs the formulas on a fixed sample home, with plain templates instead of AI writing.
              </p>
            </div>
            <ol start={4} className="method-list" aria-label="Steps 4 and 5 of 5, not built yet">
              {NEXT.map(({ title, body }) => (
                <li key={title} data-rise="" className="method-next">
                  <h4 className="method-list__name">{title}</h4>
                  <StatusTag tone="soon" onDark>
                    Not built yet
                  </StatusTag>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="method-part">
            <div data-rise="" className="method-part__head">
              <h3 id="method-sources-title" className="title title--sm">
                Planned public US data sources
              </h3>
              <p>None of these is connected yet.</p>
            </div>
            <ul className="method-list" aria-labelledby="method-sources-title">
              {SOURCES.map(({ name, what }) => (
                <li key={name} data-rise="" className="method-source">
                  <span className="method-list__name">{name}</span> <span>{what}</span>
                </li>
              ))}
            </ul>
            <div data-rise="" className="method-end">
              <SeeSample onTrySample={onTrySample} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
