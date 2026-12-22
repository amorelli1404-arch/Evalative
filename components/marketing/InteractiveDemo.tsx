"use client";

import { forwardRef, useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import ConditionWizard from "../ConditionWizard";
import { computeMockCapitalEvaluation, computeMockEvaluation } from "../../lib/mockEvaluation";
import { SAMPLES } from "../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS, toCapitalInputs } from "../../lib/premiumTypes";
import type { ConditionSurveyAnswers, EvaluationOutput, FormattedCard } from "../../lib/types";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { Button, StatusTag } from "./ui";
import { SAMPLE_PLACE, SampleCardParts, toCardContent, type SampleCardContent } from "./SampleEvaluations";
import { useSeen } from "./cards/useSeen";
import dynamic from "next/dynamic";
import "./decisions.css";

// Loaded on first open (it renders nothing while closed): keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InteractiveDemo.tsx
 *
 * The interactive sample inside chapter 02 "Choose your decision"
 * (chapters/ChDecisions.tsx supplies the frame, the opener, the photo and
 * the model of the sample home). Its root carries the anchor id="demo". The
 * demo always runs on one fixed sample home (DEFAULT_ASSUMPTIONS); it never
 * asks for or looks up an address. It is a form, so it is never pinned or
 * animated on scroll, and it never counts numbers up (D10).
 *
 * The four decisions are punch cards, the way figures were once handed to a
 * machine: four thick cards lying on the evening, each with its own picture
 * punched into it. The one pointed at gets up and light comes through its
 * holes; the one picked slides out and is the sheet for everything after:
 * answers are punched into it, the adding machine runs, the verdict is on it.
 *
 * Flow, all on one card: the four decisions -> one or two questions
 * (ConditionWizard: two for renovating, one for the others) -> the verdict.
 * A decision handed over from the hero (the `prefill` prop) or by
 * ?decision=... in the URL opens on the questions. After a hand-off through
 * `prefill`, focus moves to the first answer once it has rendered (the
 * caller scrolls the card into view). The result is the same four-part card
 * the verdict section shows (SampleCardParts), fed by the same engine
 * (lib/mockEvaluation.ts via lib/marketingSamples.ts), so the numbers always
 * match the rest of the page.
 *
 * Refinance is not built: its card is blank, lies under the others, says
 * "Coming soon" and is not a link.
 *
 * The demo needs JavaScript. Without it the cards show, with a note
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
  /** What is punched into the card, a cell per character. */
  art: string;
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
    art: ".########../.########.#/.########.#/..........#/.....######/.....#...../....###..../....###..../....###....",
    goal: "renovation_evaluation",
    question: "Renovate now, or wait?",
    gets: "The value a project adds against what it costs.",
    weighs: "project cost, the share of it a project typically recovers, and your local price trend (a fixed sample value in the demo)",
  },
  {
    id: "sell",
    art: "##........./###########/##..#...#../##.#######./##.#######./##.#######./##.#######./##........./##.........",
    goal: "sell_vs_rent",
    question: "Sell, or rent it out?",
    gets: "Which path leaves you further ahead, and by how much.",
    weighs: "sale proceeds after costs, rent after expenses, appreciation (a fixed sample value in the demo) and your time horizon",
  },
  {
    id: "buy",
    art: ".........../.####....../##..##...../#....######/#....######/##..##..#.#/.####...#.#/.........../...........",
    goal: "rent_vs_buy",
    question: "Keep renting, or buy?",
    gets: "Which costs less over your horizon, and by how much.",
    weighs: "rent, purchase price, rate, down payment, taxes, insurance, upkeep and later selling costs",
  },
  {
    id: "refinance",
    art: ".##.....##./#..#...##../#..#..##.../.##..##..../....##...../...##..##../..##..#..#./.##...#..#./##.....##..",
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

const smallLabel = { fontFamily: F.sans, fontSize: "13px", lineHeight: 1.4, color: "#4a4038" } as const;

const COLS = 11;
const PITCH = 11.5;
const HOLE = 9;

/** The picture punched into a card. Cells that are not punched stay printed, as on any punch card. */
function Punched({ art, blank = false, className = "" }: { art: string; blank?: boolean; className?: string }) {
  let holes = "";
  let printed = "";
  const rows = art.split("/");
  rows.forEach((row, y) =>
    Array.from(row).forEach((c, x) => {
      const cell = (inset: number) => `M${(x * PITCH + 1 + inset).toFixed(1)} ${(y * PITCH + 1 + inset).toFixed(1)}h${HOLE - inset * 2}v${HOLE - inset * 2}h-${HOLE - inset * 2}z`;
      if (c === "#") holes += cell(0);
      else printed += cell(2.5);
    })
  );
  return (
    <svg className={`punched ${className}`} data-blank={blank || undefined} viewBox={`0 0 ${COLS * PITCH} ${rows.length * PITCH}`} aria-hidden="true">
      <path className="punched__print" d={printed} />
      {blank ? (
        <path className="punched__plan" d={holes} />
      ) : (
        <>
          <path className="punched__lip" d={holes} />
          <path className="punched__hole" d={holes} />
          <path className="punched__light" d={holes} />
          <path className="punched__wall" d={holes} />
        </>
      )}
    </svg>
  );
}

/** The four decisions, spread out on the table. They come back as a pile that opens when it is first seen. */
function DecisionDeck({ onPick, onPreview }: { onPick: (e: MouseEvent<HTMLAnchorElement>, goal: Goal) => void; onPreview?: (goal: Goal) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.3);
  return (
    <div ref={ref} className="deck">
      <ul aria-labelledby="decisions-title" className="deck__table" data-tilt="3">
        {DECISIONS.map((d, i) => {
          const body = (
            <>
              <span aria-hidden="true" className="dcard__shade" />
              <span aria-hidden="true" className="dcard__shade dcard__shade--far" />
              <span className="dcard__body">
                <span aria-hidden="true" className="dcard__edge" />
                <span className="dcard__face paper" data-lit={d.goal ? "" : undefined}>
                  <span className="dcard__text">
                    <span className="dcard__question">{d.question}</span>
                    <span className="dcard__gets">{d.gets}</span>
                    {d.goal ? null : (
                      <span className="mt-3 block">
                        <StatusTag tone="soon">Coming soon</StatusTag>
                      </span>
                    )}
                  </span>
                  <Punched art={d.art} blank={!d.goal} />
                </span>
              </span>
            </>
          );
          return (
            <li key={d.id} data-decision-row={d.id} style={{ "--i": i } as CSSProperties}>
              {d.goal ? (
                <a
                  href={demoHref(d.goal)}
                  data-decision-goal={d.goal}
                  onClick={(e) => onPick(e, d.goal as Goal)}
                  onMouseEnter={() => onPreview?.(d.goal as Goal)}
                  onFocus={() => onPreview?.(d.goal as Goal)}
                  className="dcard"
                >
                  {body}
                </a>
              ) : (
                <div className="dcard dcard--blank">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Where "7-year horizon" starts in the place line: those words stay on one line. */
const HORIZON_AT = SAMPLE_PLACE.lastIndexOf(", ") + 2;

const FACES = "0123456789".split("");

/** An adding machine at work: one pull of the lever, blank paper feeding, drums that only turn (no false figure is ever held). */
function AddingMachine() {
  return (
    <div className="machine" aria-hidden="true">
      <span className="machine__feed">
        <i />
      </span>
      <span className="drums">
        <span className="drums__frame">
          {[0, 1, 2, 3, 4].map((d) => (
            <span key={d} className="drums__window">
              <span className="drums__drum" style={{ "--d": d } as CSSProperties}>
                {FACES.map((f, n) => (
                  <span key={f} className="drums__face" style={{ "--n": n } as CSSProperties}>
                    {f}
                  </span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </span>
      <span className="machine__lever">
        <i />
      </span>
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
  // Where the picked card lay: its sheet comes from there.
  const cameFrom = useRef<DOMRect | null>(null);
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
    cameFrom.current = e.currentTarget.getBoundingClientRect();
    startWizard(next, true);
    // The questions replace the cards from the top: bring it back if it has scrolled away.
    const card = rootRef.current?.querySelector<HTMLElement>("[data-demo-card]");
    if (card && card.getBoundingClientRect().top < 72) card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  };

  /** The picked card gets up from the table, comes closer and lies down as the sheet. */
  const slideOut = useCallback((el: HTMLDivElement | null) => {
    const from = cameFrom.current;
    if (!el) return;
    cameFrom.current = null;
    if (!from || !el.animate || !document.documentElement.classList.contains("motion-ok")) return;
    const to = el.getBoundingClientRect();
    const [x, y, size] = [from.left - to.left, from.top - to.top, from.width / to.width];
    el.animate(
      [
        { transform: `translate3d(${x}px, ${y}px, 0) rotateX(16deg) rotateY(-9deg) scale(${size})` },
        { transform: `translate3d(${x * 0.25 + 18}px, ${y * 0.3}px, 90px) rotateX(3deg) rotateY(7deg) rotateZ(1.2deg)`, offset: 0.42 },
        { transform: "none" },
      ],
      { duration: 640, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }
    );
  }, []);

  const picked = DECISIONS.find((d) => d.goal === goal);

  return (
    <div ref={setRootRef} id="demo" className={`w-full scroll-mt-[88px] ${className}`}>
      <div data-demo-card data-demo-goal={goal ?? ""} data-demo-step={step} className="w-full">
        {step === "decision" || !picked ? (
          <DecisionDeck onPick={pick} onPreview={onPreview} />
        ) : (
          <div className="sheet">
            {/* The cards that were not picked, pushed together under it. */}
            <span aria-hidden="true" className="sheet__rest" />
            <span aria-hidden="true" className="sheet__rest" />
            <div key={wizardRun} ref={slideOut} className="sheet__move">
              <div className="sheet__tilt" data-tilt="2">
                <span aria-hidden="true" className="dcard__edge" />
                <div className="sheet__face paper" data-lit="">
                  <Punched art={picked.art} className="sheet__art" />

                  {step === "wizard" && goal && (
                    <div className="flex flex-1 flex-col">
                      <p className="parts__label sheet__clear">{GOAL_LABEL[goal]}</p>
                      <ConditionWizard variant="plain" initialGoal={goal} focusHeadingOnMount={focusWizard} onBack={restart} onComplete={handleWizardComplete} />
                      <hr className="groove mb-4 mt-auto" />
                      <p style={{ ...smallLabel, lineHeight: 1.55 }}>The formulas weigh {picked.weighs}.</p>
                    </div>
                  )}

                  {step === "loading" && <AddingMachine />}

                  {/* Announces the loading message, then that the verdict is ready;
                      focus then moves to the result heading. */}
                  <div role="status" aria-live="polite" aria-atomic="true" className={step === "loading" ? "machine__says" : "sr-only"}>
                    {step === "loading" ? "Running the formulas on the sample home\u2026" : step === "result" ? "Sample verdict ready." : ""}
                  </div>

                  {step === "result" && result && (
                    <article aria-labelledby="demo-result-heading" className="mk-swap">
                      <div className="sheet__clear pb-6">
                        <h3 id="demo-result-heading" ref={resultHeadingRef} tabIndex={-1} className="outline-none" style={{ fontFamily: F.sans, fontSize: "17px", fontWeight: 700, lineHeight: 1.4, color: C.ink }}>
                          Sample verdict: {GOAL_LABEL[result.goal]}
                        </h3>
                        <p className="mb-3 mt-1" style={{ ...smallLabel, fontSize: "14px", fontWeight: 500 }}>
                          {result.project ? <span className="block">{result.project}</span> : null}
                          {SAMPLE_PLACE.slice(0, HORIZON_AT)}
                          <span className="whitespace-nowrap">{SAMPLE_PLACE.slice(HORIZON_AT)}</span>
                        </p>
                        <StatusTag tone="sample" />
                      </div>

                      <SampleCardParts data={result.content} />

                      <hr className="groove mt-6" />
                      <details>
                        <summary
                          className="flex min-h-[52px] cursor-pointer items-center py-2 text-[15px] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
                          style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
                        >
                          Show the inputs and formula
                        </summary>
                        <div className="pb-5 pt-2">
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
                          <p className="mt-3" style={{ ...smallLabel, lineHeight: 1.5 }}>
                            Inputs are fixed sample values, not data about any real address.
                          </p>
                        </div>
                      </details>
                      <hr className="groove" />

                      <p className="py-5" style={{ ...smallLabel, lineHeight: 1.5 }}>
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
        )}
      </div>

      <noscript>
        <p className="paper mt-8 px-5 py-4" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.5, color: C.ink }}>
          The sample needs JavaScript. You can still read a <a href="#verdict" className="underline underline-offset-2">finished sample verdict</a> below.
        </p>
      </noscript>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
});

export default InteractiveDemo;
