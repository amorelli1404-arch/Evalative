"use client";

import dynamic from "next/dynamic";
import { forwardRef, useCallback, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import type { ConditionSurveyAnswers } from "../../lib/types";
import { flyTo } from "./light/scroll";
import { ScrollTrigger } from "./motion/gsap";
import DecisionGallery from "./decisions/DecisionGallery";
import Questions from "./decisions/Questions";
import Result from "./decisions/Result";
import { decisionFor, GOALS, isGoal, type Goal } from "./decisions/decisions";
import { buildResult, SAMPLE_FACTS, type DemoResult } from "./decisions/demoResult";
import { StatusTag } from "./ui";
import "./decisions.css";

// In a file of its own, fetched once the page runs: keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InteractiveDemo.tsx
 *
 * The interactive sample inside chapter 03 "Choose your decision"
 * (chapters/ChDecisions.tsx supplies the frame, the opener and the photo
 * behind it). Its root carries the anchor id="demo". The demo always runs on
 * one fixed sample home (DEFAULT_ASSUMPTIONS); it never asks for or looks up
 * an address. It is a form, so it is never pinned or animated on scroll, and
 * it never counts numbers up (D10).
 *
 * Flow, all in one place: the four photographs (DecisionGallery) -> one or two
 * questions (Questions: two for renovating, one for the others) -> the verdict
 * (Result), both on one sheet of dark glass over the chosen photo, beside the
 * question and the inputs of the sample home.
 *
 * A decision handed over from the cover (the `prefill` prop) or by
 * ?decision=... in the URL opens on the questions. After a hand-off through
 * `prefill`, focus moves to the first answer once it has rendered (the
 * caller scrolls the card into view).
 *
 * The demo needs JavaScript. Without it the photographs show, with a note
 * pointing at the sample verdict below.
 */

type Step = "decision" | "wizard" | "loading" | "result";
export type { Goal };

// What the cover's button hands over: only the decision. A new object
// on every submit restarts the demo, even when the same decision is picked
// twice.
export interface DemoPrefill {
  goal: Goal;
}

const LOADING_MS = 900;
/** The row of photographs has faded by then, so only the growing photo is seen while the page moves up. */
const SCROLL_AFTER_MS = 200;

/** Controls inside the demo card, in DOM order. */
export const DEMO_CONTROL_SELECTOR = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]";

/** Focuses the first control in the demo card ([data-demo-card]) under `root`, without scrolling. Returns whether it found one. */
export function focusFirstDemoControl(root: ParentNode | null): boolean {
  const card = root?.querySelector<HTMLElement>("[data-demo-card]");
  // The photographs keep their place behind an open sample, but take no part in it.
  const control = Array.from(card?.querySelectorAll<HTMLElement>(DEMO_CONTROL_SELECTOR) ?? []).find((el) => !el.closest("[inert]"));
  if (!control) return false;
  control.focus({ preventScroll: true });
  return true;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Focus a step heading without a scroll jump; bring it into view only if it is off screen. */
function focusHeading(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  const top = el.getBoundingClientRect().top;
  if (top < 72 || top > window.innerHeight - 120) void flyTo(el, (el.offsetHeight - window.innerHeight) / 2); // to the middle
}

const LEAVING_KEYS = ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp", " ", "Tab"];

/**
 * Whether the visitor has moved on since their last press in the demo: they
 * pressed something else, or scrolled away. The verdict comes a second after
 * the last answer, and must not pull them back to it.
 */
function useMovedOn(rootRef: RefObject<HTMLElement>): () => boolean {
  const last = useRef({ y: 0, scrolled: false, elsewhere: false });
  useEffect(() => {
    const see = (e: Event) => {
      const inside = e.target instanceof Node && Boolean(rootRef.current?.contains(e.target));
      if (e.type === "click" && inside) last.current = { y: window.scrollY, scrolled: false, elsewhere: false };
      else if (e.type === "pointerdown") last.current.elsewhere ||= !inside;
      else if (e instanceof KeyboardEvent) {
        if (e.key === "Tab") last.current.elsewhere = true;
        else if (LEAVING_KEYS.includes(e.key)) last.current.scrolled = true;
      } else if (e.type !== "click") last.current.scrolled = true;
    };
    const types = ["wheel", "touchmove", "pointerdown", "keydown", "click"];
    types.forEach((type) => window.addEventListener(type, see, { passive: true, capture: true }));
    return () => types.forEach((type) => window.removeEventListener(type, see, { capture: true }));
  }, [rootRef]);
  return useCallback(() => last.current.elsewhere || (last.current.scrolled && Math.abs(window.scrollY - last.current.y) > 40), []);
}

/** The photo has grown (760 ms) and the page has set off for the sample by then. */
const MEASURE_AFTER_MS = 900;

/**
 * The questions, the verdict and its formula make the chapter longer or
 * shorter: the scroll scenes below it are measured again, once nobody scrolls
 * any more. Else they would play before they are in view.
 */
function useMeasuredAgain(rootRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("ResizeObserver" in window)) return;
    let height = 0;
    let timer = 0;
    const watch = new ResizeObserver(([entry]) => {
      const now = Math.round(entry.contentRect.height);
      if (now === height) return;
      if (height) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => ScrollTrigger.refresh(true), MEASURE_AFTER_MS);
      }
      height = now;
    });
    watch.observe(root);
    return () => {
      window.clearTimeout(timer);
      watch.disconnect();
    };
  }, [rootRef]);
}

