"use client";

/**
 * components/dashboard/useRenovationPlan.ts
 *
 * The renovation plan of one home: its projects, budget and months of work
 * as they are kept in this browser (lib/renovationPlan.ts), and what the
 * checked projects add up to.
 */

import { useEffect, useMemo, useState } from "react";
import { calculateFinancing, toFinancingInputs } from "../../lib/premiumTypes";
import {
  DEFAULT_PLAN_SETTINGS,
  bestWithinBudget,
  defaultPlanProjects,
  readPlan,
  readPlanSettings,
  summarisePlan,
  writePlan,
  writePlanSettings,
  type PlanProject,
  type SavedPlanSettings,
} from "../../lib/renovationPlan";
import { orderByRecovery } from "../../lib/renovationRecovery";
import { useAssumptions } from "./AssumptionsContext";

function browserStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** In the given order, with projects added since at the end. */
function inOrder(projects: PlanProject[], order: readonly string[]): PlanProject[] {
  const known = order.flatMap((id) => projects.filter((project) => project.id === id));
  return [...known, ...projects.filter((project) => !order.includes(project.id))];
}

export type RenovationPlanState = ReturnType<typeof useRenovationPlan>;

export function useRenovationPlan(propertyId: string | null) {
  const { assumptions } = useAssumptions();
  const [projects, setProjects] = useState<PlanProject[]>(defaultPlanProjects);
  const [settings, setSettings] = useState<SavedPlanSettings>(DEFAULT_PLAN_SETTINGS);
  const [isSaveRefused, setIsSaveRefused] = useState(false);
  // Sorted when the plan is read, not while it is edited: a row must not move from under the field being typed in.
  const [order, setOrder] = useState(() => orderByRecovery(defaultPlanProjects()));

  // Read after mount (and when the property changes) so server and first browser render agree.
  useEffect(() => {
    const store = browserStore();
    const saved = store ? readPlan(store, propertyId) : defaultPlanProjects();
    setProjects(saved);
    setOrder(orderByRecovery(saved));
    setSettings(store ? readPlanSettings(store, propertyId) : DEFAULT_PLAN_SETTINGS);
    setIsSaveRefused(false);
  }, [propertyId]);

  const update = (change: (current: PlanProject[]) => PlanProject[]) => {
    const next = change(projects);
    const store = browserStore();
    setProjects(next);
    setIsSaveRefused(store === null || !writePlan(store, propertyId, next));
  };
  const updateSettings = (change: Partial<SavedPlanSettings>) => {
    const next = { ...settings, ...change };
    const store = browserStore();
    setSettings(next);
    setIsSaveRefused(store === null || !writePlanSettings(store, propertyId, next));
  };

  const monthlyCarryingCost = useMemo(() => Math.round(calculateFinancing(toFinancingInputs(assumptions)).totalMonthlyCost), [assumptions]);
  const { sellingCostPercent } = assumptions;
  const summary = summarisePlan(projects, { sellingCostPercent, monthsOfWork: settings.monthsOfWork, monthlyCarryingCost });

  return {
    projects: inOrder(projects, order),
    settings,
    isSaveRefused,
    summary,
    monthlyCarryingCost,
    budgetChoice: bestWithinBudget(projects, settings.budget, sellingCostPercent),
    labelOf: (id: string) => projects.find((project) => project.id === id)?.label ?? id,
    add: (project: PlanProject) => update((current) => [...current, project]),
    remove: (id: string) => update((current) => current.filter((project) => project.id !== id)),
    patch: (id: string, change: (project: PlanProject) => PlanProject) => update((current) => current.map((project) => (project.id === id ? change(project) : project))),
    checkExactly: (ids: readonly string[]) => update((current) => current.map((project) => ({ ...project, isSelected: ids.includes(project.id) }))),
    updateSettings,
  };
}
