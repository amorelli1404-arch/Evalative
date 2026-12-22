"use client";

import dynamic from "next/dynamic";
import { getImageProps } from "next/image";
import { useRef, useState, type CSSProperties } from "react";
import type { SampleDecision } from "../../lib/marketingSamples";
import HouseSlot from "./voxels/HouseSlot";
import CornerDetails from "./cover/CornerDetails";
import SampleCard from "./cover/SampleCard";
import { PHOTO, PLACEHOLDER, SKY_OUTLINE } from "./cover/skyline";
import { WORD } from "./cover/word";
import { isModifiedClick, scrollToChapter } from "./ProgressRail";
import StageStrip from "./StageStrip";
import "./cover/cover.css";

/**
 * components/marketing/Hero.tsx
 *
 * The cover: Los Angeles at sunset, with the name standing behind the
 * skyline. One button, one text link, one glass card, two corner details.
 *
 * Layers, back to front, all inside .cover-box, which has the photo's own
 * proportions so that everything is placed in shares of the photo:
 *   1. the photo (<img>, the page's largest paint)
 *   2. the word, an SVG clipped to the open sky (cover/skyline.ts): solid
 *      letters that run back towards the sun
 *   3. SunsetStage: the same picture in WebGL once the page is up, so the sun
 *      can set, the layers can move and the letters turn in its light
 *
 * Photo: Soly Moses on Pexels (public/hero/CREDITS.md). Files and outline:
 * scripts/build-cover.py.
 */

const SunsetStage = dynamic(() => import("./cover/SunsetStage"), { ssr: false });

export type HeroDecision = SampleDecision;

const HEADLINE = ["Renovate, sell, rent or buy?", "One independent verdict,", "with the math behind it."];

const [CROP_START, CROP_END] = PHOTO.cropX;

/** The letters' sides in the last sun: in shade, half lit, lit. */
const BRASS = ["#7a2f16", "#c96a28", "#f0b25c"] as const;

export default function Hero({ onGetStarted }: { onGetStarted: (decision: HeroDecision) => void }) {
  const [decision, setDecision] = useState<HeroDecision>("rent_vs_buy");
  const photoRef = useRef<HTMLImageElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  const common = { alt: "", fill: true, quality: 70, priority: true } as const;
  const { props: photo } = getImageProps({ ...common, src: "/hero/sunset-2800.jpg", sizes: "(min-aspect-ratio: 8/5) 105vw, 167vh" });
  const { props: upright } = getImageProps({ ...common, src: "/hero/sunset-portrait.jpg", sizes: "(min-aspect-ratio: 11/20) 103vw, 56vh" });

  return (
    <section id="top" aria-labelledby="hero-title" className="cover mk-focus-dark">
      {/* The open sky, as a clip path in shares of the box: whole photo, and the crop for upright screens. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <clipPath id="cover-sky" clipPathUnits="objectBoundingBox">
          <path d={SKY_OUTLINE} />
        </clipPath>
        <clipPath id="cover-sky-upright" clipPathUnits="objectBoundingBox">
          <path d={SKY_OUTLINE} transform={`scale(${1 / (CROP_END - CROP_START)} 1) translate(${-CROP_START} 0)`} />
        </clipPath>
      </svg>

      <div className="cover-box" aria-hidden="true" style={{ backgroundImage: `url(${PLACEHOLDER})` }}>
        <picture>
          <source media="(max-aspect-ratio: 11/10)" srcSet={upright.srcSet ?? upright.src} sizes={upright.sizes} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={photoRef} {...photo} />
        </picture>
        <div className="cover-sky">
          <div ref={wordRef} className="cover-word">
            <svg viewBox={`${WORD.x} ${WORD.y} ${WORD.width} ${WORD.height}`}>
              {WORD.letters.map((front, i) => (
                <g key={i} className="cover-letter" style={{ "--i": i } as CSSProperties}>
                  {WORD.sides[i].map((d, tone) => (
                    <path key={tone} d={d} fill={BRASS[tone]} />
                  ))}
                  <path d={front} fill="#fffdf8" stroke="#ffe2ad" strokeWidth={9} strokeLinejoin="round" paintOrder="stroke" />
                </g>
              ))}
            </svg>
          </div>
        </div>
        <SunsetStage photoRef={photoRef} wordRef={wordRef} />
      </div>

      {/* The street the storm builds as the page opens. */}
      <div className="cover-street">
        <HouseSlot house="victorian" hour="sunset" early yaw={0.12} />
        <HouseSlot house="craftsman" hour="sunset" early />
        <HouseSlot house="colonial" hour="sunset" early yaw={-0.1} />
      </div>

      <div className="cover-screen">
        <CornerDetails />
        <div className="cover-copy" data-quiet="">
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
              className="mk-btn cover-button"
              onClick={(e) => {
                if (isModifiedClick(e)) return;
                e.preventDefault();
                onGetStarted(decision);
              }}
            >
              Get a sample verdict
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

      <StageStrip variant="cover" />
    </section>
  );
}
