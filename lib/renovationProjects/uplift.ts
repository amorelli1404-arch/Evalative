/**
 * lib/renovationProjects/uplift.ts
 *
 * What a project might add to the sale price. In order: the published
 * national resale share for the project type the user matched it to, applied
 * by the existing engine (calculateProjectROI); the user's own figure;
 * otherwise not known. Photos, style and materials never count.
 */

import { NATIONAL_ROI_BY_PROJECT, calculateProjectROI } from "../premiumTypes";
import { projectSpending } from "./figures";
import type { RenovationProject } from "./types";

export type ProjectUplift =
  | { basis: "national"; valueAdded: number; cost: number; recoupPercent: number; typeLabel: string; source: { name: string; url: string }; unpricedCount: number }
  | { basis: "own"; valueAdded: number }
  | { basis: "unknown"; reason: "needs_cost" | "needs_figure" };

export function projectUplift(project: Pick<RenovationProject, "type" | "items" | "budget" | "ownUplift">): ProjectUplift {
  const { projected, unpricedCount } = projectSpending(project);
  if (project.type !== null && projected !== null && projected > 0) {
    const benchmark = NATIONAL_ROI_BY_PROJECT[project.type];
    const result = calculateProjectROI(project.type, projected);
    return {
      basis: "national",
      valueAdded: result.valueAdded,
      cost: projected,
      // The published rate itself: worked back from a rounded value it can be a tenth off.
      recoupPercent: Math.round(benchmark.recoupRate * 1000) / 10,
      typeLabel: benchmark.label,
      source: benchmark.source,
      unpricedCount,
    };
  }
  if (project.ownUplift !== null) return { basis: "own", valueAdded: project.ownUplift };
  return { basis: "unknown", reason: project.type === null ? "needs_figure" : "needs_cost" };
}
