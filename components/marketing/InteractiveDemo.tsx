"use client";

import { forwardRef, useCallback, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { flyTo } from "./light/scroll";
import { useMeasuredAgain } from "./motion/useMeasuredAgain";
import DecisionGallery from "./decisions/DecisionGallery";
import KitchenQuestion, { type KitchenAge } from "./decisions/KitchenQuestion";
import Result from "./decisions/Result";
import { decisionFor, GOALS, isGoal, type Goal } from "./decisions/decisions";
import { buildResult, SAMPLE_FACTS, type DemoResult } from "./decisions/demoResult";
import { StatusTag } from "./ui";
import "./decisions.css";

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
 * Flow, all in one place: the four photographs (DecisionGallery) -> the answer
 * (Result), on one sheet of dark glass over the chosen photo, beside the
 * question and the inputs of the sample home. Only renovating asks something
 * first (KitchenQuestion): the other answers have nothing to wait for.
 *
 * A decision handed over from the cover (the `prefill` prop) or by
 * ?decision=... in the URL opens the same way. After a press, focus moves to
 * the heading of what has opened (the page is scrolled to it separately).
 *
 * The demo needs JavaScript. Without it the photographs show, with a note
 * pointing at the dashboard below.
 */

type Step = "decision" | "question" | "loading" | "result";
/** What opened the sample: the button on its photo, the cover, or a link with ?decision=... */
type OpenedBy = "photo" | "cover" | "link";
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
 * pressed something else, or scrolled away. The result comes a second after
 * the kitchen's answer, and must not pull them back to it.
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

/** The fixed inputs behind every answer here, beside the sheet. */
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
      <p>To use your own numbers, open the dashboard. Illustrative photo.</p>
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
  const [openedBy, setOpenedBy] = useState<OpenedBy>("link");
  // Remounts the sample on every new run so that it starts empty.
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<DemoResult | null>(null);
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
  const answeredFocus = useRef(0);
  const movedOn = useMovedOn(rootRef);
  useMeasuredAgain(rootRef, MEASURE_AFTER_MS);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const start = useCallback(
    (next: Goal, by: OpenedBy) => {
      const asks = next === "renovation_evaluation";
      clearTimer();
      setOpen(next);
      setGoal(next);
      setOpenedBy(by);
      setResult(asks ? null : buildResult(next));
      setRun((n) => n + 1);
      setStep(asks ? "question" : "result");
    },
    [clearTimer]
  );

  // Shared links (/?decision=sell_vs_rent#demo): open that sample.
  // Focus is left where it is because the visitor hasn't acted yet.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("decision");
    if (isGoal(fromUrl)) start(fromUrl, "link");
  }, [start]);

  useEffect(() => {
    onGoalChange?.(goal, openedBy === "photo");
  }, [goal, openedBy, onGoalChange]);

  // Hand-off from the cover (the caller scrolls the card into view).
  useEffect(() => {
    if (prefill && isGoal(prefill.goal)) start(prefill.goal, "cover");
  }, [prefill, start]);

  // An answer that opened at once takes the focus; the kitchen's question does so by itself.
  useEffect(() => {
    if (run > 0 && openedBy !== "link") resultHeadingRef.current?.focus({ preventScroll: true });
  }, [run, openedBy]);

  // Focus the open photograph's button or the result heading after a visitor-initiated change.
  useEffect(() => {
    if (focusRequest === answeredFocus.current) return; // the step changed for another reason: the caller scrolls
    answeredFocus.current = focusRequest;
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

  const handleKitchen = (age: KitchenAge) => {
    const next = buildResult("renovation_evaluation", age);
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
    start(next, "photo");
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
              {step === "question" && <KitchenQuestion focusOnMount={openedBy !== "link"} onBack={restart} onAnswer={handleKitchen} />}

              {/* Announces the loading message, then that the answer is ready;
                  focus then moves to the result heading. */}
              <div role="status" aria-live="polite" aria-atomic="true" className={step === "loading" ? "title title--sm sample__running" : "sr-only"}>
                {step === "loading" ? "Working out the numbers\u2026" : step === "result" ? "Your sample answer is ready." : ""}
              </div>

              {step === "result" && result && <Result ref={resultHeadingRef} result={result} onRestart={restart} />}
            </div>
          </div>
        )}
      </div>

      <noscript>
        <p className="decide__noscript">
          The answers need JavaScript. You can still see <a href="#dashboard">the dashboard</a> below.
        </p>
      </noscript>
    </div>
  );
});

export default InteractiveDemo;
