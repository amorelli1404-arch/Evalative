"use client";

// components/marketing/closing/ClosingScene.tsx
//
// The end of the homepage: the night is over. Los Angeles again, at first
// light, with the team's name standing flat in the open sky above the city, as
// wide as the page. On the city's dark foot the last invitation, the chapter's
// own action; then the city goes over into the footer.
//
// The letters rise once out of their own line, one after the other, as they do
// on the cover; then they stand still. Their feet lie in the morning haze (a
// gradient on the lowest fifth, never below 4.5:1). Decoration: the header and
// the footer say the name in text.

import { useRef, type CSSProperties, type MouseEvent } from "react";
import { WORDMARK, WORDMARK_INK, WORDMARK_LETTERS } from "../brand/wordmark";
import { useSeen } from "../cards/useSeen";
import type { ChapterDef } from "../chapters/chapters";
import { buttonProps } from "../ui";
import DawnPhoto from "./DawnPhoto";

export default function ClosingScene({ cta, onTrySample }: { cta: ChapterDef["cta"]; onTrySample: () => void }) {
  const wordRef = useRef<HTMLDivElement>(null);
  useSeen(wordRef, 0.6);
  const primary = buttonProps("gold");

  const handlePrimary = (event: MouseEvent<HTMLAnchorElement>) => {
    if (cta?.href?.startsWith("#")) event.preventDefault();
    onTrySample();
  };

  return (
    <div className="dawn">
      <div aria-hidden="true" className="dawn__city">
        <DawnPhoto />
      </div>
      <div ref={wordRef} aria-hidden="true" className="dawn__word">
        <svg viewBox={`${WORDMARK.x} ${WORDMARK.y} ${WORDMARK.width} ${WORDMARK.height}`} data-wordmark="closing">
          <defs>
            <linearGradient id="dawn-haze" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="8">
              <stop offset="0" stopColor={WORDMARK_INK} />
              <stop offset="0.5" stopColor={WORDMARK_INK} stopOpacity="0.95" />
              <stop offset="1" stopColor={WORDMARK_INK} stopOpacity="0.78" />
            </linearGradient>
          </defs>
          <g fill="url(#dawn-haze)" stroke="url(#dawn-haze)">
            {WORDMARK_LETTERS.map((d, i) => (
              <path key={i} d={d} style={{ "--i": i } as CSSProperties} />
            ))}
          </g>
        </svg>
      </div>
      {/* A dark place of its own for the header (Header.tsx useHourUnderBar). */}
      <div role="region" aria-labelledby="faq-closing-title" data-hour="late" className="chapter dawn__ask">
        <div className="wrap">
          <div>
            <h3 id="faq-closing-title" className="title title--sm">
              See a verdict on the sample home.
            </h3>
            <p>No account needed, and nothing is charged.</p>
          </div>
          {cta ? (
            <a href={cta.href ?? "#demo"} onClick={handlePrimary} className={primary.className} style={primary.style}>
              <span>{cta.label}</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
