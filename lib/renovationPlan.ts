/**
 * lib/renovationPlan.ts
 *
 * A renovation plan: several projects considered together instead of one at
 * a time. For each project, what it costs, what it adds to the sale price,
 * and what is left after selling costs; for the plan, the totals, which
 * projects pay for themselves, and the best set that fits a budget.
 *
 * Costs and value added come from two places only: the published national
 * survey (premiumTypes' sourced table) as a starting point, or the user's
 * own figures. A project the user adds themselves starts empty -- no cost
 * or value is ever made up for it. Nothing here looks at photos: a picture
 * cannot show wiring, plumbing, damp or structure, so condition is whatever
 * the user says it is.
 */

import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "./premiumTypes";

export interface PlanProject {
  id: string;
  label: string;
  cost: number;
  /** How much more the property would sell for with this done. */
  valueAdded: number;
  isSelected: boolean;
  /** "national": both figures are still the survey's. "own": the user changed or entered them. */
  basis: "national" | "own";
  /** Set for the survey's projects; absent for ones the user added. */
  type?: ProjectType;
}

export interface ProjectResult {
  id: string;
  label: string;
  cost: number;
  valueAdded: number;
  /** Value added that reaches the seller after selling costs, less the cost. */
  netGain: number;
  /** netGain as a share of cost, in percent. Null when the cost is zero. */
  returnPercent: number | null;
  paysForItself: boolean;
  /** False when a figure is missing or invalid; the project is then left out of every total. */
  isComplete: boolean;
}

export interface PlanSummary {
  projects: ProjectResult[];
  selectedCount: number;
  totalCost: number;
  totalValueAdded: number;
  /** After selling costs on the added value and the carrying costs during the work. */
  netGain: number;
  carryingCost: number;
  returnPercent: number | null;
  /** Selected projects that lose money on their own: dropping them improves the plan. */
  dragIds: string[];
  /** Unselected projects that would add to the plan's gain. */
  missedIds: string[];
  /** Selected but missing a cost or value, so not counted. */
  incompleteIds: string[];
}

export interface PlanSettings {
  sellingCostPercent: number;
  monthsOfWork: number;
  monthlyCarryingCost: number;
}

export const MAX_PLAN_PROJECTS = 12;
export const MAX_LABEL_LENGTH = 60;

const valid = (value: number): boolean => Number.isFinite(value) && value >= 0;

/** The survey's five projects, none selected, as the starting plan. */
export function defaultPlanProjects(): PlanProject[] {
  return PROJECT_TYPES.map((type) => {
    const benchmark = NATIONAL_ROI_BY_PROJECT[type];
    return {
      id: type,
      type,
      label: benchmark.label,
      cost: benchmark.baselineCost,
      valueAdded: Math.round(benchmark.baselineCost * benchmark.recoupRate),
      isSelected: false,
      basis: "national" as const,
    };
  });
}

/**
 * A new cost for a project. A survey project whose value was never edited
 * keeps the survey's resale share of the new cost (a more expensive bathroom adds
 * proportionally more); once the user has set the value themselves it is
 * left alone.
 */
export function withCost(project: PlanProject, cost: number): PlanProject {
  if (project.type && project.basis === "national") {
    return { ...project, cost, valueAdded: Math.round(cost * NATIONAL_ROI_BY_PROJECT[project.type].recoupRate) };
  }
  return { ...project, cost };
}

/** The user's own view of the value added; from here on the survey's share no longer applies. */
export function withValueAdded(project: PlanProject, valueAdded: number): PlanProject {
  return { ...project, valueAdded, basis: "own" };
}

/** A project the user adds. Cost and value start at zero: they must enter both. */
export function customProject(id: string, label: string): PlanProject {
  return { id, label: label.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_LENGTH) || "Other work", cost: 0, valueAdded: 0, isSelected: true, basis: "own" };
}

export function projectResult(project: PlanProject, sellingCostPercent: number): ProjectResult {
  const isComplete = valid(project.cost) && valid(project.valueAdded) && project.cost > 0;
  const kept = project.valueAdded * (1 - sellingCostPercent / 100);
  const netGain = isComplete ? kept - project.cost : 0;
  return {
    id: project.id,
    label: project.label,
    cost: project.cost,
    valueAdded: project.valueAdded,
    netGain,
    returnPercent: isComplete ? Math.round((netGain / project.cost) * 1000) / 10 : null,
    paysForItself: isComplete && netGain >= 0,
    isComplete,
  };
}

