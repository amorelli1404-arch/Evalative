"use client";

// components/marketing/motion/StickySteps.tsx
//
// Sticky visual + scrolling rows (build-spec §3.4 StickySteps, §1.1
// "sticky" layout, D9, D14, review fix R14). Used by chapter 02 "Choose your
// decision" only.
//
// - The ACTIVE STEP IS REACT STATE driven by an IntersectionObserver that
//   runs in every mode (motion, reduced motion, after the failsafe). A step
//   is active while it spans the 55% line of the viewport ("top 55%" /
//   "bottom 55%"). GSAP only animates the stage crossfade.
// - Motion: incoming layer autoAlpha 0 -> 1 and scale 1.06 -> 1, 0.9s
//   expo.out; outgoing layer -> 0 over 0.6s. Active marker: 2px gold left
//   rule scaleY 0 -> 1 (0.6s) and the letter badge fills ink (CSS).
//   No text dimming (D9).
// - Reduced motion / failsafe: same layout, the panel stays sticky, layers
//   swap with a 150ms CSS opacity fade (D14), driven by the same state.
// - No JS: the mobile pattern at every width (each row shows its own
//   `inline` visual above it, no sticky panel), see globals.css
//   ".sticky-steps".
// - Layout (globals.css): from 1024px with JS, a 12-column grid; the stage
//   panel spans columns 1-6 (position: sticky; top: 68px;
//   height: calc(100svh - 68px)) and the rows columns 7-12, each row
//   min-height 70svh. Never put overflow: hidden/auto on an ancestor of
//   this component (it breaks position: sticky; use overflow-x: clip).
//
// The stage is aria-hidden (decorative photos); every fact in it must also
// be in the rows' text.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gsap, motionAllowed } from "./gsap";
import { DUR, EASE, MOTION_QUERY } from "./tokens";

// Runs before paint on the client (so the outgoing layer never blinks out), plain effect on the server.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface StickyStep {
  /** React key / DOM id suffix. */
  id: string;
  /** Letter badge ("A"…"D"); omit for none. Decorative (aria-hidden). */
  badge?: string;
  /** Layer shown in the sticky panel (desktop with JS), e.g. <ChapterPhoto variant="sticky" …/>. */
  stage: ReactNode;
  /** Visual shown above the row on mobile and without JS, e.g. <ChapterPhoto variant="row" …/>. */
  inline?: ReactNode;
  /** The row body. */
  content: ReactNode;
}

export interface StickyStepsProps {
  steps: readonly StickyStep[];
  /** Rendered above the rows in the right-hand column (e.g. the chapter opener). */
  intro?: ReactNode;
  /** Extra layer over the stage, given the active index (e.g. the caption chip naming the decision). */
  stageOverlay?: (active: number) => ReactNode;
  onActiveChange?: (index: number) => void;
  className?: string;
  stageClassName?: string;
  rowsClassName?: string;
  listClassName?: string;
  stepClassName?: string;
}

export default function StickySteps({
  steps,
  intro,
  stageOverlay,
  onActiveChange,
  className = "",
  stageClassName = "",
  rowsClassName = "",
  listClassName = "",
  stepClassName = "",
}: StickyStepsProps) {
  const [active, setActive] = useState(0);
  const stepEls = useRef<(HTMLLIElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const gsapEnabled = useRef(false);
  const prevActive = useRef(0);

  const setStepRef = useCallback(
    (index: number) => (el: HTMLLIElement | null) => {
      stepEls.current[index] = el;
    },
    [],
  );

  // Active step: IntersectionObserver against the 55% line, in every mode.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = stepEls.current.slice(0, steps.length).filter((el): el is HTMLLIElement => Boolean(el));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number((entry.target as HTMLElement).dataset.stepIndex);
          if (!Number.isNaN(index)) setActive(index);
        }
      },
      { rootMargin: "-55% 0px -45% 0px", threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [steps.length]);

  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  // GSAP crossfade is allowed only inside the no-preference media query and while motion is allowed.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_QUERY, () => {
      gsapEnabled.current = true;
      return () => {
        gsapEnabled.current = false;
        const layers = stageRef.current?.querySelectorAll("[data-step-layer]");
        if (layers && layers.length) {
          gsap.killTweensOf(layers);
          gsap.set(layers, { clearProps: "opacity,visibility,transform" });
        }
      };
    });
    return () => mm.revert();
  }, []);

  useIsoLayoutEffect(() => {
    const prev = prevActive.current;
    prevActive.current = active;
    if (prev === active || !gsapEnabled.current || !motionAllowed() || !stageRef.current) return;
    const layers = Array.from(stageRef.current.querySelectorAll<HTMLElement>("[data-step-layer]"));
    const incoming = layers[active];
    if (!incoming) return;
    // The outgoing layer is still visible (CSS already flipped data-active): pin it at full
    // opacity inline before fading it, so it never blinks out under the incoming one.
    const outgoing = layers[prev];
    if (outgoing && !outgoing.style.opacity) gsap.set(outgoing, { autoAlpha: 1 });
    gsap.fromTo(
      incoming,
      { autoAlpha: 0, scale: 1.06 },
      { autoAlpha: 1, scale: 1, duration: DUR.text, ease: EASE.enter.gsap, overwrite: "auto" },
    );
    layers.forEach((layer, i) => {
      if (i !== active && layer.style.opacity && layer.style.opacity !== "0") {
        gsap.to(layer, { autoAlpha: 0, duration: 0.6, ease: EASE.inOut.gsap, overwrite: "auto" });
      }
    });
  }, [active]);

  return (
    <div className={`sticky-steps ${className}`} data-sticky-steps="">
      <div className={`sticky-steps__stage ${stageClassName}`} aria-hidden="true">
        <div ref={stageRef} className="sticky-steps__panel">
          {steps.map((step, i) => (
            <div key={step.id} data-step-layer="" data-active={i === active ? "true" : "false"} className="sticky-steps__layer">
              {step.stage}
            </div>
          ))}
          {stageOverlay ? <div className="sticky-steps__overlay">{stageOverlay(active)}</div> : null}
        </div>
      </div>
      <div className={`sticky-steps__rows ${rowsClassName}`}>
        {intro}
        <ol className={`sticky-steps__list ${listClassName}`}>
          {steps.map((step, i) => (
            <li
              key={step.id}
              ref={setStepRef(i)}
              data-step-index={i}
              data-active={i === active ? "true" : "false"}
              className={`sticky-steps__step ${stepClassName}`}
            >
              {step.inline ? <div className="sticky-steps__inline">{step.inline}</div> : null}
              <div className="sticky-steps__body">
                <span className="sticky-steps__marker" aria-hidden="true" />
                {step.badge ? (
                  <span className="sticky-steps__badge" aria-hidden="true">
                    {step.badge}
                  </span>
                ) : null}
                {step.content}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
