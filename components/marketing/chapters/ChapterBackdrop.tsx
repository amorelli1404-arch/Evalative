"use client";

// components/marketing/chapters/ChapterBackdrop.tsx
//
// A chapter's photo as a see-through background behind the whole chapter.
//
//   <ChapterFrame id="verdict" backdrop={<ChapterBackdrop photos={["facade"]} />}>
//     <ChapterOpener id="verdict" …/>        .photo-open: the photo shows, the text side is veiled
//     <div className="photo-body">…</div>    .photo-body: an even veil, the photo stays visible through it
//   </ChapterFrame>
//
// The photo sits in a sticky, screen-high frame, so it holds still while the
// chapter scrolls over it. The veils are the chapter's own background colour
// (globals.css "Chapter photo backdrops") and scroll with the text, so each
// text block always has the veil it was measured with (e2e contrast-photo).
//
// Phones get a 9:16 master (<picture>, below aspect 3:4). Decorative: alt ""
// and aria-hidden. Motion: the photo settles from 1.1 to 1 while the chapter
// scrolls in, or from `zoom.from` (04 pulls back from a few roofs to the whole
// neighbourhood); none with reduced motion, the failsafe or no JS.

import { getImageProps } from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { gsap, useMotionPattern } from "../motion/gsap";
import { PHOTOS, type PhotoKey } from "./photos";

export interface ChapterBackdropProps {
  /** One photo, or several that crossfade to `active`. */
  photos: readonly PhotoKey[];
  active?: PhotoKey;
  /** Entrance scale, its fixed point, and where it settles (chapter top, in % of the screen). */
  zoom?: { from: number; origin: string; settle: string };
  /** It fills the first screen of a page: fetched with the page, not when it comes near. */
  first?: boolean;
  /** Drawn on the photo and scaled with it (05's <BackdropWord/>). */
  children?: ReactNode;
}

const SETTLE = { from: 1.1, origin: "50% 50%", settle: "0%" };

function Photo({ photo, first = false }: { photo: PhotoKey; first?: boolean }) {
  const data = PHOTOS[photo];
  const ratio = data.width / data.height;
  // object-fit: cover draws the photo wider than a window narrower than the photo itself.
  const sizes = `(min-aspect-ratio: ${Math.round(ratio * 100)}/100) 100vw, ${Math.ceil(ratio * 75)}vw`;
  const common = { alt: "", fill: true, quality: 60, priority: first } as const;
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

export default function ChapterBackdrop({ photos, active = photos[0], zoom = SETTLE, first, children }: ChapterBackdropProps) {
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
  });

  return (
    <div ref={rootRef} aria-hidden="true" className="chapter-backdrop" data-chapter-backdrop={active}>
      <div className="chapter-backdrop__frame">
        <div ref={scaleRef} className="absolute inset-0">
          {photos.map((p) =>
            photos.length > 1 ? (
              <div key={p} className="backdrop-layer" data-active={p === active ? "true" : "false"}>
                <Photo photo={p} />
              </div>
            ) : (
              <Photo key={p} photo={p} first={first} />
            ),
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/** Visual honesty label on the clear part of the photo, where the sample home is discussed (02, 03). */
export function IllustrativeChip() {
  return (
    <span
      aria-hidden="true"
      className="absolute right-3 top-[84px] z-[1] rounded-[2px] bg-[rgba(26,26,26,0.82)] px-2 py-1 font-[family-name:var(--font-montserrat)] text-[12px] font-medium leading-[1.4] text-[#F7F5EF] lg:right-6"
    >
      Illustrative photo
    </span>
  );
}
