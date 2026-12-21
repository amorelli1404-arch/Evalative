"use client";

import { useRef } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { gsap, markMotionDone, useMotionPattern } from "./motion/gsap";
import { DIST, DUR, EASE, SCROLL, STAGGER } from "./motion/tokens";

/**
 * components/marketing/Destinations.tsx
 *
 * A compact three-photo strip that closes the "How a verdict is made"
 * section (Methodology.tsx renders it). It used to be its own section;
 * design brief §2.7 folds it into the method so the photos sit next to
 * the sentence about local data and confidence.
 *
 * Photos are representative, not coverage claims, and the caption says so.
 * They stay hotlinked from images.unsplash.com in this build (self-hosting
 * them is a follow-up, build-spec §5.1); photographers are in CREDITS.md.
 *
 * Motion (build-spec §3.4 ChapterPhoto, reveal only, no parallax: 05's
 * scrubbed layer is the Methodology timeline): each frame unmasks
 * clipPath inset(10% 6%) -> inset(0) over 1.4s while the image settles
 * from scale 1.12 to 1 over 1.8s, expo.out, 0.06s apart, once, start
 * "top 85%" (mobile inset 6%/4%, scale 1.08). Reduced motion, the failsafe
 * or no JS: the photos are static and visible.
 */

interface Market {
  imageUrl: string;
  imageAlt: string;
  label: string;
}

// Photos: Unsplash License (skyline photo 1611005813863; SnapSaga
// @catauggie; Haberdoedas). Representative images, not coverage claims:
// alt text never names a real city.
const MARKETS: Market[] = [
  {
    imageUrl: "https://images.unsplash.com/photo-1611005813863-6c1bc3d3908b",
    imageAlt: "A downtown skyline (representative photo)",
    label: "Fast-growing metros",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec",
    imageAlt: "A tree-lined suburban street (representative photo)",
    label: "Suburban neighborhoods",
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1755103114153-eb0a66e3725a",
    imageAlt: "A modern apartment building (representative photo)",
    label: "City apartments",
  },
];

const src = (base: string, w: number) => `${base}?auto=format&fit=crop&w=${w}&h=${Math.round((w * 3) / 4)}&q=70`;

export const DESTINATIONS_CAPTION =
  "Designed around public US price, rate and housing data (not connected yet). How confident a verdict can be will depend on how much local data exists. Photos are representative, not coverage claims.";

export function DestinationsStrip({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLElement>(null);

  useMotionPattern(rootRef, ({ mobile }) => {
    const root = rootRef.current;
    if (!root) return;
    const frames = Array.from(root.querySelectorAll<HTMLElement>("[data-photo-reveal]"));
    const images = frames.map((f) => f.querySelector<HTMLElement>("[data-photo-scale]")).filter((el): el is HTMLElement => Boolean(el));
    if (!frames.length) return;
    gsap
      .timeline({
        defaults: { ease: EASE.enter.gsap },
        scrollTrigger: { trigger: root, start: SCROLL.mediaStart, once: true },
        onComplete() {
          gsap.set(frames, { clearProps: "clipPath" });
          gsap.set(images, { clearProps: "transform" });
          markMotionDone(frames);
        },
      })
      .fromTo(
        frames,
        { clipPath: mobile ? DIST.photoInset[1] : DIST.photoInset[0] },
        { clipPath: "inset(0% 0% 0% 0%)", duration: DUR.media, stagger: STAGGER.item },
        0,
      )
      .fromTo(images, { scale: mobile ? DIST.photoScale[1] : DIST.photoScale[0] }, { scale: 1, duration: DUR.settle, stagger: STAGGER.item }, 0);
  });

  return (
    <figure ref={rootRef} className={className}>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        {MARKETS.map((m) => (
          <li key={m.label}>
            <div data-photo-reveal="" className="relative aspect-[4/3] overflow-hidden" style={{ borderRadius: 2, backgroundColor: C.hairlineOnLight }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- remote Unsplash image; no next/image remotePatterns configured */}
              <img
                data-photo-scale=""
                src={src(m.imageUrl, 800)}
                srcSet={`${src(m.imageUrl, 480)} 480w, ${src(m.imageUrl, 800)} 800w, ${src(m.imageUrl, 1100)} 1100w`}
                sizes="(min-width: 1200px) 370px, (min-width: 640px) 31vw, 100vw"
                width={800}
                height={600}
                alt={m.imageAlt}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
                // Short-term house grade for the remote stock photos (the planned fix self-hosts them via build-photos.mjs).
                style={{ filter: "saturate(.88) sepia(.06)" }}
              />
            </div>
            <span
              className="mt-3 block"
              style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: C.inkMuted }}
            >
              {m.label}
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="mt-6 max-w-[65ch]" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.6, color: C.inkMuted, textWrap: "pretty" }}>
        {DESTINATIONS_CAPTION}
      </figcaption>
    </figure>
  );
}

export default DestinationsStrip;
