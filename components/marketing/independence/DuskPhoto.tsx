"use client";

// components/marketing/independence/DuskPhoto.tsx
//
// Long Beach from the air at dusk, behind the opening screen of "For your
// whole agency" (and on the page About).
// The same <picture> as chapters/ChapterBackdrop.tsx (a 9:16 master below
// aspect 3:4), but it belongs to one screen instead of the whole chapter: its
// foot goes over into the ground the next lines stand on.
//
// Written by scripts/build-independence.py. Photo: Logan Voss, Unsplash.
//
// Decorative: alt "" and aria-hidden. Motion: the photo drifts a little slower
// than the page (transform only); none with reduced motion, the failsafe or no JS.

import { getImageProps } from "next/image";
import { useRef } from "react";
import { gsap, useMotionPattern } from "../motion/gsap";

const WIDE = "/photos/long-beach-dusk-2400.jpg"; // 2400 x 1440
const TALL = "/photos/long-beach-dusk-mobile-1080x1920.jpg";

// The dark picture is light in bytes: it can have more of them than the other chapters' photos (60).
const common = { alt: "", fill: true, quality: 74 } as const;
// The picture is 110% of the screen's height, the room it drifts in: from there the width it is drawn at.
const wide = getImageProps({ ...common, src: WIDE, sizes: "(min-aspect-ratio: 183/100) 100vw, 183vh" }).props;
const tall = getImageProps({ ...common, src: TALL, sizes: "(min-aspect-ratio: 62/100) 100vw, 62vh" }).props;

export default function DuskPhoto() {
  const rootRef = useRef<HTMLDivElement>(null);
  const driftRef = useRef<HTMLDivElement>(null);

  useMotionPattern(rootRef, () => {
    gsap.fromTo(
      driftRef.current,
      { yPercent: -4 },
      { yPercent: 4, ease: "none", scrollTrigger: { trigger: rootRef.current, start: "top bottom", end: "bottom top", scrub: true } },
    );
  });

  return (
    <div ref={rootRef} aria-hidden="true" className="chapter-backdrop dusk" data-chapter-backdrop="dusk">
      <div ref={driftRef} className="dusk__drift">
        <picture data-photo="dusk">
          {/* No srcSet when image optimisation is off. */}
          <source media="(max-aspect-ratio: 3/4)" srcSet={tall.srcSet ?? tall.src} sizes={tall.sizes} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...wide} />
        </picture>
      </div>
    </div>
  );
}