/**
 * Back at the four photographs: the chapter from its top where all of it fits
 * the window, else the photographs below the header. At once, because at this
 * moment one sees only the photo that fills the window.
 */
function showPhotographs(root: HTMLElement | null) {
  const section = root?.closest("section");
  const row = root?.querySelector("ul");
  if (!root || !section || !row) return;
  const chapterTop = section.getBoundingClientRect().top;
  const top = row.getBoundingClientRect().bottom - chapterTop <= window.innerHeight ? chapterTop : root.getBoundingClientRect().top - 88;
  window.scrollTo({ top: window.scrollY + top, behavior: "instant" as ScrollBehavior });
  root.querySelector<HTMLElement>("[data-open] [data-decision-goal]")?.focus({ preventScroll: true });
}

/** The fixed inputs behind every verdict here, beside the sheet. */
function SampleHome() {
  return (
    <div className="home-facts">
      <div className="home-facts__head">
        <h4>The sample home</h4>
        <StatusTag tone="sample" onDark />
      </div>
      <dl>
        {SAMPLE_FACTS.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p>Everyone sees the same sample home. The demo doesn&apos;t look up real addresses yet. Illustrative photo.</p>
    </div>
  );
}

export interface InteractiveDemoProps {
  prefill?: DemoPrefill | null;
  /** The started decision, or null while the photographs show. `fromPhoto`: the visitor pressed the button on its photo. */
  onGoalChange?: (goal: Goal | null, fromPhoto: boolean) => void;
  className?: string;
}

const InteractiveDemo = forwardRef<HTMLDivElement, InteractiveDemoProps>(function InteractiveDemo({ prefill, onGoalChange, className = "" }, ref) {
  const [step, setStep] = useState<Step>("decision");
  /** The photograph that is open; the way back from a sample leads to it. */
  const [open, setOpen] = useState<Goal>(GOALS[0]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [fromPhoto, setFromPhoto] = useState(false);
  // Remounts the questions on every new run so the answers start empty.
  const [run, setRun] = useState(0);
  // Set by a prefill hand-off: focus the first answer once the questions have rendered.
  const [focusFirstControl, setFocusFirstControl] = useState(0);
  const [result, setResult] = useState<DemoResult | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRootRef = useCallback(
    (el: HTMLDivElement | null) => {
      rootRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref]
  );
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const movedOn = useMovedOn(rootRef);
  useMeasuredAgain(rootRef);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const start = useCallback(
    (next: Goal, pressedOnPhoto: boolean) => {
      clearTimer();
      setOpen(next);
      setGoal(next);
      setFromPhoto(pressedOnPhoto);
      setResult(null);
      setRun((n) => n + 1);
      setStep("wizard");
    },
    [clearTimer]
  );

  // Shared links (/?decision=sell_vs_rent#demo): start on the questions.
  // Focus is left where it is because the visitor hasn't acted yet.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("decision");
    if (isGoal(fromUrl)) start(fromUrl, false);
  }, [start]);

  useEffect(() => {
    onGoalChange?.(goal, fromPhoto);
  }, [goal, fromPhoto, onGoalChange]);

  // Hand-off from the cover: restart on the questions and
  // move focus to the first answer (the caller scrolls the card into view).
  useEffect(() => {
    if (prefill && isGoal(prefill.goal)) {
      start(prefill.goal, false);
      setFocusFirstControl((n) => n + 1);
    }
  }, [prefill, start]);

  useEffect(() => {
    if (focusFirstControl === 0) return;
    focusFirstDemoControl(rootRef.current);
  }, [focusFirstControl]);

  // Focus the open photograph's button or the result heading after a visitor-initiated change.
  useEffect(() => {
    if (focusRequest === 0) return;
    if (step === "decision") showPhotographs(rootRef.current);
    else if (step === "result") focusHeading(resultHeadingRef.current);
  }, [focusRequest, step]);

  const restart = () => {
    clearTimer();
    setGoal(null);
    setResult(null);
    setStep("decision");
    setFocusRequest((n) => n + 1);
  };

  const handleComplete = (answers: ConditionSurveyAnswers) => {
    const picked = isGoal(answers.primary_goal) ? answers.primary_goal : goal ?? GOALS[0];
    const next = buildResult(picked, answers);
    /** `stay`: the visitor is still here. Whoever has scrolled on meanwhile keeps their place and the focus. */
    const show = (stay: boolean) => {
      timerRef.current = null;
      setResult(next);
      setStep("result");
      if (stay) setFocusRequest((n) => n + 1);
    };
    clearTimer();
    if (prefersReducedMotion()) {
      show(true);
      return;
    }
    setStep("loading");
    timerRef.current = setTimeout(() => show(!movedOn()), LOADING_MS);
  };

  const handleStart = (e: MouseEvent<HTMLAnchorElement>, next: Goal) => {
    // Plain left click only; modified clicks keep the link's own behaviour (new tab with the decision open).
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    start(next, true);
    // The sample has the screen for itself: its top comes up below the header.
    const card = rootRef.current?.querySelector<HTMLElement>("[data-demo-card]");
    timerRef.current = setTimeout(() => card && void flyTo(card), prefersReducedMotion() ? 0 : SCROLL_AFTER_MS);
  };

  const decision = goal ? decisionFor(goal) : null;

  return (
    <div ref={setRootRef} id="demo" className={`w-full ${className}`}>
      <div data-demo-card data-demo-goal={goal ?? ""} data-demo-step={step} className="decide__card">
        <DecisionGallery open={open} onOpen={setOpen} onStart={handleStart} away={step !== "decision"} />

        {goal && decision && (
          <div key={run} className="sample">
            <div className="sample__side">
              <div className="sample__head">
                <h3 className="title">
                  <span className="block">{decision.question[0]} </span>
                  <span className="block">{decision.question[1]}</span>
                </h3>
                <p className="lede">{decision.gets}</p>
              </div>
              <SampleHome />
            </div>

            <div className="glass sample__sheet">
              {step === "wizard" && (
                <div className="ask">
                  <Questions goal={goal} focusOnMount={fromPhoto} onBack={restart} onComplete={handleComplete} />
                  <p className="ask__weighs">The answer counts {decision.weighs}.</p>
                </div>
              )}

              {/* Announces the loading message, then that the verdict is ready;
                  focus then moves to the result heading. */}
              <div role="status" aria-live="polite" aria-atomic="true" className={step === "loading" ? "title title--sm sample__running" : "sr-only"}>
                {step === "loading" ? "Working out the numbers\u2026" : step === "result" ? "Sample verdict ready." : ""}
              </div>

              {step === "result" && result && <Result ref={resultHeadingRef} result={result} onRestart={restart} onOpenReport={() => setReportOpen(true)} />}
            </div>
          </div>
        )}
      </div>

      <noscript>
        <p className="decide__noscript">
          The sample needs JavaScript. You can still read a <a href="#verdict">finished sample verdict</a> below.
        </p>
      </noscript>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} decision={goal ?? undefined} shown={result ?? undefined} />
    </div>
  );
});

export default InteractiveDemo;
