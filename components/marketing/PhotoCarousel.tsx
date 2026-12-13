"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * components/marketing/PhotoCarousel.tsx
 *
 * Shared flowing-photo background used across Hero, FoundingOffer, the
 * About page hero, and NearbyMatchFeature -- crossfades between several
 * real licensed photos, pauses auto-advance for prefers-reduced-motion,
 * and always exposes manual dot controls regardless of motion settings.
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

function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  return prefersReducedMotion;
}

/**
 * Shifts `layerRef`'s element opposite to how far its host section has
 * scrolled past the viewport center, via direct DOM mutation in a
 * rAF-batched scroll listener -- cheaper than driving the same transform
 * through React state on every scroll tick, and keeps the effect strictly
 * on the compositor thread (`transform` only).
 */
function useScrollParallax(
  sectionRef: React.RefObject<HTMLElement | null>,
  layerRef: React.RefObject<HTMLDivElement | null>,
  amplitude: number,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const section = sectionRef.current;
    const layer = layerRef.current;
    if (!section || !layer) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const centerDelta = rect.top + rect.height / 2 - viewportHeight / 2;
      const progress = Math.max(-1, Math.min(1, centerDelta / viewportHeight));
      layer.style.transform = `translate3d(0, ${(progress * amplitude).toFixed(2)}px, 0)`;
    };
    const onScrollOrResize = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sectionRef, layerRef, amplitude, enabled]);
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
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const parallaxLayerRef = useRef<HTMLDivElement | null>(null);

  useScrollParallax(sectionRef, parallaxLayerRef, parallaxAmplitude, parallax && !prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion || slides.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, slideDurationMs);
    return () => clearInterval(interval);
  }, [prefersReducedMotion, slides.length, slideDurationMs]);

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
  const kenBurnsDurationMs = Math.max(14000, slideDurationMs * Math.max(slides.length, 2));
  // Parallax amplitude on either side, so the layer needs to be taller
  // than the section by 2x that amount to avoid exposing an edge.
  const parallaxOverscan = parallax ? parallaxAmplitude : 0;

  return (
    <section ref={sectionRef} className="relative w-full flex items-center justify-center overflow-hidden" style={{ minHeight }}>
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

        {slides.length > 1 && (
          <div className="flex items-center gap-2 mt-8" role="tablist" aria-label="Image selector">
            {slides.map((slide, i) => {
              const isActive = i === activeIndex;
              return (
                <button
                  key={slide.url}
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show image ${i + 1} of ${slides.length}`}
                  onClick={() => setActiveIndex(i)}
                  className="transition-transform duration-300 ease-out"
                  style={{
                    width: "22px",
                    height: "8px",
                    borderRadius: "4px",
                    backgroundColor: isActive ? "#F5F4EF" : "rgba(245,244,239,0.45)",
                    transform: isActive ? "scaleX(1)" : "scaleX(0.36)",
                    transformOrigin: "center",
                    transitionProperty: "transform, background-color",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
