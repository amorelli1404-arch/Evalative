"use client";

// components/marketing/chapters/BackdropWord.tsx
//
// One giant word in the sky of 05's photo, behind the roof and the chimney.
//
// The SVG uses the photo's own pixels as its coordinates and
// preserveAspectRatio "slice", which crops exactly like object-fit: cover
// at 50% 50%; the word is clipped to the outline of the sky, so the house
// covers it at every window size without a second image. The portrait master
// is a crop of the same photo (x 1048-1928), so it shares the outline.
//
// Decorative (the backdrop is aria-hidden): the chapter's own heading says
// "no stake" in text. Motion: the word rises from behind the roof while the
// chapter scrolls in, then lifts and fades before the heading reaches it.
// Shown only once the photo is there (a word cut by an invisible house reads
// as a mistake) and only with motion (globals.css .backdrop-word), because
// otherwise it could not clear the way for the text.

import { useEffect, useRef, useState } from "react";
import { gsap, useMotionPattern } from "../motion/gsap";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";

/** Everything above the skyline of independence-2400.jpg, traced on the 2400 x 1565 master. */
const SKY =
  "M0 0H2400V1000H1950L1823 905L1700 811L1535 687L1526 681L1519 686L1493.5 705V637H1495.5V604L1494 597.5L1458 596.5L1418 597.5V761L1360 810L1235 908H1160L1049 806L968 900L792 806L671 908H0Z";

const VIEWS = [
  { id: "wide", box: "0 0 2400 1565", x: 1200, y: 742, size: 400, className: "[@media(max-aspect-ratio:3/4)]:hidden" },
  // On the chimney (its top is at 596), so that no letter stands behind it.
  { id: "tall", box: "1048 0 880 1565", x: 1488, y: 588, size: 164, className: "hidden [@media(max-aspect-ratio:3/4)]:block" },
] as const;

export default function BackdropWord({ children }: { children: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [photoReady, setPhotoReady] = useState(false);

  useEffect(() => {
    const img = rootRef.current?.closest(".chapter-backdrop")?.querySelector("img");
    if (!img) return;
    const check = () => img.complete && img.naturalWidth > 0 && setPhotoReady(true);
    check();
    img.addEventListener("load", check);
    return () => img.removeEventListener("load", check);
  }, []);

  useMotionPattern(rootRef, () => {
    const root = rootRef.current;
    const chapter = root?.closest(".chapter");
    if (!root || !chapter) return;
    const words = root.querySelectorAll("text");
    gsap
      .timeline({ scrollTrigger: { trigger: chapter, start: "top 80%", end: "top -26%", scrub: true } })
      .fromTo(words, { y: 430 }, { y: 0, ease: "power2.out", duration: 80 }, 0)
      .to(words, { y: -120, ease: "power1.in", duration: 24 }, 82)
      .fromTo(words, { opacity: 1 }, { opacity: 0, ease: "none", duration: 24 }, 82);
  });

  return (
    <div ref={rootRef} className="backdrop-word absolute inset-0" data-backdrop-word={photoReady ? "ready" : ""}>
      {VIEWS.map((v) => (
        <svg key={v.id} viewBox={v.box} preserveAspectRatio="xMidYMid slice" className={`absolute inset-0 h-full w-full ${v.className}`}>
          <clipPath id={`sky-${v.id}`}>
            <path d={SKY} />
          </clipPath>
          <radialGradient id={`dusk-${v.id}`}>
            <stop offset="0" stopColor="#121212" stopOpacity="0.66" />
            <stop offset="0.55" stopColor="#121212" stopOpacity="0.5" />
            <stop offset="1" stopColor="#121212" stopOpacity="0" />
          </radialGradient>
          <g clipPath={`url(#sky-${v.id})`}>
            {/* The brightest cloud is behind "No": tone it down so the letters hold. */}
            <ellipse cx="740" cy="650" rx="860" ry="330" fill={`url(#dusk-${v.id})`} />
            <text x={v.x} y={v.y} textAnchor="middle" fill={C.onDark} style={{ fontFamily: F.display, fontWeight: 600, fontSize: v.size, letterSpacing: "-0.02em" }}>
              {children}
            </text>
          </g>
        </svg>
      ))}
    </div>
  );
}
