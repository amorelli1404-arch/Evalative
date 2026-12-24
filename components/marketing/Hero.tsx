"use client";

import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { AskLink } from "../assistant/AskButton";
import type { SampleDecision } from "../../lib/marketingSamples";
import { WORDMARK, WORDMARK_INK, WORDMARK_LETTERS } from "./brand/outlines";
import CornerDetails from "./cover/CornerDetails";
import DawnPhoto from "./cover/DawnPhoto";
import SampleCard from "./cover/SampleCard";
import { useCoverMotion } from "./cover/useCoverMotion";
import DashboardLink from "./DashboardLink";
import { dashboardHref } from "./dashboard/links";
import { isModifiedClick } from "./ProgressRail";
import StageStrip from "./StageStrip";
import TourButton from "./quick-tour/TourButton";
import { buttonProps } from "./ui";
import "./cover/cover.css";

/**
 * components/marketing/Hero.tsx
 *
 * The cover: Los Angeles at first light, with the team's name standing flat in
 * the open sky above the city, as wide as the page. One button with two quiet
 * links beside it, one glass card, two corner details.
 *
 * Back to front, all in .cover-box (cover.css has the geometry):
 *   1. the photo; its sky runs out into the colour behind it (cover/DawnPhoto.tsx)
 *   2. its dark foot, where the words stand
 *   3. the name: the wordmark's outlines in the team's navy, its feet in the
 *      morning haze (a gradient on the lowest part, never below 4.5:1)
 * Everything is in the server's HTML; useCoverMotion only moves it.
 */

export type HeroDecision = SampleDecision;

const HEADLINE = ["Renovate, sell, rent or buy?", "One independent answer,", "with the math behind it."];

const REST_SCRIPT = "document.documentElement.style.setProperty('--cover-rest',Math.min(0,innerHeight-document.getElementById('top').offsetHeight)+'px')";

/** `onAsk`: hand the decision picked on the card over to the sample (chapter 03). */
export default function Hero({ onAsk }: { onAsk: (decision: HeroDecision) => void }) {
  const [decision, setDecision] = useState<HeroDecision>("rent_vs_buy");
  const rootRef = useRef<HTMLDivElement>(null);
  useCoverMotion(rootRef);

  const ask = (e: MouseEvent) => {
    if (isModifiedClick(e)) return;
    e.preventDefault();
    onAsk(decision);
  };

  return (
    // The cover stays while the first chapter slides over it: .cover-act is one screen longer than the cover.
    <div ref={rootRef} className="cover-act">
      <section id="top" aria-labelledby="hero-title" className="cover mk-focus-dark">
        <div className="cover-box" aria-hidden="true">
          <div className="cover-city">
            <DawnPhoto first />
          </div>
          <div className="cover-word">
            <svg viewBox={`${WORDMARK.x} ${WORDMARK.y} ${WORDMARK.width} ${WORDMARK.height}`} data-wordmark="cover">
              <defs>
                <linearGradient id="cover-haze" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="8">
                  <stop offset="0" stopColor="#fff" />
                  <stop offset="0.5" stopColor="#fff" stopOpacity="0.95" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0.78" />
                </linearGradient>
                {/* On the whole name at once: where a letter's fill and stroke meet, nothing adds up. */}
                <mask id="cover-air" maskUnits="userSpaceOnUse" x={WORDMARK.x - 10} y={WORDMARK.y - 10} width={WORDMARK.width + 20} height={WORDMARK.height + 20}>
                  <rect x={WORDMARK.x - 10} y={WORDMARK.y - 10} width={WORDMARK.width + 20} height={WORDMARK.height + 20} fill="url(#cover-haze)" />
                </mask>
              </defs>
              <g fill={WORDMARK_INK} stroke={WORDMARK_INK} mask="url(#cover-air)">
                {WORDMARK_LETTERS.map((d, i) => (
                  <path key={i} d={d} style={{ "--i": i } as CSSProperties} />
                ))}
              </g>
            </svg>
          </div>
        </div>
        {/* From the city down the cover is dark: the header takes its dark version there (Header.tsx useHourUnderBar). */}
        <span aria-hidden="true" data-hour="late" className="cover-foot" />

        <div className="cover-screen">
          <CornerDetails />
          <div className="cover-copy">
            <h1 id="hero-title">
              {/* Fixed lines: no word is ever left alone on the last one. */}
              {HEADLINE.map((line) => (
                <span key={line}>{line} </span>
              ))}
            </h1>
            <p className="cover-actions">
              <DashboardLink href={dashboardHref()} className={`${buttonProps("gold").className} cover-button`}>
                <span>Open the dashboard</span>
              </DashboardLink>
              {/* Together: on a phone they share the row under the button. Without JS both are links further down the page. */}
              <span className="cover-more">
                <TourButton className="cover-link" />
                <a href={`/?decision=${decision}#demo`} className="cover-link" onClick={ask}>
                  See a sample answer
                </a>
                {/* Where the answer card stands in the corner; elsewhere the corner has a button of its own (Assistant.tsx). */}
                <AskLink className="cover-link cover-ask" />
              </span>
            </p>
          </div>
        </div>

        <div className="cover-card-slot">
          <SampleCard decision={decision} onDecision={setDecision} />
        </div>

        <StageStrip />
        <span aria-hidden="true" className="cover-shade" />
      </section>
      {/* How far the cover scrolls before it stays, for anyone who scrolls before the scripts are there (cover.css). */}
      <script dangerouslySetInnerHTML={{ __html: REST_SCRIPT }} />
    </div>
  );
}
