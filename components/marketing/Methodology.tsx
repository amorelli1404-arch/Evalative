"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { StatusTag } from "./ui";
import { useSeen } from "./cards/useSeen";
import { useStaggerRise } from "./motion/StaggerRise";
import HouseSlot from "./voxels/HouseSlot";
import type { ShapeName } from "./voxels/names";
import "./method.css";

/**
 * components/marketing/Methodology.tsx
 *
 * The body of chapter 04 "How it works". The chapter wrapper
 * (chapters/ChMethod.tsx) supplies the section, the h2, the photo of the
 * city at night and the "See it on the sample home" action.
 *
 * How a verdict is made: the engine design. Formulas compute every number;
 * in the live version a language model will only phrase the card, and a
 * validator will check its numbers against the formula output. Neither the
 * AI writing nor the validator runs today: the demo always uses a plain
 * template. The data sources are planned, not connected, and the line "None
 * of these is connected yet" stays visible here (chapters.md §1.2). The
 * tense of every step below is deliberate; keep it.
 *
 * - The model beside the steps already stands in the opener. It is rebuilt by
 *   the storm for each step, in front of that step's numeral. On phones every
 *   step has its own, above its card.
 * - What works is a sheet of paper and a solid numeral. What is not built yet
 *   has no paper: only the lines of a sheet, and an outlined numeral.
 * - The planned sources are empty hooks on a key rack. The one key that is
 *   there is the sample home's.
 *
 * Motion: the sheets stand like cards in an index, the one being read comes
 * forward (CSS, [data-when]); the key swings once when first seen. Reduced
 * motion, the failsafe or no JS: flat sheets in order, everything in place.
 */

interface Step {
  title: string;
  body: string;
  model: ShapeName;
  /** Turned a little further, so that its best side is seen. */
  yaw?: number;
  /** Not built yet: tagged "Coming next" and drawn, not printed. */
  next?: boolean;
}

const STEPS: Step[] = [
  {
    title: "You describe the home and your plans.",
    body: "In the live version, the address will only locate the home and its local data. The demo doesn\u2019t look addresses up.",
    model: "ranch",
  },
  {
    title: "Formulas compute every figure.",
    body: "Each decision has its own formulas, covered by automated tests. Their accuracy against real sales hasn\u2019t been tested yet; that test is next on our list.",
    model: "bars",
  },
  {
    title: "A confidence score is attached.",
    body: "Confidence is designed to reflect how much recent local data supports the number. Below a minimum, the card will say \u201cnot enough data\u201d instead. In the demo, the score is a sample.",
    model: "dial",
  },
  {
    title: "AI writes the four-part card.",
    body: "The language model is designed to only phrase the result. It never sees an empty slot it could fill with a guess.",
    model: "card",
    next: true,
  },
  {
    title: "A validator will check the words.",
    body: "Every number in the text will be matched against the formula output; on any mismatch, a plain template is used. Today the demo always uses the plain template.",
    model: "tick",
    next: true,
  },
];

const SOURCES = [
  { name: "FRED", what: "Mortgage rates" },
  { name: "Zillow Research", what: "Home price and rent indices" },
  { name: "Redfin Data Center", what: "Market trends" },
  { name: "BLS", what: "Construction costs" },
  { name: "U.S. Census Bureau", what: "Housing characteristics" },
];

/** The step whose sheet is on the middle line of the window. */
function useStep(root: React.RefObject<HTMLElement>) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window)) return;
    el.dataset.live = "";
    const steps = Array.from(el.querySelectorAll("[data-step]"));
    const watch = new IntersectionObserver(
      (entries) => {
        const on = entries.find((e) => e.isIntersecting);
        if (on) setAt(steps.indexOf(on.target));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    steps.forEach((s) => watch.observe(s));
    return () => watch.disconnect();
  }, [root]);
  return at;
}

/** The lines of a sheet that has not been printed: its face, and its thickness. */
function DraftLines() {
  return (
    <svg className="draft__lines" aria-hidden="true" width="100%" height="100%">
      <rect width="100%" height="100%" rx="5" />
      <svg x="7" y="9">
        <path d="M0 0" />
        <line x1="100%" y1="0" x2="100%" y2="100%" />
        <line x1="0" y1="100%" x2="100%" y2="100%" />
      </svg>
      <svg x="100%" y="0">
        <path d="M-1 1 7 9" />
      </svg>
      <svg x="100%" y="100%">
        <path d="M-1-1 7 9" />
      </svg>
      <svg x="0" y="100%">
        <path d="M1-1 7 9" />
      </svg>
    </svg>
  );
}

function Sheet({ next, children }: { next?: boolean; children: ReactNode }) {
  if (next)
    return (
      <div className="method-sheet draft" data-quiet="">
        <DraftLines />
        {children}
      </div>
    );
  return (
    <div className="method-sheet paper" data-tilt="2.5" data-lit="">
      {children}
    </div>
  );
}

const KEY = "M24 51C11 47 6 39 6 28 6 13 17 4 30 4s24 9 24 24c0 11-5 19-18 23l4 1v6h-3v7l-4 4 4 5v7l-5 5 5 5v7l-3 4 3 5v11l-7 12-6-8V58h-4v-6z";

