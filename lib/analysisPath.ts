/**
 * lib/analysisPath.ts
 *
 * The order in which the workspace suggests reading a property: price first,
 * then the market around it, then whether it works as an investment, then
 * what could be done with it, and finally taking the result away. The path
 * is a suggestion only -- every section stays reachable at any time.
 */

import { resolveView, type WorkspaceViewKey } from "./workspaceNav";

export const ANALYSIS_PATH = [
  { sectionKey: "valuation", tab: "valuation", label: "Valuation", question: "Is the price right?" },
  { sectionKey: "market", tab: "market_intelligence", label: "Market Research", question: "What is the local market doing?" },
  { sectionKey: "investment", tab: "financial", label: "Investment Analysis", question: "Do the numbers work?" },
  { sectionKey: "rental", tab: "rental", label: "Rental Analysis", question: "What would it rent for?" },
  { sectionKey: "renovation", tab: "renovation", label: "Renovation", question: "Would improving it pay back?" },
  { sectionKey: "scenarios", tab: "simulator", label: "Scenarios", question: "What if things change?" },
  { sectionKey: "reports", tab: "export", label: "Reports", question: "Take the decision with you." },
] as const;

export type PathStep = (typeof ANALYSIS_PATH)[number];

/** The section the path starts from; it is not itself a step. */
const PATH_ENTRY_SECTION = "overview";

/** The step that follows a section: the first step from the overview, null after the last or off the path. */
export function nextPathStep(sectionKey: string): PathStep | null {
  if (sectionKey === PATH_ENTRY_SECTION) return ANALYSIS_PATH[0];
  const index = ANALYSIS_PATH.findIndex((step) => step.sectionKey === sectionKey);
  return index === -1 ? null : ANALYSIS_PATH[index + 1] ?? null;
}

/** 1-based position of a section on the path; null when it is not a step. */
export function pathPosition(sectionKey: string): number | null {
  const index = ANALYSIS_PATH.findIndex((step) => step.sectionKey === sectionKey);
  return index === -1 ? null : index + 1;
}

export interface PathProgress {
  reviewed: number;
  total: number;
  /** The earliest step not opened yet; null once all have been. */
  next: PathStep | null;
}

export function pathProgress(visitedSectionKeys: readonly string[]): PathProgress {
  const visited = new Set(visitedSectionKeys);
  const remaining = ANALYSIS_PATH.filter((step) => !visited.has(step.sectionKey));
  return { reviewed: ANALYSIS_PATH.length - remaining.length, total: ANALYSIS_PATH.length, next: remaining[0] ?? null };
}

/* ------------------------------------------------------------------------
 * The same path keyed by VIEW rather than by the nine old section keys.
 *
 * With five navigation sections, a path step is no longer a section: several
 * steps live inside My Properties and two inside Scenarios. Each step below
 * names the views that count as "having read it" and the one view it opens
 * on. The step keys are the ANALYSIS_PATH section keys, so anything keyed by
 * them (findings, visitedSections) keeps working; the order differs so the
 * path moves forward through My Properties, Market Insights, Scenarios and
 * Reports without doubling back.
 * --------------------------------------------------------------------- */

export type PathStepKey = PathStep["sectionKey"];

export interface ViewPathStep {
  stepKey: PathStepKey;
  /** The view this step opens on. */
  tab: WorkspaceViewKey;
  label: string;
  question: string;
  /** Opening any of these views counts as having opened the step. */
  views: readonly WorkspaceViewKey[];
}

export const VIEW_PATH: readonly ViewPathStep[] = [
  { stepKey: "valuation", tab: "valuation", label: "Valuation", question: "Is the price right?", views: ["valuation", "cma"] },
  { stepKey: "investment", tab: "financial", label: "Investment", question: "Do the numbers work?", views: ["financial"] },
  { stepKey: "rental", tab: "rental", label: "Rental", question: "What would it rent for?", views: ["rental"] },
  {
    stepKey: "market",
    tab: "market_intelligence",
    label: "Local market",
    question: "What is the local market doing?",
    views: ["market_intelligence", "neighborhood", "micro_market"],
  },
  { stepKey: "renovation", tab: "renovation", label: "Renovation return", question: "Would improving it pay back?", views: ["renovation", "kitchen"] },
  {
    stepKey: "scenarios",
    tab: "simulator",
    label: "Return cases & what-if",
    question: "What if things change?",
    views: ["simulator", "evaluate", "capital_decision"],
  },
  { stepKey: "reports", tab: "export", label: "Report & export", question: "Take the decision with you.", views: ["export", "alerts"] },
];

/** The view the path starts from; it is not itself a step. */
const PATH_ENTRY_VIEW: WorkspaceViewKey = "overview";

function viewStepIndex(viewKey: string): number {
  const resolved = resolveView(viewKey);
  if (!resolved) return -1;
  return VIEW_PATH.findIndex((step) => step.views.indexOf(resolved.view) !== -1);
}

/** The step a view belongs to, following aliases (metrics counts as the investment view). Null off the path. */
export function stepOfView(viewKey: string): ViewPathStep | null {
  const index = viewStepIndex(viewKey);
  return index === -1 ? null : VIEW_PATH[index];
}

/** The step that follows a view: the first step from the overview, null after the last or off the path. */
export function nextViewStep(viewKey: string): ViewPathStep | null {
  if (viewKey === PATH_ENTRY_VIEW) return VIEW_PATH[0];
  const index = viewStepIndex(viewKey);
  return index === -1 ? null : VIEW_PATH[index + 1] ?? null;
}

/** 1-based position on the path of the step a view belongs to; null when the view is not part of a step. */
export function viewPathPosition(viewKey: string): number | null {
  const index = viewStepIndex(viewKey);
  return index === -1 ? null : index + 1;
}

/** Whether a view is the one its step opens on -- the row that carries the step's "opened" marker. */
export function isStepEntryView(viewKey: string): boolean {
  return VIEW_PATH.some((step) => step.tab === viewKey);
}

/**
 * The steps opened so far, in path order, as step keys. Feed this to
 * anything that still expects visited section keys (PanelProps.visitedSections).
 */
export function visitedStepKeys(visitedViewKeys: readonly string[]): PathStepKey[] {
  const opened = visitedViewKeys.map(viewStepIndex);
  return VIEW_PATH.filter((_step, index) => opened.indexOf(index) !== -1).map((step) => step.stepKey);
}

export interface ViewPathProgress {
  reviewed: number;
  total: number;
  /** The earliest step with no view opened yet; null once all have been. */
  next: ViewPathStep | null;
}

/** Progress along the path from the view keys opened so far (aliases, repeats and off-path views are fine). */
export function viewPathProgress(visitedViewKeys: readonly string[]): ViewPathProgress {
  const opened = visitedStepKeys(visitedViewKeys);
  const remaining = VIEW_PATH.filter((step) => opened.indexOf(step.stepKey) === -1);
  return { reviewed: opened.length, total: VIEW_PATH.length, next: remaining[0] ?? null };
}
