/**
 * lib/analysisPath.ts
 *
 * The order in which the workspace suggests reading a property: price first,
 * then whether it works as an investment, then the market around it, then
 * what could be done with it, and finally taking the result away. It moves
 * forward through the navigation without doubling back, and is a suggestion
 * only -- every view stays reachable at any time.
 */

import { resolveView, type WorkspaceViewKey } from "./workspaceNav";

export type PathStepKey = "valuation" | "investment" | "rental" | "market" | "renovation" | "scenarios" | "reports";

/** One step: the views that count as having read it, and the one it opens on. */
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
  { stepKey: "valuation", tab: "valuation", label: "Home value", question: "Is the price right?", views: ["valuation", "cma"] },
  { stepKey: "investment", tab: "financial", label: "Investment", question: "Do the numbers work?", views: ["financial"] },
  { stepKey: "rental", tab: "rental", label: "Renting it out", question: "What would it rent for?", views: ["rental"] },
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
    label: "Best and worst cases",
    question: "What if things change?",
    views: ["simulator", "evaluate", "capital_decision"],
  },
  { stepKey: "reports", tab: "export", label: "Property report", question: "Take the decision with you.", views: ["export", "alerts"] },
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
