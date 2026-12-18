"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { useScrollParallax } from "./useScrollParallax";

/**
 * components/marketing/PhotoCarousel.tsx
 *
 * Shared flowing-photo background used by the /about and /pricing heroes
 * -- crossfades between several real licensed photos and always exposes
 * manual controls regardless of motion settings.
 *
 * WCAG 2.2.2 (Pause, Stop, Hide): auto-advance and the Ken Burns drift
 * start on their own and last longer than five seconds, so there is a
 * visible Pause/Play button. Auto-advance also holds while the pointer is
 * over the carousel or keyboard focus is inside it. Under
 * prefers-reduced-motion nothing moves on its own, so the photo stays
 * static and the Pause button is not rendered.
 *
 * The photo buttons are plain buttons ("Show photo N", aria-current on the
 * visible one), not a tablist: there are no tab panels. Each button is a
 * 44px target around a small visual bar.
 * Content (headline, copy, buttons) is passed as children and rendered
 * above the photo layer + dark gradient overlay.
 *
 * Every photo used with this component across the site is Unsplash
 * License (free for commercial use, no permission required) -- credit
 * each photo where its slide array is defined, not here.
 *
 * Loading: only the first slide is in the initial HTML. Each later slide
 * is mounted one step before it is shown, so the page never downloads
 * photos nobody has reached yet. Pass `priority` on a carousel that sits
 * at the top of a page so its first photo is fetched ahead of everything
 * else; leave it off for carousels further down, which load lazily.
 *
 * Motion: every photo continuously drifts with a slow Ken Burns
 * zoom/pan (alternating direction per slide for variety) and the whole
 * photo layer shifts opposite to scroll for a shallow parallax depth
 * effect, tying the photography to the page's motion instead of leaving
 * it as a static backdrop. Both effects animate only `transform`
 * (compositor-friendly) and are explicitly skipped -- not just slowed --
 * under `prefers-reduced-motion`, same as the crossfade.
 */

export interface CarouselSlide {
  url: string;
  alt: string;
}

interface PhotoCarouselProps {
  slides: CarouselSlide[];
  minHeight?: string;
  overlayStrength?: "light" | "medium" | "dark"; // controls gradient darkness for text legibility
  slideDurationMs?: number;
  priority?: boolean; // true for above-the-fold heroes
  sizes?: string; // how wide the carousel renders, for picking a srcset candidate
  /** Shallow scroll-linked parallax on the whole photo layer. Default on. */
  parallax?: boolean;
  /** Max parallax travel in px in either direction. */
  parallaxAmplitude?: number;
  /** Slow continuous Ken Burns zoom/pan per photo. Default on. */
  kenBurns?: boolean;
  children: ReactNode;
}

const OVERLAY_GRADIENTS: Record<NonNullable<PhotoCarouselProps["overlayStrength"]>, string> = {
  light: "linear-gradient(180deg, rgba(20,22,20,0.35) 0%, rgba(20,22,20,0.55) 100%)",
  medium: "linear-gradient(180deg, rgba(20,22,20,0.55) 0%, rgba(20,22,20,0.75) 100%)",
  dark: "linear-gradient(180deg, rgba(20,22,20,0.68) 0%, rgba(20,22,20,0.82) 100%)",
};

const SRCSET_WIDTHS = [800, 1200, 1800];
const KEN_BURNS_NAMES = ["kenburns-a", "kenburns-b"] as const;

// Unsplash sizes an image from its `w` query param, so the same URL can be
// offered at several widths and the browser picks the smallest that fits.
function buildSrcSet(url: string): string | undefined {
  if (!/[?&]w=\d+/.test(url)) return undefined;
  return SRCSET_WIDTHS.map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(", ");
}

