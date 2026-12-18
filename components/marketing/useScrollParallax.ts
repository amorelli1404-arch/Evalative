"use client";

import { useEffect, type RefObject } from "react";

/**
 * components/marketing/useScrollParallax.ts
 *
 * Shifts `layerRef`'s element opposite to how far its host section has
 * scrolled past the viewport center, via direct DOM mutation in a
 * rAF-batched scroll listener -- cheaper than driving the same transform
 * through React state on every scroll tick, and keeps the effect strictly
 * on the compositor thread (`transform` only). Extracted from
 * PhotoCarousel so any photo-backed section can tie its background to
 * scroll the same way, not just the full-bleed carousel.
 */
export function useScrollParallax(
  sectionRef: RefObject<HTMLElement | null>,
  layerRef: RefObject<HTMLDivElement | null>,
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
