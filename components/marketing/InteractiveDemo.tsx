"use client";

import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import ConditionWizard from "../ConditionWizard";
import { computeMockCapitalEvaluation, computeMockEvaluation } from "../../lib/mockEvaluation";
import { SAMPLES } from "../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS, toCapitalInputs } from "../../lib/premiumTypes";
import type { ConditionSurveyAnswers, EvaluationOutput, FormattedCard } from "../../lib/types";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { Button, Lede, StatusTag } from "./ui";
import { SAMPLE_PLACE, SampleCardParts, toCardContent, type SampleCardContent } from "./SampleEvaluations";
import dynamic from "next/dynamic";

// Loaded on first open (it renders nothing while closed): keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InteractiveDemo.tsx
 *
 * Body of chapter 03 "Try the sample" (the chapter frame with id="demo",
 * the opener and the bathroom photo live in chapters/ChSample.tsx). The
 * demo always runs on one fixed sample home (DEFAULT_ASSUMPTIONS); it never
 * asks for or looks up an address. It is a form, so it is never pinned or
 * animated on scroll, and it never counts numbers up (D10).
 *
 * Flow: 1 Decision (chips) -> 2 Details (ConditionWizard) -> 3 Verdict.
 * A decision handed over from the hero or a "Try this decision" row (the
 * `prefill` prop, or ?decision=... in the URL) skips the chips. After a
 * hand-off through `prefill`, focus moves to the first answer of the first
 * question once it has rendered (the caller scrolls the card into view). The result is the same
 * four-part card the verdict section shows (SampleCardParts), fed by the
 * same engine (lib/mockEvaluation.ts via lib/marketingSamples.ts), so the
 * numbers always match the rest of the page.
 *
 * The demo needs JavaScript. Without it the section shows the decision step.
 */

type Step = "decision" | "wizard" | "loading" | "result";
type Goal = NonNullable<ConditionSurveyAnswers["primary_goal"]>;

const GOALS: Goal[] = ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"];

// Same labels as the hero's decision chips (Hero.tsx DECISIONS).
const GOAL_LABEL: Record<Goal, string> = {
  renovation_evaluation: "Renovate or wait",
  sell_vs_rent: "Sell or rent it out",
  rent_vs_buy: "Keep renting or buy",
};

const isGoal = (value: unknown): value is Goal => typeof value === "string" && (GOALS as string[]).includes(value);

// What the hero decision form hands over: only the decision. A new object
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

