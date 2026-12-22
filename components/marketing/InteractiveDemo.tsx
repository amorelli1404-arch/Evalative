"use client";

import { forwardRef, useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import ConditionWizard from "../ConditionWizard";
import { computeMockCapitalEvaluation, computeMockEvaluation } from "../../lib/mockEvaluation";
import { SAMPLES } from "../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS, toCapitalInputs } from "../../lib/premiumTypes";
import type { ConditionSurveyAnswers, EvaluationOutput, FormattedCard } from "../../lib/types";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { Button, StatusTag } from "./ui";
import { SAMPLE_PLACE, SampleCardParts, toCardContent, type SampleCardContent } from "./SampleEvaluations";
import dynamic from "next/dynamic";

// Loaded on first open (it renders nothing while closed): keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InteractiveDemo.tsx
 *
 * The interactive sample inside chapter 02 "Choose your decision"
 * (chapters/ChDecisions.tsx supplies the frame, the opener and the photo
 * panel). Its root carries the anchor id="demo". The demo always runs on one
 * fixed sample home (DEFAULT_ASSUMPTIONS); it never asks for or looks up an
 * address. It is a form, so it is never pinned or animated on scroll, and it
 * never counts numbers up (D10).
 *
 * Flow, all in one card: the four decisions -> one or two questions
 * (ConditionWizard: two for renovating, one for the others) -> the verdict.
 * A decision handed over from the hero (the `prefill` prop) or by
 * ?decision=... in the URL opens on the questions. After a hand-off through
 * `prefill`, focus moves to the first answer once it has rendered (the
 * caller scrolls the card into view). The result is the same four-part card
 * the verdict section shows (SampleCardParts), fed by the same engine
 * (lib/mockEvaluation.ts via lib/marketingSamples.ts), so the numbers always
 * match the rest of the page.
 *
 * Refinance is not built: its row says "Coming soon" and is not a link.
 *
 * The demo needs JavaScript. Without it the rows show, with a note
 * pointing at the sample verdict below.
 */

type Step = "decision" | "wizard" | "loading" | "result";
export type Goal = NonNullable<ConditionSurveyAnswers["primary_goal"]>;

const GOALS: Goal[] = ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"];

// Longer forms of the cover card's tabs (SAMPLES[id].tab in lib/marketingSamples.ts).
const GOAL_LABEL: Record<Goal, string> = {
  renovation_evaluation: "Renovate or wait",
  sell_vs_rent: "Sell or rent it out",
  rent_vs_buy: "Keep renting or buy",
};

interface DecisionOption {
  id: string;
  /** Absent = not built yet. */
  goal?: Goal;
  question: string;
  /** What the verdict tells you. */
  gets: string;
  /** What the formulas weigh; shown while the questions are open. */
  weighs?: string;
}

const DECISIONS: DecisionOption[] = [
  {
    id: "renovate",
    goal: "renovation_evaluation",
    question: "Renovate now, or wait?",
    gets: "The value a project adds against what it costs.",
    weighs: "project cost, the share of it a project typically recovers, and your local price trend (a fixed sample value in the demo)",
  },
  {
    id: "sell",
    goal: "sell_vs_rent",
    question: "Sell, or rent it out?",
    gets: "Which path leaves you further ahead, and by how much.",
    weighs: "sale proceeds after costs, rent after expenses, appreciation (a fixed sample value in the demo) and your time horizon",
  },
  {
    id: "buy",
    goal: "rent_vs_buy",
    question: "Keep renting, or buy?",
    gets: "Which costs less over your horizon, and by how much.",
    weighs: "rent, purchase price, rate, down payment, taxes, insurance, upkeep and later selling costs",
  },
  {
    id: "refinance",
    question: "Refinance, or keep my rate?",
    gets: "Planned, and last in our build order.",
  },
];

const demoHref = (goal: Goal) => `/?decision=${goal}#demo`;

const isGoal = (value: unknown): value is Goal => typeof value === "string" && (GOALS as string[]).includes(value);

// What the cover's button hands over: only the decision. A new object
// on every submit restarts the demo, even when the same decision is picked
// twice.
export interface DemoPrefill {
  goal: Goal;
}

const A = DEFAULT_ASSUMPTIONS;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const MONTHLY_OWN_COST = toCapitalInputs(A).monthlyOwnCost;
const MONTHS = A.holdingYears * 12;

const SAMPLE_FACTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Size", `${A.livingAreaSqft.toLocaleString("en-US")} sq ft`],
  ["Market rent", `${usd(A.monthlyRent)}/mo`],
  ["Rate", `${A.interestRatePercent}%, ${A.loanTermYears}-yr`],
  ["Down payment", `${A.downPaymentPercent}%`],
  ["Horizon", `${A.holdingYears} years`],
];

