/**
 * lib/analysisPath.ts
 *
 * The order in which the workspace suggests reading a property: price first,
 * then the market around it, then whether it works as an investment, then
 * what could be done with it, and finally taking the result away. The path
 * is a suggestion only -- every section stays reachable at any time.
 */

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