export default function PhotoCarousel({
  slides,
  minHeight = "640px",
  overlayStrength = "medium",
  slideDurationMs = 6000,
  priority = false,
  sizes = "100vw",
  parallax = true,
  parallaxAmplitude = 26,
  kenBurns = true,
  children,
}: PhotoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [mountedSlides, setMountedSlides] = useState<number[]>([0]);
  // `paused` is the user's explicit choice from the Pause/Play button;
  // hover and focus only hold auto-advance while they last.
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const parallaxLayerRef = useRef<HTMLDivElement | null>(null);

  useScrollParallax(sectionRef, parallaxLayerRef, parallaxAmplitude, parallax && !prefersReducedMotion);

  const autoAdvance = !prefersReducedMotion && !paused && !hovered && !focusWithin && slides.length > 1;

  useEffect(() => {
    if (!autoAdvance) return;
    const interval = setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, slideDurationMs);
    return () => clearInterval(interval);
  }, [autoAdvance, slides.length, slideDurationMs]);

  // Mount the active slide and the one after it, so the next photo has
  // already loaded by the time the crossfade reaches it.
  useEffect(() => {
    const upcoming = (activeIndex + 1) % slides.length;
    setMountedSlides((prev) => {
      const toAdd = [activeIndex, upcoming].filter((i, pos, arr) => prev.indexOf(i) === -1 && arr.indexOf(i) === pos);
      return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
    });
  }, [activeIndex, slides.length]);

  const kenBurnsActive = kenBurns && !prefersReducedMotion;
  // Something moves on its own (slides or Ken Burns), so a pause control is required.
  const hasAutoMotion = !prefersReducedMotion && (slides.length > 1 || kenBurns);
  const showControls = slides.length > 1 || hasAutoMotion;
  const kenBurnsDurationMs = Math.max(14000, slideDurationMs * Math.max(slides.length, 2));
  // Parallax amplitude on either side, so the layer needs to be taller
  // than the section by 2x that amount to avoid exposing an edge.
  const parallaxOverscan = parallax ? parallaxAmplitude : 0;

  return (
    <section
      ref={sectionRef}
      className="relative w-full flex items-center justify-center overflow-hidden"
      style={{ minHeight }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false);
      }}
    >
      <div
        ref={parallaxLayerRef}
        className="absolute left-0 right-0"
        style={{ top: -parallaxOverscan, bottom: -parallaxOverscan }}
      >
        {slides.map((slide, i) => {
          if (mountedSlides.indexOf(i) === -1) return null;
          const isLead = priority && i === 0;
          // React expects the camelCase prop name here -- spreading a lowercase
          // `fetchpriority` key is what triggers the "Invalid DOM property"
          // console warning, not what avoids it.
          const fetchPriorityAttr: { fetchPriority?: "high" | "low" } = priority
            ? { fetchPriority: isLead ? "high" : "low" }
            : {};
          return (
            <div
              key={slide.url}
              className="absolute inset-0 overflow-hidden"
              aria-hidden={i === activeIndex ? undefined : true}
              style={{
                opacity: i === activeIndex ? 1 : 0,
                transition: prefersReducedMotion ? "none" : "opacity 1.2s ease-in-out",
              }}
            >
              <img
                src={slide.url}
                srcSet={buildSrcSet(slide.url)}
                sizes={sizes}
                alt={slide.alt}
                loading={isLead ? "eager" : "lazy"}
                decoding="async"
                {...fetchPriorityAttr}
                className="w-full h-full object-cover"
                style={{
                  animationName: kenBurnsActive ? KEN_BURNS_NAMES[i % KEN_BURNS_NAMES.length] : "none",
                  animationDuration: `${kenBurnsDurationMs}ms`,
                  animationTimingFunction: "var(--ease-editorial)",
                  animationIterationCount: "infinite",
                  animationDirection: "alternate",
                  animationFillMode: "both",
                  animationPlayState: paused ? "paused" : "running",
                  transform: kenBurnsActive ? undefined : "scale(1.01)",
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="absolute inset-0" style={{ background: OVERLAY_GRADIENTS[overlayStrength] }} />

      <div className="relative z-10 w-full flex flex-col items-center">
        {children}

        {showControls && (
          <div className="mk-focus-dark flex items-center gap-1 mt-8" role="group" aria-label="Photo controls">
            {slides.length > 1 &&
              slides.map((slide, i) => {
                const isActive = i === activeIndex;
                return (
                  <button
                    key={slide.url}
                    type="button"
                    aria-label={`Show photo ${i + 1}`}
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => setActiveIndex(i)}
                    className="flex items-center justify-center"
                    style={{ width: "44px", height: "44px", border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  >
                    <span
                      aria-hidden="true"
                      className="block transition-transform duration-300 ease-out"
                      style={{
                        width: "22px",
                        height: "8px",
                        borderRadius: "4px",
                        backgroundColor: isActive ? "#F5F4EF" : "rgba(245,244,239,0.6)",
                        transform: isActive ? "scaleX(1)" : "scaleX(0.36)",
                        transformOrigin: "center",
                        transitionProperty: "transform, background-color",
                      }}
                    />
                  </button>
                );
              })}
            {hasAutoMotion && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play photo slideshow" : "Pause photo slideshow"}
                className="ml-2 inline-flex items-center justify-center gap-2 px-4 text-[13px] font-semibold"
                style={{
                  minWidth: "44px",
                  minHeight: "44px",
                  color: "#F7F5EF",
                  backgroundColor: "rgba(20,22,20,0.55)",
                  border: "1px solid rgba(247,245,239,0.45)",
                  borderRadius: 2,
                  cursor: "pointer",
                }}
              >
                {paused ? (
                  <svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 12 12">
                    <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 12 12">
                    <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" fill="currentColor" />
                  </svg>
                )}
                <span aria-hidden="true">{paused ? "Play" : "Pause"}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
