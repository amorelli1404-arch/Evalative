"use client";

import { useEffect, useState } from "react";

/**
 * components/marketing/usePrefersReducedMotion.ts
 *
 * Tracks the `prefers-reduced-motion` media query live (not just at
 * mount), so components can gate continuous motion (Ken Burns, parallax)
 * and react if the user changes the OS setting mid-session. Shared by
 * PhotoCarousel and any other component driving its own scroll/continuous
 * animation outside the Reveal/useScrollReveal one-shot pattern.
 */
export function usePrefersReducedMotion(): boolean {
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
