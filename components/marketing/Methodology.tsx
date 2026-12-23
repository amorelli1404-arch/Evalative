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
 *   Coming next   the two that nobody can use yet: looking up an address, and
 *                 updating the figures. Both need the sources below.
 *   Sources       planned, not connected. The line "None of these is
 *                 connected yet" stays visible here (chapters.md §1.2). They
 *                 are the ones the backend is written for: name no other.
 *   The way on    to the sample home (#demo).
 */

const NEXT = [
  {
    title: "We look up your address.",
    body: "You\u2019ll enter a US address, and we\u2019ll find the home\u2019s details, its estimated value and its likely rent. You won\u2019t have to type them in.",
  },
  {
    title: "We keep the figures up to date.",
    body: "Prices, rents and mortgage rates change. We plan to update your figures about once a month, so you can see whether a verdict still holds.",
  },
];

const SOURCES = [
  { name: "RentCast", what: "Home details, value and rent estimates" },
  { name: "Freddie Mac", what: "Weekly mortgage rates" },
  { name: "Federal Housing Finance Agency", what: "Home price trends" },
  { name: "Bureau of Labor Statistics", what: "Building costs" },
  { name: "U.S. Census Bureau", what: "Neighborhood facts" },
  { name: "FEMA", what: "Flood zones" },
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
                The three steps above work today on a sample home. These two need real home data, which isn&apos;t connected yet.
              </p>
            </div>
            <ol start={4} className="method-list" aria-label="Steps 4 and 5 of 5, planned">
              {NEXT.map(({ title, body }) => (
                <li key={title} data-rise="" className="method-next">
                  <h4 className="method-list__name">{title}</h4>
                  <StatusTag tone="soon" onDark>
                    Planned
                  </StatusTag>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="method-part">
            <div data-rise="" className="method-part__head">
              <h3 id="method-sources-title" className="title title--sm">
                Where the real figures will come from
              </h3>
              <p>None of these is connected yet. Today you see a sample home, or numbers you type in.</p>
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
