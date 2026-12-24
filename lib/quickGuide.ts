/**
 * lib/quickGuide.ts
 *
 * The dashboard's Quick guide as data: six steps on each plan, each with the
 * control it points at and the view that control is on. Max compares the four
 * decisions in one view; Pro does not have it, so its steps point at the
 * views Pro has and promise nothing else. Also what the figures were before
 * the guide began, so that numbers tried out in it never become part of
 * somebody's analysis unless they say so.
 */

import { clampAssumptions, type AssumptionKey, type AssumptionLimits } from "./assumptionStorage";
import type { DecisionId } from "./decisions";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import type { WorkspaceViewKey } from "./workspaceNav";

export type GuideTopic = "navigation" | "inputs" | "decisions" | "results" | "assumptions" | "reports";

export interface GuideStep {
  topic: GuideTopic;
  title: string;
  text: string;
  /** The control it points at: the first match that is on screen, as the wide and the narrow layout each have their own. */
  target: string;
  /** The view that control is on. Null where it is there on every view. */
  view: { key: WorkspaceViewKey; decision?: DecisionId } | null;
}

const NAVIGATION: GuideStep = {
  topic: "navigation",
  title: "Find your way",
  text: "Property analysis, scenarios and reports each have a place in this menu.",
  target: '[data-guide="navigation"]',
  view: null,
};

const REPORTS: GuideStep = {
  topic: "reports",
  title: "Print or save",
  text: "This prints the analysis of the home. To keep a copy, choose Save as PDF in the print window.",
  target: '[data-guide="print"]',
  view: null,
};

const DECISION_PAGE = { key: "capital_decision", decision: "rent_vs_buy" } as const;
const INVESTMENT_PAGE = { key: "financial" } as const;

export const GUIDE_STEPS: Record<"max" | "pro", readonly GuideStep[]> = {
  max: [
    NAVIGATION,
    {
      topic: "inputs",
      title: "Change the numbers",
      text: "Edit figures opens the price, rent, loan and years. Try one now: the answer follows, and you can put everything back at the end.",
      target: '[data-guide="figures"]',
      view: DECISION_PAGE,
    },
    {
      topic: "decisions",
      title: "Four decisions",
      text: "Buy or rent, sell or rent out, renovate or sell, refinance or keep. Switch between them here.",
      target: '[data-guide="decisions"]',
      view: DECISION_PAGE,
    },
    {
      topic: "results",
      title: "Read the answer",
      text: "See which choice comes out ahead, and by about how much. Break-even, further down, shows the point where that changes.",
      target: '[data-guide="answer"]',
      view: DECISION_PAGE,
    },
    {
      topic: "assumptions",
      title: "Check the other figures",
      text: "Taxes, insurance and fees are filled in for you here. A wrong one can change the answer, so check them.",
      target: '[data-guide="advanced"]',
      view: DECISION_PAGE,
    },
    REPORTS,
  ],
  pro: [
    NAVIGATION,
    {
      topic: "inputs",
      title: "Change the numbers",
      text: "Enter the price, loan, rent and years. Try one now: the results follow, and you can put everything back at the end.",
      target: '[data-guide="model-inputs"]',
      view: INVESTMENT_PAGE,
    },
    {
      topic: "decisions",
      title: "Compare your options",
      text: "Investment is for buying, Renting it out is for rent. For work on the home, open Renovation return under Scenarios.",
      target: '[data-guide="views"]',
      view: INVESTMENT_PAGE,
    },
    {
      topic: "results",
      title: "Read the results",
      text: "See the expected profit, and the year a sale would break even. Both are estimates.",
      target: '[data-guide="model-results"]',
      view: INVESTMENT_PAGE,
    },
    {
      topic: "assumptions",
      title: "Check the other figures",
      text: "More figures are filled in for you here. A wrong one can change the results, so check them.",
      target: '[data-guide="model-inputs"] details',
      view: INVESTMENT_PAGE,
    },
    REPORTS,
  ],
};

/** Asked at the end when the reader has changed figures. The first answer is the default. */
export const PUT_BACK = {
  title: "You changed some numbers during the guide.",
  text: "Do you want the earlier numbers back?",
  putBack: "Put them back",
  keep: "Keep my changes",
  done: "The earlier numbers are back.",
} as const;

// ---------------------------------------------------------------------------
// The figures from before the guide
// ---------------------------------------------------------------------------

const KEYS = Object.keys(DEFAULT_ASSUMPTIONS) as AssumptionKey[];

export interface GuideSnapshot {
  assumptions: PropertyAssumptions;
  /** The figures that counted as set by hand. */
  typed: readonly AssumptionKey[];
  /** Whether the set had been put back to its starting values. */
  isReset: boolean;
}

/** Kept for this tab, one per home, so a page reloaded in the middle of the guide can still offer the figures back. */
export const GUIDE_SNAPSHOT_KEY = "evalative.dashboard.quickGuide.v1";

/** Null is the sample home. */
export function guideSnapshotKey(homeId: string | null): string {
  return homeId === null ? GUIDE_SNAPSHOT_KEY : `${GUIDE_SNAPSHOT_KEY}:${encodeURIComponent(homeId)}`;
}

export function takeGuideSnapshot(assumptions: PropertyAssumptions, wasTyped: (key: AssumptionKey) => boolean, isReset: boolean): GuideSnapshot {
  return { assumptions: { ...assumptions }, typed: KEYS.filter(wasTyped), isReset };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // Cut short, or somebody else's: the same as no snapshot.
    return null;
  }
}

/**
 * A stored snapshot, or null unless every figure in it is there and within
 * its limits: half a snapshot would put back numbers nobody had.
 */
export function parseGuideSnapshot(raw: string | null, limits: AssumptionLimits = {}): GuideSnapshot | null {
  const parsed = raw === null ? null : parseJson(raw);
  if (!isRecord(parsed) || !isRecord(parsed.assumptions) || !Array.isArray(parsed.typed) || typeof parsed.isReset !== "boolean") return null;
  const stored = parsed.assumptions;
  if (!KEYS.every((key) => Object.prototype.hasOwnProperty.call(stored, key) && Number.isFinite(stored[key]))) return null;
  const assumptions = KEYS.reduce<PropertyAssumptions>((picked, key) => ({ ...picked, [key]: stored[key] }), DEFAULT_ASSUMPTIONS);
  if (changedFigures(assumptions, clampAssumptions(assumptions, limits)).length > 0) return null;
  const typed = parsed.typed;
  return { assumptions, typed: KEYS.filter((key) => typed.includes(key)), isReset: parsed.isReset };
}

/** The figures that differ between two sets. */
export function changedFigures(before: PropertyAssumptions, after: PropertyAssumptions): AssumptionKey[] {
  return KEYS.filter((key) => before[key] !== after[key]);
}

/** Whether the same figures count as set by hand as when the snapshot was taken. */
export function hasSameMarks(snapshot: GuideSnapshot, wasTyped: (key: AssumptionKey) => boolean, isReset: boolean): boolean {
  return snapshot.isReset === isReset && KEYS.every((key) => snapshot.typed.includes(key) === wasTyped(key));
}