const CAPITAL_INPUTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Market rent", `${usd(A.monthlyRent)}/mo`],
  ["Rate", `${A.interestRatePercent}%, ${A.loanTermYears}-year loan, ${A.downPaymentPercent}% down`],
  ["Monthly cost of owning", `${usd(MONTHLY_OWN_COST)} (loan payment, property tax, insurance, upkeep)`],
  ["Property tax", `${A.annualPropertyTaxPercent}% a year`],
  ["Insurance", `${usd(A.annualInsurance)} a year`],
  ["Upkeep", `${A.annualMaintenancePercent}% of value a year`],
  ["Price growth", `${A.annualAppreciationPercent}% a year`],
  ["Selling costs", `${A.sellingCostPercent}% of the sale price`],
  ["Horizon", `${A.holdingYears} years`],
];

// Engine strings are plain text today; strip any leading emoji or symbol
// defensively so the card never shows one.
const LEADING_SYMBOLS = new RegExp("^[\\p{Extended_Pictographic}\\p{Emoji_Presentation}\\uFE0F\\u200D\\s]+", "u");
const clean = (s: string) => s.replace(LEADING_SYMBOLS, "").trim();

interface DemoResult {
  goal: Goal;
  project: string | null;
  content: SampleCardContent;
  inputs: [string, string][];
  formula: string[];
}

function cleanContent(c: SampleCardContent): SampleCardContent {
  return { ...c, verdict: clean(c.verdict), reason: clean(c.reason), next: clean(c.next), numberCaption: clean(c.numberCaption) };
}

function buildResult(goal: Goal, answers: ConditionSurveyAnswers): DemoResult {
  if (goal === "sell_vs_rent" || goal === "rent_vs_buy") {
    const { evaluation } = computeMockCapitalEvaluation(goal);
    const confidence = Math.round(evaluation.confidence_score * 100);
    const formula =
      goal === "rent_vs_buy"
        ? [
            `Cost of renting = monthly rent × ${MONTHS} months.`,
            `Cost of buying = monthly cost of owning × ${MONTHS} months, minus the home's projected gain in value, plus selling costs at the end.`,
            "The verdict goes to whichever costs less; the number is the gap between them.",
          ]
        : [
            "Sell path = sale price after selling costs, reinvested at an assumed market return.",
            `Rent-out path = (rent − monthly cost of owning) × ${MONTHS} months, plus the home's projected value at the end, less selling costs then.`,
            "The verdict goes to whichever path ends with more; the number is the gap between them.",
          ];
    return { goal, project: null, content: cleanContent({ ...toCardContent(SAMPLES[goal]), confidence }), inputs: CAPITAL_INPUTS, formula };
  }

  const category = answers.kitchen_condition === "never_updated" ? "major_kitchen_remodel" : "minor_kitchen_remodel";
  const { evaluation, card } = computeMockEvaluation(category);
  const confidence = Math.round(evaluation.confidence_score * 100);
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  const project = category === "major_kitchen_remodel" ? "Major kitchen remodel" : "Minor kitchen remodel";
  const content: SampleCardContent =
    category === "minor_kitchen_remodel"
      ? { ...toCardContent(SAMPLES.renovation_evaluation), confidence }
      : renovationContent(evaluation, card, confidence);
  return {
    goal,
    project,
    content: cleanContent(content),
    inputs: [
      ["Project", project],
      ["Estimated cost", usd(cost)],
      ["Value added", usd(value)],
      ["Return", `${evaluation.roi_percent}%`],
    ],
    formula: [
      "Value added = project cost × the share of cost this kind of project typically recovers × a sample local price multiplier.",
      "Return = value added ÷ project cost.",
    ],
  };
}