/** A cup hook, screwed to the board. */
function Hook() {
  return (
    <svg className="hook" viewBox="0 0 44 60" aria-hidden="true">
      <ellipse cx="22" cy="17" rx="15" ry="14" fill="#0b0705" opacity=".55" />
      <circle cx="22" cy="14" r="13.5" fill="url(#rack-iron)" />
      <circle cx="22" cy="14" r="9" fill="none" stroke="#0d0a09" strokeWidth="1" opacity=".7" />
      <path d="M22 13c.6 12-1 17-1 23 0 8 13 9 13.5-.5" fill="none" stroke="#0a0706" strokeWidth="8.5" strokeLinecap="round" opacity=".5" transform="translate(2.5 3.5)" />
      <path d="M22 13c.6 12-1 17-1 23 0 8 13 9 13.5-.5" fill="none" stroke="#2f2a29" strokeWidth="7" strokeLinecap="round" />
      <path d="M20.4 13c.6 12-1 17-1 23 0 6 6 9 10 6.5" fill="none" stroke="#a79c93" strokeWidth="1.5" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

/** The five hooks are empty: what hangs there is only the painted outline of a key. */
function EmptyHook() {
  return (
    <div className="hook-place">
      <svg className="key-ghost" viewBox="0 0 60 136" aria-hidden="true">
        <path d={KEY} />
        <circle cx="30" cy="15" r="5.5" />
      </svg>
      <Hook />
    </div>
  );
}

/** The key of the sample home, with its paper tag. */
function SampleKey() {
  return (
    <div className="hook-place">
      <div className="key">
        <svg viewBox="0 0 60 136" aria-hidden="true">
          <path d={KEY} transform="translate(2.5 3)" fill="#5f4412" />
          <path d={KEY} fill="url(#rack-brass)" fillRule="evenodd" stroke="#6f4b14" strokeWidth=".8" />
          <path d="M28 58v58" stroke="#6b4708" strokeWidth="2.2" opacity=".7" />
          <path d="M30.4 58v58" stroke="#fff3cb" strokeWidth=".9" opacity=".8" />
          <path d="M30 24.5 41 34h-3v9.5H22V34h-3z" fill="none" stroke="#6b4708" strokeWidth="1.7" strokeLinejoin="round" opacity=".85" />
          <circle cx="30" cy="15" r="5.5" fill="#1a0f08" stroke="#6f4b14" strokeWidth=".8" />
        </svg>
      </div>
      <Hook />
    </div>
  );
}

function KeyRack() {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref);
  return (
    <div ref={ref} className="rack needs-seen" data-rise="">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id="rack-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a9781f" />
            <stop offset=".2" stopColor="#d9b45a" />
            <stop offset=".34" stopColor="#fff0bf" />
            <stop offset=".52" stopColor="#b8892f" />
            <stop offset=".78" stopColor="#7a5519" />
            <stop offset="1" stopColor="#d9b45a" />
          </linearGradient>
          <radialGradient id="rack-iron" cx=".36" cy=".28" r=".85">
            <stop offset="0" stopColor="#8f857e" />
            <stop offset=".4" stopColor="#3c3634" />
            <stop offset="1" stopColor="#141010" />
          </radialGradient>
        </defs>
      </svg>
      <h3 id="method-sources-title" className="rack__title">
        Planned public US data sources
      </h3>
      <p className="rack__none">None of these is connected yet.</p>
      <ul aria-labelledby="method-sources-title" className="rack__hooks">
        {SOURCES.map((s) => (
          <li key={s.name}>
            <EmptyHook />
            <p className="rack__label">
              <strong>{s.name}</strong> <span>{s.what}</span>
            </p>
          </li>
        ))}
      </ul>
      <div className="rack__today">
        <SampleKey />
        <p className="rack__tag">Today&apos;s demo uses one fixed sample home.</p>
      </div>
    </div>
  );
}

export default function Methodology({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const at = useStep(rootRef);
  useStaggerRise(rootRef);
  const step = STEPS[at];

  return (
    <div ref={rootRef} className={`method ${className}`}>
      <div className="method-walk">
        {/* Behind the storm: the cubes build the model in front of the numeral. */}
        <div className="method-track" aria-hidden="true">
          <div className="method-stage">
            {STEPS.map((s, i) => (
              <span
                key={s.model}
                className="method-numeral"
                data-n={i + 1}
                data-when={i === at ? "now" : i < at ? "before" : "after"}
                data-next={s.next ? "" : undefined}
              />
            ))}
            <HouseSlot house={step.model} hour="night" yaw={step.yaw} className="method-model" />
          </div>
        </div>

        <p data-rise="" data-quiet="" className="method-lede">
          This is the engine design. Today&apos;s demo runs the formulas on a fixed sample home, with plain templates instead of AI
          writing.
        </p>

        <ol className="method-steps" aria-label="Five steps from your answers to a verdict">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              data-step=""
              data-next={s.next ? "" : undefined}
              data-when={i === at ? "now" : i < at ? "before" : "after"}
              className="method-step"
            >
              <div className="method-own" aria-hidden="true">
                <span className="method-numeral" data-n={i + 1} data-when="now" data-next={s.next ? "" : undefined} />
                <HouseSlot house={s.model} hour="night" yaw={s.yaw} className="method-model" />
              </div>
              <div className="method-pose">
                <Sheet next={s.next}>
                  <p className="method-step__label">
                    Step {i + 1}
                    {s.next ? <StatusTag tone="soon" onDark /> : null}
                  </p>
                  <h3 className="method-step__title">{s.title}</h3>
                  <p className="method-step__body">{s.body}</p>
                </Sheet>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <KeyRack />
    </div>
  );
}