export function summarisePlan(projects: PlanProject[], settings: PlanSettings): PlanSummary {
  const results = projects.map((project) => projectResult(project, settings.sellingCostPercent));
  const byId = new Map(results.map((result) => [result.id, result]));
  const selected = projects.filter((project) => project.isSelected);
  const counted = selected.map((project) => byId.get(project.id) as ProjectResult).filter((result) => result.isComplete);

  const totalCost = counted.reduce((sum, result) => sum + result.cost, 0);
  const totalValueAdded = counted.reduce((sum, result) => sum + result.valueAdded, 0);
  const carryingCost = counted.length > 0 ? Math.max(0, settings.monthsOfWork) * Math.max(0, settings.monthlyCarryingCost) : 0;
  const netGain = counted.reduce((sum, result) => sum + result.netGain, 0) - carryingCost;

  return {
    projects: results,
    selectedCount: counted.length,
    totalCost,
    totalValueAdded,
    netGain,
    carryingCost,
    returnPercent: totalCost > 0 ? Math.round((netGain / totalCost) * 1000) / 10 : null,
    dragIds: counted.filter((result) => result.netGain < 0).map((result) => result.id),
    missedIds: projects.filter((project) => !project.isSelected && (byId.get(project.id) as ProjectResult).netGain > 0).map((project) => project.id),
    incompleteIds: selected.filter((project) => !(byId.get(project.id) as ProjectResult).isComplete).map((project) => project.id),
  };
}

export interface BudgetChoice {
  ids: string[];
  totalCost: number;
  netGain: number;
  /** Budget not spent. */
  left: number;
}

/**
 * The set of projects that gains the most without going over the budget.
 * Only projects that gain on their own are candidates. Every combination is
 * tried (at most 2^12), so the answer is exact, not a rule of thumb. Ties go
 * to the cheaper set. Empty when nothing that gains fits.
 */
export function bestWithinBudget(projects: PlanProject[], budget: number, sellingCostPercent: number): BudgetChoice {
  const empty: BudgetChoice = { ids: [], totalCost: 0, netGain: 0, left: Math.max(0, valid(budget) ? budget : 0) };
  if (!valid(budget) || budget <= 0) return empty;
  const candidates = projects
    .map((project) => projectResult(project, sellingCostPercent))
    .filter((result) => result.isComplete && result.netGain > 0 && result.cost <= budget)
    .slice(0, MAX_PLAN_PROJECTS);

  let best = empty;
  for (let mask = 1; mask < 1 << candidates.length; mask += 1) {
    let cost = 0;
    let gain = 0;
    for (let index = 0; index < candidates.length; index += 1) {
      if (mask & (1 << index)) {
        cost += candidates[index].cost;
        gain += candidates[index].netGain;
      }
    }
    if (cost > budget) continue;
    if (gain > best.netGain || (gain === best.netGain && cost < best.totalCost)) {
      best = { ids: candidates.filter((_, index) => mask & (1 << index)).map((result) => result.id), totalCost: cost, netGain: gain, left: budget - cost };
    }
  }
  return best;
}

/** The cost is still the published average, whoever set the value added. */
export const hasPublishedCost = ({ type, cost }: Pick<PlanProject, "type" | "cost">): boolean => type !== undefined && cost === NATIONAL_ROI_BY_PROJECT[type].baselineCost;
/** Either figure still comes from the survey. */
export const usesNationalFigures = (project: PlanProject): boolean => project.basis === "national" || hasPublishedCost(project);

/** One plain sentence on the plan as it stands. */
export function planVerdict(summary: PlanSummary): string {
  const money = (value: number) => `$${Math.round(Math.abs(value)).toLocaleString("en-US")}`;
  if (summary.selectedCount === 0) {
    return summary.incompleteIds.length > 0 ? "Enter a cost and the value added for the projects you picked to see the result." : "Pick the projects your client is considering to see what they add up to.";
  }
  const isOne = summary.selectedCount === 1;
  const work = isOne ? `This project costs ${money(summary.totalCost)} and leaves` : `These ${summary.selectedCount} projects cost ${money(summary.totalCost)} and leave`;
  const carrying = summary.carryingCost > 0 ? ` and ${money(summary.carryingCost)} of carrying costs` : "";
  return summary.netGain >= 0
    ? `${work} your client ${money(summary.netGain)} ahead at sale, after selling costs${carrying}.`
    : `${work} your client ${money(summary.netGain)} worse off at sale, after selling costs${carrying}. At these figures, listing without the work leaves more.`;
}

