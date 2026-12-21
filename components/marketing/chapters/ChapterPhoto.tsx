"use client";

// components/marketing/chapters/ChapterPhoto.tsx
//
// A chapter photo with its reveal and parallax (build-spec §1.1 layout
// variants, §3.4 ChapterPhoto = ImageReveal + ImageParallax, §5.3
// rendering rules, §5.4 overlays).
//
// Variants (the frame this component draws; the chapter wrapper places it):
//   split   aspect 16:9 on mobile, 4:3 from 1024px. Openers of 03, 04, 05, 07.
//           Bleeding to the right viewport edge is the wrapper's grid job.
//   full    fills its positioned parent (absolute inset 0; give the parent
//           min-height: 100svh). 06. Art-directed <picture>: the portrait
//           master below aspect 3:4. Includes the §5.4 ink scrims.
//   sticky  fills its parent (a StickySteps stage layer). 02 desktop panel.
//           No reveal, no parallax (D14, concurrency budget).
//   row     aspect 4:5. 02 rows on mobile and without JS.
//   band    40svh on mobile, 45svh from 1024px, full width. 08.
//
// Motion: reveal clipPath inset(10% 6% 10% 6%) -> inset(0) 1.4s with the
// inner image scale 1.12 -> 1 over 1.8s, expo.out, once, start "top 85%"
// (mobile inset 6%/4%, scale 1.08). Then parallax on the wrapper, ±6% of
// the frame (mobile ±4%), scrub: true, inner box inset -6% 0.
// Pass parallax={false} where another scrubbed layer shares the viewport
// (05 opener: the Methodology timeline is scrubbed).
// Reduced motion / failsafe / no JS: the photo is static and visible.
//
// Images: next/image, lazy (never priority), quality 60, alt "" (every
// chapter photo is decorative; the opener text carries the meaning). The
// "Illustrative photo" chip is aria-hidden visual honesty labelling.
// `sizes` states the DRAWN width (object-fit: cover draws landscape photos
// wider than tall boxes; review fix R10).

import Image, { getImageProps } from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { MARKETING_FONT as F, MARKETING_COLORS as C } from "../tokens";
import { gsap, markMotionDone, useMotionPattern } from "../motion/gsap";
import { DIST, DUR, EASE, SCROLL } from "../motion/tokens";
import { PHOTOS, type PhotoKey } from "./photos";

export type ChapterPhotoVariant = "split" | "full" | "sticky" | "row" | "band";

export interface ChapterPhotoProps {
  photo: PhotoKey;
  variant: ChapterPhotoVariant;
  /** Chip text. Default: PHOTOS[photo].caption. null hides the chip. */
  caption?: string | null;
  captionPosition?: "bottom-left" | "bottom-right" | "top-left" | "top-right";
  /** Reveal on entry. Default true except "sticky". */
  reveal?: boolean;
  /** Scrubbed parallax. Default true for split, full and band. */
  parallax?: boolean;
  /** Override the computed `sizes`. */
  sizes?: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  /** Extra layers over the photo (inside the frame, above the scrim). */
  children?: ReactNode;
}

const FRAME_CLASS: Record<ChapterPhotoVariant, string> = {
  split: "relative w-full overflow-hidden aspect-video lg:aspect-[4/3]",
  full: "absolute inset-0 overflow-hidden",
  sticky: "absolute inset-0 overflow-hidden",
  row: "relative w-full overflow-hidden aspect-[4/5]",
  band: "relative w-full overflow-hidden h-[40svh] lg:h-[45svh]",
};

const CAPTION_POS: Record<NonNullable<ChapterPhotoProps["captionPosition"]>, string> = {
  "bottom-left": "left-3 bottom-3",
  "bottom-right": "right-3 bottom-3",
  "top-left": "left-3 top-3",
  "top-right": "right-3 top-3",
};

function defaultSizes(variant: ChapterPhotoVariant, ratio: number): string {
  switch (variant) {
    case "split":
      // 3:2 in a 4:3 box at 7/12 columns is drawn ≈1.13 × 58vw; a 2:1 photo (aerial) ≈1.5 × the box.
      return ratio > 1.8 ? "(min-width:1024px) 88vw, 115vw" : "(min-width:1024px) 66vw, 100vw";
    case "sticky":
      return "(min-width:1024px) 88vw, 190vw";
    case "row":
      // 02's mobile rows (4:5 box, 3:2 photo drawn ≈1.9× the box): capped at about 2× the drawn
      // width so a 3× phone requests 1200–1920w (≤ ~80 KB) instead of the 2400 master (§5.3 budget).
      return "(min-width:1024px) 88vw, 128vw";
    case "band":
      return "(max-width:1023px) 130vw, 100vw";
    case "full":
    default:
      return "100vw";
  }
}

/** Parallax travel as yPercent of the inner box (which is 112% of the frame), so it never exposes an edge. */
const parallaxYPercent = (framePercent: number) => (framePercent * 100) / (100 + 2 * DIST.parallax[0]);

const IMG_CLASS = "object-cover [object-position:var(--fp-m)] lg:[object-position:var(--fp-d)]";