function renovationContent(evaluation: EvaluationOutput, card: FormattedCard, confidence: number): SampleCardContent {
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  return {
    verdict: card.verdict_line,
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: card.reason_text,
    next: card.next_step,
    confidence,
  };
}

/** Controls inside the demo card, in DOM order. The progress list holds none. */
export const DEMO_CONTROL_SELECTOR = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]";

/** Focuses the first control in the demo card ([data-demo-card]) under `root`, without scrolling. Returns whether it found one. */
export function focusFirstDemoControl(root: ParentNode | null): boolean {
  const card = root?.querySelector<HTMLElement>("[data-demo-card]");
  const control = card?.querySelector<HTMLElement>(DEMO_CONTROL_SELECTOR);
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
  if (top < 72 || top > window.innerHeight - 120) {
    el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
  }
}

const smallLabel = { fontFamily: F.sans, fontSize: "13px", lineHeight: 1.4, color: C.inkMuted } as const;

/** The fixed inputs behind every verdict here, with the "Sample data" tag. */
function SampleHomeFacts() {
  return (
    <div className="mt-4 px-5 py-5 sm:px-6" style={{ backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 2 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>The sample home</h3>
        <StatusTag tone="sample" />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
        {SAMPLE_FACTS.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt style={smallLabel}>{k}</dt>
            <dd className="mt-0.5" style={{ fontFamily: F.mono, fontSize: "14px", fontWeight: 500, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3" style={{ ...smallLabel, lineHeight: 1.5 }}>
        The same fixed inputs for every visitor. The demo doesn&apos;t look up addresses yet.
      </p>
    </div>
  );
}

export interface InteractiveDemoProps {
  prefill?: DemoPrefill | null;
  /** The picked decision, or null while the four decisions show. */
  onGoalChange?: (goal: Goal | null) => void;
  /** The decision being pointed at or focused. */
  onPreview?: (goal: Goal) => void;
  className?: string;
}

const InteractiveDemo = forwardRef<HTMLDivElement, InteractiveDemoProps>(function InteractiveDemo({ prefill, onGoalChange, onPreview, className = "" }, ref) {
  const [step, setStep] = useState<Step>("decision");
  const [goal, setGoal] = useState<Goal | null>(null);
  // Remounts the wizard on every new run so its answers start empty.
  const [wizardRun, setWizardRun] = useState(0);
  const [focusWizard, setFocusWizard] = useState(false);
  // Set by a prefill hand-off: focus the first answer once the wizard has rendered.
  const [focusFirstControl, setFocusFirstControl] = useState(0);
  const [result, setResult] = useState<DemoResult | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Back" and "Start over" return focus to the decision that was open.
  const lastGoal = useRef<Goal | null>(null);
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

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const startWizard = useCallback(
    (next: Goal, moveFocus: boolean) => {
      clearTimer();
      lastGoal.current = next;
      setGoal(next);
      setResult(null);
      setFocusWizard(moveFocus);
      setWizardRun((n) => n + 1);
      setStep("wizard");
    },
    [clearTimer]
  );

  // Shared links (/?decision=sell_vs_rent#demo): start on the questions.
  // Focus is left where it is because the visitor hasn't acted yet.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("decision");
    if (isGoal(fromUrl)) startWizard(fromUrl, false);
  }, [startWizard]);

  useEffect(() => {
    onGoalChange?.(goal);
  }, [goal, onGoalChange]);

  // Hand-off from the hero: restart on the questions and
  // move focus to the first answer (the caller scrolls the card into view).
  useEffect(() => {
    if (prefill && isGoal(prefill.goal)) {
      startWizard(prefill.goal, false);
      setFocusFirstControl((n) => n + 1);
    }
  }, [prefill, startWizard]);

  useEffect(() => {
    if (focusFirstControl === 0) return;
    focusFirstDemoControl(rootRef.current);
  }, [focusFirstControl]);

  // Focus the decision row or the result heading after a visitor-initiated change.
  useEffect(() => {
    if (focusRequest === 0) return;
    if (step === "decision") focusHeading(rootRef.current?.querySelector<HTMLElement>(`[data-decision-goal="${lastGoal.current ?? GOALS[0]}"]`) ?? null);
    else if (step === "result") focusHeading(resultHeadingRef.current);
  }, [focusRequest, step]);

  const restart = () => {
    clearTimer();
    setGoal(null);
    setResult(null);
    setStep("decision");
    setFocusRequest((n) => n + 1);
  };

  const handleWizardComplete = (answers: ConditionSurveyAnswers) => {
    const picked = isGoal(answers.primary_goal) ? answers.primary_goal : goal ?? "renovation_evaluation";
    const next = buildResult(picked, answers);
    const show = () => {
      timerRef.current = null;
      setResult(next);
      setStep("result");
      setFocusRequest((n) => n + 1);
    };
    clearTimer();
    if (prefersReducedMotion()) {
      show();
      return;
    }
    setStep("loading");
    timerRef.current = setTimeout(show, 900);
  };

  const pick = (e: MouseEvent<HTMLAnchorElement>, next: Goal) => {
    // Plain left click only; modified clicks keep the link's own behaviour (new tab with the decision open).
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    startWizard(next, true);
    // The questions replace the rows from the card's top: bring it back if it has scrolled away.
    const card = rootRef.current?.querySelector<HTMLElement>("[data-demo-card]");
    if (card && card.getBoundingClientRect().top < 72) card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  };

  const weighs = DECISIONS.find((d) => d.goal === goal)?.weighs;

  return (
    <div ref={setRootRef} id="demo" className={`w-full scroll-mt-[88px] ${className}`}>
      <div
        data-demo-card
        data-demo-goal={goal ?? ""}
        data-demo-step={step}
        className="w-full overflow-hidden"
        style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderTop: `3px solid ${C.gold}`, borderRadius: 2, boxShadow: "0 1px 2px rgba(26,26,26,0.06), 0 40px 80px -48px rgba(26,26,26,0.45)" }}
      >
        {step === "decision" ? (
          <ul aria-labelledby="decisions-title" className="mk-swap">
            {DECISIONS.map((d, i) => {
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block"
                      style={{ fontFamily: F.display, fontSize: "clamp(1.25rem, 1.15rem + 0.4vw, 1.5rem)", fontWeight: 600, lineHeight: 1.25, color: d.goal ? C.ink : C.inkMuted }}
                    >
                      {d.question}
                    </span>
                    <span className="mt-1 block" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.inkMuted }}>
                      {d.gets}
                    </span>
                  </span>
                  {d.goal ? (
                    <span aria-hidden="true" className="decision-row__arrow">
                      &rarr;
                    </span>
                  ) : (
                    <StatusTag tone="soon">Coming soon</StatusTag>
                  )}
                </>
              );
              const rule = i > 0 ? { borderTop: `1px solid ${C.hairlineOnLight}` } : undefined;
              return (
                <li key={d.id} data-decision-row={d.id} style={rule}>
                  {d.goal ? (
                    <a
                      href={demoHref(d.goal)}
                      data-decision-goal={d.goal}
                      onClick={(e) => pick(e, d.goal as Goal)}
                      onMouseEnter={() => onPreview?.(d.goal as Goal)}
                      onFocus={() => onPreview?.(d.goal as Goal)}
                      className="decision-row"
                    >
                      {body}
                    </a>
                  ) : (
                    <div className="decision-row" style={{ backgroundColor: C.ivory }}>
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-6 py-6 sm:px-8 sm:py-8">
              {step === "wizard" && goal && (
                <div key={wizardRun} className="mk-swap">
                  <p className="mb-1" style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>
                    {GOAL_LABEL[goal]}
                  </p>
                  <ConditionWizard variant="plain" initialGoal={goal} focusHeadingOnMount={focusWizard} onBack={restart} onComplete={handleWizardComplete} />
                  <p className="mt-4 pt-4" style={{ ...smallLabel, lineHeight: 1.55, borderTop: `1px solid ${C.hairlineOnLight}` }}>
                    The formulas weigh {weighs}.
                  </p>
                </div>
              )}

              {/* Announces the loading message, then that the verdict is ready;
                  focus then moves to the result heading. */}
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={step === "loading" ? "py-16 text-center" : "sr-only"}
                style={step === "loading" ? { ...smallLabel, fontSize: "15px" } : undefined}
              >
                {step === "loading" ? "Running the formulas on the sample home\u2026" : step === "result" ? "Sample verdict ready." : ""}
              </div>

              {step === "result" && result && (
                <article aria-labelledby="demo-result-heading" className="mk-swap">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3
                        id="demo-result-heading"
                        ref={resultHeadingRef}
                        tabIndex={-1}
                        className="outline-none"
                        style={{ fontFamily: F.sans, fontSize: "16px", fontWeight: 700, color: C.ink }}
                      >
                        Sample verdict: {GOAL_LABEL[result.goal]}
                      </h3>
                      <p className="mt-0.5" style={{ fontFamily: F.mono, fontSize: "12px", color: C.inkMuted, fontVariantNumeric: "tabular-nums" }}>
                        {result.project ? `${result.project} · ` : ""}
                        {SAMPLE_PLACE}
                      </p>
                    </div>
                    <StatusTag tone="sample" />
                  </div>

                  <div className="mt-4">
                    <SampleCardParts data={result.content} />
                  </div>

                  <details className="mt-2" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
                    <summary
                      className="flex min-h-[44px] cursor-pointer items-center py-2 text-[14px] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
                      style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
                    >
                      Show the inputs and formula
                    </summary>
                    <div className="pb-4 pt-2">
                      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,180px)_1fr]">
                        {result.inputs.map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt style={{ ...smallLabel, paddingTop: 2 }}>{k}</dt>
                            <dd style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.ink }}>{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <ul className="mt-4 flex flex-col gap-2">
                        {result.formula.map((line) => (
                          <li key={line} style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.55, color: C.ink }}>
                            {line}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.inkMuted }}>
                        Inputs are fixed sample values, not data about any real address.
                      </p>
                    </div>
                  </details>

                  <p className="py-4 text-[13px]" style={{ fontFamily: F.sans, lineHeight: 1.5, color: C.inkMuted, borderTop: `1px solid ${C.hairlineOnLight}` }}>
                    Sample data on a sample home. An estimate, not an appraisal or financial advice.
                  </p>

                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Button variant="ink" onClick={restart}>
                      Start over
                    </Button>
                    <Button variant="outlineLight" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
                      Open the full sample report
                    </Button>
                  </div>
                </article>
              )}
          </div>
        )}
      </div>

      <noscript>
        <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.ink }}>
          The sample needs JavaScript. You can still read a <a href="#verdict" className="underline underline-offset-2">finished sample verdict</a> below.
        </p>
      </noscript>

      <SampleHomeFacts />

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
});

export default InteractiveDemo;
