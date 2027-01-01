"use client";

// components/marketing/chapters/ChapterBackdrop.tsx
//
// A chapter's photo behind the whole chapter.
//
//   <ChapterFrame id="dashboard" backdrop={<ChapterBackdrop photo="living" />}>
//     …
//   </ChapterFrame>
//
// The photo sits in a sticky, screen-high frame, so it holds still while the
// chapter scrolls over it. The veils between photo and text belong to each
// chapter's own stylesheet (e2e/contrast-photo.spec.ts measures the text).
//
// Phones get a 9:16 master (<picture>, below aspect 3:4). Decorative: alt ""
// and aria-hidden. Motion: the photo settles from 1.1 to 1 while the chapter
// scrolls in, or from `zoom.from` ("Our purpose" pulls back from a few roofs to the whole
// city); none with reduced motion, the failsafe or no JS.

import { getImageProps } from "next/image";
import { useRef, type CSSProperties } from "react";
import { gsap, ScrollTrigger, useMotionPattern } from "../motion/gsap";
import { PHOTOS, type PhotoKey } from "./photos";

export interface ChapterBackdropProps {
  photo: PhotoKey;
  /** Entrance scale, its fixed point, and where it settles (chapter top, in % of the screen). */
  zoom?: { from: number; origin: string; settle: string };
  /** It fills the first screen of a page: fetched with the page, not when it comes near. */
  first?: boolean;
}

const SETTLE = { from: 1.1, origin: "50% 50%", settle: "0%" };

function Photo({ photo, first = false }: { photo: PhotoKey; first?: boolean }) {
  const data = PHOTOS[photo];
  const ratio = data.width / data.height;
  // object-fit: cover draws the photo wider than a window narrower than the photo itself.
  const sizes = `(min-aspect-ratio: ${Math.round(ratio * 100)}/100) 100vw, ${Math.ceil(ratio * 75)}vw`;
  // Next.js 15 no longer fetches a `priority` photo first by itself (e2e/images.spec.ts).
  const common = { alt: "", fill: true, quality: 60, priority: first, fetchPriority: first ? "high" : undefined } as const;
  const { props } = getImageProps({ ...common, src: data.src, sizes });
  const upright = getImageProps({ ...common, src: data.mobile.src, sizes: "100vw" }).props;
  const portrait = upright.srcSet ?? upright.src; // no srcSet when image optimisation is off
  return (
    <picture data-photo={photo}>
      <source media="(max-aspect-ratio: 3/4)" srcSet={portrait} sizes="100vw" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...props}
        className="object-cover [object-position:var(--fp-m)] lg:[object-position:var(--fp-d)]"
        style={{ ...props.style, "--fp-d": data.fpDesktop, "--fp-m": data.fpMobile } as CSSProperties}
      />
    </picture>
  );
}

export default function ChapterBackdrop({ photo, zoom = SETTLE, first }: ChapterBackdropProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<HTMLDivElement>(null);

  useMotionPattern(rootRef, () => {
    const box = scaleRef.current;
    if (!box) return;
    gsap.fromTo(
      box,
      { scale: zoom.from, transformOrigin: zoom.origin },
      { scale: 1, ease: zoom === SETTLE ? "none" : "power1.out", scrollTrigger: { trigger: rootRef.current, start: "top bottom", end: `top ${zoom.settle}`, scrub: true } },
    );
    // A layer while the photo changes its size: without it the photo is painted again at every one. No longer than
    // that: a photo of the window's size in a layer of its own slows every later frame of the chapter down in Safari.
    // Not for "Our purpose": coming back to it from below, that layer would be made at half its size.
    if (zoom !== SETTLE) return;
    ScrollTrigger.create({
      trigger: rootRef.current,
      start: "top bottom",
      end: `top ${zoom.settle}`,
      onToggle: ({ isActive }) => {
        box.style.willChange = isActive ? "transform" : "";
      },
    });
    return () => {
      box.style.willChange = "";
    };
  });

  return (
    <div ref={rootRef} aria-hidden="true" className="chapter-backdrop" data-chapter-backdrop={photo}>
      <div className="chapter-backdrop__frame">
        <div ref={scaleRef} className="absolute inset-0">
          <Photo photo={photo} first={first} />
        </div>
      </div>
    </div>
  );
}
