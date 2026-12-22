"use client";

import { getImageProps } from "next/image";
import { useRef, useState, type CSSProperties } from "react";
import type { SampleDecision } from "../../lib/marketingSamples";
import { WORDMARK, WORDMARK_LETTERS } from "./brand/wordmark";
import CornerDetails from "./cover/CornerDetails";
import SampleCard from "./cover/SampleCard";
import { PHOTO, PLACEHOLDER, SUN } from "./cover/photo";
import { useCoverMotion } from "./cover/useCoverMotion";
import { isModifiedClick, scrollToChapter } from "./ProgressRail";
import StageStrip from "./StageStrip";
import { buttonProps } from "./ui";
import "./cover/cover.css";

/**
 * components/marketing/Hero.tsx
 *
 * The cover: Los Angeles at sunset, with the team's name standing flat behind
 * the skyline. One button, one text link, one glass card, two corner details.
 *
 * Layers, back to front, all inside .cover-box, which has the photo's own
 * proportions so that everything is placed in shares of the photo:
 *   1. the sky
 *   2. the sun
 *   3. the name: the wordmark's outlines, white above and warm at the foot
 *   4. the city and the trees, cut out of the same photo
 * Everything is in the server's HTML; useCoverMotion only moves it.
 *
 * Photo: Soly Moses on Pexels (public/hero/CREDITS.md). Layers:
 * scripts/build-cover.py.
 */

export type HeroDecision = SampleDecision;

const HEADLINE = ["Renovate, sell, rent or buy?", "One independent verdict,", "with the math behind it."];

const sunPlace = {
  "--sun-x": SUN.x,
  "--sun-y": SUN.y,
  "--sun-w": SUN.width,
  "--sun-h": SUN.height,
  "--crop-x": PHOTO.cropX[0],
  "--crop-w": PHOTO.cropX[1] - PHOTO.cropX[0],
} as CSSProperties;

export default function Hero({ onGetStarted }: { onGetStarted: (decision: HeroDecision) => void }) {
  const [decision, setDecision] = useState<HeroDecision>("rent_vs_buy");
  const rootRef = useRef<HTMLDivElement>(null);
  useCoverMotion(rootRef);

  // Both are painted in the frame they are ready in (decoding="sync" below): the headline stands on the city's
  // dark foot, and on the bright sky alone it would be hard to read.
  const common = { alt: "", fill: true, priority: true } as const;
  const { props: sky } = getImageProps({ ...common, src: "/hero/sunset-sky.jpg", sizes: "105vw", quality: 80 });
  const { props: city } = getImageProps({ ...common, src: "/hero/sunset-city.webp", sizes: "(min-aspect-ratio: 8/5) 105vw, 167vh", quality: 78 });
  const { props: upright } = getImageProps({ ...common, src: "/hero/sunset-city-upright.webp", sizes: "(min-aspect-ratio: 11/20) 103vw, 56vh", quality: 78 });

  return (
    // The cover stays while the first chapter slides over it: .cover-act is one screen longer than the cover.
    <div ref={rootRef} className="cover-act">
      <section id="top" aria-labelledby="hero-title" className="cover mk-focus-dark">
        <div className="cover-box" aria-hidden="true" style={{ ...sunPlace, backgroundImage: `url(${PLACEHOLDER})` }}>
          <div className="cover-sky">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...sky} decoding="sync" />
            <span className="cover-dusk" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cover-sun" src="/hero/sunset-sun.webp" alt="" width={720} height={720} />
          <div className="cover-word">
            <svg viewBox={`${WORDMARK.x} ${WORDMARK.y} ${WORDMARK.width} ${WORDMARK.height}`} data-wordmark="cover">
              <defs>
                <linearGradient id="cover-light" gradientUnits="userSpaceOnUse" x1="0" y1={WORDMARK.y} x2="0" y2="12">
                  <stop offset="0" stopColor="#fffcf5" />
                  <stop offset="0.5" stopColor="#fff4e0" />
                  <stop offset="1" stopColor="#ffd9a0" />
                </linearGradient>
              </defs>
              <g fill="url(#cover-light)" stroke="url(#cover-light)">
                {WORDMARK_LETTERS.map((d, i) => (
                  <path key={i} d={d} style={{ "--i": i } as CSSProperties} />
                ))}
              </g>
            </svg>
          </div>
          <picture className="cover-city">
            <source media="(max-aspect-ratio: 11/10)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...city} decoding="sync" />
          </picture>
        </div>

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
              {/* Without JS this opens the demo with its first question. */}
              <a
                href={`/?decision=${decision}#demo`}
                className={`${buttonProps("gold").className} cover-button`}
                onClick={(e) => {
                  if (isModifiedClick(e)) return;
                  e.preventDefault();
                  onGetStarted(decision);
                }}
              >
                <span>Get a sample verdict</span>
              </a>
              <a
                href="#how-it-works"
                className="cover-link"
                onClick={(e) => {
                  if (!isModifiedClick(e) && scrollToChapter("how-it-works")) e.preventDefault();
                }}
              >
                How the verdict is made
              </a>
            </p>
          </div>
        </div>

        <div className="cover-card-slot">
          <SampleCard decision={decision} onDecision={setDecision} />
        </div>

        <StageStrip />
        <span aria-hidden="true" className="cover-shade" />
      </section>
    </div>
  );
}