// ---------------------------------------------------------------------------
// Kept in this browser, per property
// ---------------------------------------------------------------------------

const STORAGE_PREFIX = "evalative.renovation.plan.v1";

export interface PlanStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function planStorageKey(propertyId: string | null | undefined): string {
  return `${STORAGE_PREFIX}:${propertyId ? propertyId : "sample"}`;
}

function parseProject(raw: unknown): PlanProject | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || r.id === "" || typeof r.label !== "string") return null;
  if (typeof r.cost !== "number" || typeof r.valueAdded !== "number" || !valid(r.cost) || !valid(r.valueAdded)) return null;
  const type = typeof r.type === "string" && (PROJECT_TYPES as string[]).includes(r.type) ? (r.type as ProjectType) : undefined;
  return {
    id: r.id.slice(0, 80),
    label: r.label.slice(0, MAX_LABEL_LENGTH),
    cost: r.cost,
    valueAdded: r.valueAdded,
    isSelected: r.isSelected === true,
    basis: r.basis === "national" && type ? "national" : "own",
    ...(type ? { type } : {}),
  };
}

/** The saved plan, or the default one when nothing usable is stored. Damaged entries are dropped, not guessed at. */
export function readPlan(store: PlanStore, propertyId: string | null | undefined): PlanProject[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(planStorageKey(propertyId)) ?? "null");
    if (!Array.isArray(parsed)) return defaultPlanProjects();
    const seen = new Set<string>();
    const projects = parsed.map(parseProject).filter((project): project is PlanProject => {
      if (!project || seen.has(project.id)) return false;
      seen.add(project.id);
      return true;
    });
    return projects.length > 0 ? projects.slice(0, MAX_PLAN_PROJECTS) : defaultPlanProjects();
  } catch {
    return defaultPlanProjects();
  }
}

export function writePlan(store: PlanStore, propertyId: string | null | undefined, projects: PlanProject[]): boolean {
  try {
    store.setItem(planStorageKey(propertyId), JSON.stringify(projects.slice(0, MAX_PLAN_PROJECTS)));
    return true;
  } catch {
    return false;
  }
}

const SETTINGS_PREFIX = "evalative.renovation.settings.v1";
export const MAX_MONTHS_OF_WORK = 36;

/** What the user set for the whole plan. */
export interface SavedPlanSettings {
  /** Zero means no budget entered. */
  budget: number;
  monthsOfWork: number;
}

export const DEFAULT_PLAN_SETTINGS: SavedPlanSettings = { budget: 0, monthsOfWork: 3 };

export function planSettingsKey(propertyId: string | null | undefined): string {
  return `${SETTINGS_PREFIX}:${propertyId ? propertyId : "sample"}`;
}

/** The saved budget and months of work; a missing or unusable one takes its starting value. */
export function readPlanSettings(store: PlanStore, propertyId: string | null | undefined): SavedPlanSettings {
  try {
    const parsed: unknown = JSON.parse(store.getItem(planSettingsKey(propertyId)) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_PLAN_SETTINGS;
    const { budget, monthsOfWork } = parsed as Record<string, unknown>;
    return {
      budget: typeof budget === "number" && valid(budget) ? budget : DEFAULT_PLAN_SETTINGS.budget,
      monthsOfWork: typeof monthsOfWork === "number" && valid(monthsOfWork) && monthsOfWork <= MAX_MONTHS_OF_WORK ? monthsOfWork : DEFAULT_PLAN_SETTINGS.monthsOfWork,
    };
  } catch {
    return DEFAULT_PLAN_SETTINGS;
  }
}

/** Returns false when storage refused the write. */
export function writePlanSettings(store: PlanStore, propertyId: string | null | undefined, settings: SavedPlanSettings): boolean {
  try {
    store.setItem(planSettingsKey(propertyId), JSON.stringify({ budget: settings.budget, monthsOfWork: settings.monthsOfWork }));
    return true;
  } catch {
    return false;
  }
}