const monoLabel = { fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.08em", textTransform: "uppercase" } as const;

function SampleHomeCard() {
  return (
    <div className="mt-8 p-5 sm:p-6" style={{ backgroundColor: C.ivory, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 700, color: C.ink }}>Sample home</h3>
        <StatusTag tone="sample" />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
        {SAMPLE_FACTS.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt style={{ ...monoLabel, color: C.inkMuted }}>{k}</dt>
            <dd className="mt-0.5" style={{ fontFamily: F.mono, fontSize: "15px", fontWeight: 500, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.inkMuted }}>
        Fixed sample inputs, the same for every visitor. The demo doesn&apos;t look up addresses yet.
      </p>
    </div>
  );
}

const PROGRESS: { label: string; steps: Step[] }[] = [
  { label: "Decision", steps: ["decision"] },
  { label: "Details", steps: ["wizard"] },
  { label: "Verdict", steps: ["loading", "result"] },
];

const InteractiveDemo = forwardRef<HTMLDivElement, { prefill?: DemoPrefill | null }>(function InteractiveDemo({ prefill }, ref) {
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
  const decisionHeadingRef = useRef<HTMLHeadingElement>(null);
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

  // Hand-off from the hero or a decision row: restart on the questions and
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

  // Focus the decision or result heading after a visitor-initiated change.
  useEffect(() => {
    if (focusRequest === 0) return;
    if (step === "decision") focusHeading(decisionHeadingRef.current);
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

  const activeProgress = PROGRESS.findIndex((p) => p.steps.includes(step));

  return (
    <div ref={setRootRef} className="w-full">
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-12 px-5 pb-[72px] pt-12 sm:px-8 md:pb-24 md:pt-16 lg:grid-cols-12 lg:gap-8 lg:px-12 xl:pb-32">
        <div className="min-w-0 lg:col-span-5">
          <h3
            style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)", lineHeight: 1.2, color: C.ink, textWrap: "balance" }}
          >
            Get a sample verdict <span style={{ color: C.inkMuted }}>in under a minute.</span>
          </h3>
          <Lede className="mt-4 max-w-[56ch]">
            Pick a decision and answer one or two questions. No account needed. The demo runs on a fixed sample home, the same
            one behind the sample verdicts on this page.
          </Lede>
          <SampleHomeCard />
        </div>

        <div className="min-w-0 lg:col-span-6 lg:col-start-7">
          <div
            data-demo-card
            data-demo-goal={goal ?? ""}
            data-demo-step={step}
            className="w-full overflow-hidden"
            style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderTop: `3px solid ${C.gold}`, borderRadius: 2, boxShadow: "0 1px 2px rgba(26,26,26,0.06), 0 40px 80px -48px rgba(26,26,26,0.45)" }}
          >
            <ol aria-label="Demo progress" className="flex flex-wrap gap-x-5 gap-y-1 px-6 py-4 sm:px-8" style={{ borderBottom: `1px solid ${C.hairlineOnLight}`, backgroundColor: C.ivory }}>
              {PROGRESS.map((p, i) => {
                const current = i === activeProgress;
                return (
                  <li
                    key={p.label}
                    aria-current={current ? "step" : undefined}
                    style={{ ...monoLabel, fontWeight: current ? 600 : 500, color: current ? C.ink : C.inkMuted }}
                  >
                    <span style={{ color: current ? C.goldText : C.inkMuted }}>{i + 1}</span> {p.label}
                  </li>
                );
              })}
            </ol>

            <div className="px-6 py-6 sm:px-8 sm:py-8">
              {step === "decision" && (
                <div>
                  <h3
                    id="demo-decision-heading"
                    ref={decisionHeadingRef}
                    tabIndex={-1}
                    className="mb-5 outline-none"
                    style={{ fontFamily: F.display, fontSize: "24px", lineHeight: 1.2, fontWeight: 600, color: C.ink }}
                  >
                    What are you deciding?
                  </h3>
                  <div role="group" aria-labelledby="demo-decision-heading" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {GOALS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => startWizard(g, true)}
                        className="mk-press flex min-h-[48px] items-center justify-center px-4 py-2 text-center text-[15px]"
                        style={{ fontFamily: F.sans, fontWeight: 500, color: C.ink, backgroundColor: C.white, border: `1px solid ${C.inputBorder}`, borderRadius: 2 }}
                      >
                        {GOAL_LABEL[g]}
                      </button>
                    ))}
                    <div
                      className="flex min-h-[48px] flex-wrap items-center justify-center gap-2 px-4 py-2 text-center text-[15px]"
                      style={{ fontFamily: F.sans, fontWeight: 500, color: C.inkMuted, backgroundColor: C.ivory, border: `1px dashed ${C.inputBorder}`, borderRadius: 2 }}
                    >
                      Refinance
                      <StatusTag tone="soon">Coming soon</StatusTag>
                    </div>
                  </div>
                  <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.inkMuted }}>
                    Refinance is planned; it&apos;s last in our build order.
                  </p>
                </div>
              )}

              {step === "wizard" && goal && (
                <ConditionWizard
                  key={wizardRun}
                  variant="plain"
                  initialGoal={goal}
                  focusHeadingOnMount={focusWizard}
                  onBack={restart}
                  onComplete={handleWizardComplete}
                />
              )}

              {/* Announces the loading message, then that the verdict is ready;
                  focus then moves to the result heading. */}
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={step === "loading" ? "py-16 text-center" : "sr-only"}
                style={step === "loading" ? { ...monoLabel, color: C.inkMuted } : undefined}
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
                            <dt style={{ ...monoLabel, color: C.inkMuted, paddingTop: 2 }}>{k}</dt>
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
          </div>
        </div>
      </div>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
});

export default InteractiveDemo;