export default function ChapterPhoto({
  photo,
  variant,
  caption,
  captionPosition,
  reveal,
  parallax,
  sizes,
  alt = "",
  className = "",
  style,
  children,
}: ChapterPhotoProps) {
  const data = PHOTOS[photo];
  const frameRef = useRef<HTMLDivElement>(null);
  const pxRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<HTMLDivElement>(null);

  const doReveal = reveal ?? variant !== "sticky";
  const doParallax = parallax ?? (variant === "split" || variant === "full" || variant === "band");
  const resolvedSizes = sizes ?? defaultSizes(variant, data.width / data.height);
  const chip = caption === null ? null : (caption ?? data.caption);
  // Full-bleed band: bottom-right, clear of the fixed progress rail on the left (≥1280px).
  const chipPos = captionPosition ?? (variant === "full" ? "top-right" : variant === "band" ? "bottom-right" : "bottom-left");
  const fpVars = { "--fp-d": data.fpDesktop, "--fp-m": data.fpMobile } as CSSProperties;

  useMotionPattern(
    frameRef,
    ({ mobile }) => {
      const frame = frameRef.current;
      const scaleBox = scaleRef.current;
      const pxBox = pxRef.current;
      if (!frame || !scaleBox || !pxBox) return;

      if (doReveal) {
        gsap
          .timeline({
            defaults: { ease: EASE.enter.gsap },
            scrollTrigger: { trigger: frame, start: SCROLL.mediaStart, once: true },
            onComplete() {
              gsap.set(frame, { clearProps: "clipPath" });
              gsap.set(scaleBox, { clearProps: "transform" });
              markMotionDone(frame);
            },
          })
          .fromTo(frame, { clipPath: mobile ? DIST.photoInset[1] : DIST.photoInset[0] }, { clipPath: "inset(0% 0% 0% 0%)", duration: DUR.media }, 0)
          .fromTo(scaleBox, { scale: mobile ? DIST.photoScale[1] : DIST.photoScale[0] }, { scale: 1, duration: DUR.settle }, 0);
      }

      if (doParallax) {
        const amp = parallaxYPercent(mobile ? DIST.parallax[1] : DIST.parallax[0]);
        gsap.fromTo(
          pxBox,
          { yPercent: -amp },
          {
            yPercent: amp,
            ease: "none",
            scrollTrigger: {
              trigger: frame,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
              onToggle: (self) => {
                pxBox.style.willChange = self.isActive ? "transform" : "";
              },
            },
          },
        );
      }
    },
    [doReveal, doParallax, photo],
  );

  let img: ReactNode;
  if (variant === "full") {
    // Art direction (Next 14.2 getImageProps): portrait master below aspect 3:4.
    const common = { alt, fill: true, sizes: "100vw", quality: 60 } as const;
    const { props: desktop } = getImageProps({ ...common, src: data.src });
    const mobileSrcSet = data.mobile ? getImageProps({ ...common, src: data.mobile.src }).props.srcSet : undefined;
    img = (
      <picture>
        {mobileSrcSet ? <source media="(max-aspect-ratio: 3/4)" srcSet={mobileSrcSet} sizes="100vw" /> : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...desktop} className={IMG_CLASS} style={{ ...desktop.style, ...fpVars }} />
      </picture>
    );
  } else {
    img = <Image src={data.src} alt={alt} fill sizes={resolvedSizes} quality={60} className={IMG_CLASS} style={fpVars} />;
  }

  return (
    <div
      ref={frameRef}
      data-photo-reveal={doReveal ? "" : undefined}
      data-photo={photo}
      data-photo-variant={variant}
      className={`${FRAME_CLASS[variant]} ${className}`}
      style={{ backgroundColor: C.navy, ...style }}
    >
      <div
        ref={pxRef}
        data-photo-parallax=""
        className="absolute inset-x-0"
        style={doParallax ? { top: `-${DIST.parallax[0]}%`, bottom: `-${DIST.parallax[0]}%` } : { top: 0, bottom: 0 }}
      >
        <div ref={scaleRef} className="absolute inset-0">
          {img}
        </div>
      </div>

      {variant === "full" ? (
        <>
          {/* §5.4 scrims: desktop two gradients; mobile one flat 45% ink (lighter sky and gable) plus a gradient that darkens from 10% down, under the opener text (T9). */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden lg:block"
            style={{
              background:
                "linear-gradient(90deg, rgba(14,14,14,.82) 0%, rgba(14,14,14,.62) 45%, rgba(14,14,14,.2) 100%), linear-gradient(180deg, rgba(14,14,14,0) 40%, rgba(14,14,14,.7) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 lg:hidden"
            style={{ background: "linear-gradient(180deg, rgba(14,14,14,0) 10%, rgba(14,14,14,.45) 35%, rgba(14,14,14,.7) 100%), rgba(14,14,14,.45)" }}
          />
        </>
      ) : null}

      {children}

      {chip ? (
        <span
          aria-hidden="true"
          className={`absolute ${CAPTION_POS[chipPos]} uppercase`}
          style={{
            fontFamily: F.mono,
            fontWeight: 500,
            fontSize: "12px",
            letterSpacing: "0.06em",
            lineHeight: 1.4,
            color: C.onDark,
            backgroundColor: "rgba(26,26,26,0.82)",
            borderRadius: 2,
            padding: "3px 8px",
          }}
        >
          {chip}
        </span>
      ) : null}
    </div>
  );
}
