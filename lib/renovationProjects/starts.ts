/**
 * lib/renovationProjects/starts.ts
 *
 * What a new project can be started from: this home's saved kitchen
 * estimate, or a project the user checked in its renovation plan. Figures
 * are copied as they stand, with where they came from written beside them,
 * and do not follow later changes to the original.
 */

import type { AssumptionStore } from "../assumptionStorage";
import { calculateKitchenEstimate, type KitchenEstimate } from "../kitchenRenovation/estimate";
import { readKitchenPlan } from "../kitchenRenovation/planStorage";
import { classifyRemodel } from "../kitchenRenovation/valueImpact";
import { NATIONAL_ROI_BY_PROJECT, type ProjectType } from "../premiumTypes";
import { hasPublishedCost, projectResult, readPlan, type PlanProject } from "../renovationPlan";
import { buildReportKitchen } from "../reportKitchen";
import type { ProjectStart } from "./edits";
import { isAmount } from "./input";
import { PROJECT_LIMITS, type LineItem, type RoomKey } from "./types";

export interface StartOption {
  key: string;
  label: string;
  /** What will be copied, in one sentence. */
  detail: string;
  start: ProjectStart;
}

const ROOM_OF_TYPE: Record<ProjectType, RoomKey> = { kitchen_minor: "kitchen", kitchen_major: "kitchen", bathroom: "bathroom", addition: "bedroom", curb_appeal: "yard" };

const cents = (value: number): number => Math.round(value * 100) / 100;

/** One line for each piece of work, then tax and contingency. Work that could not be priced keeps its line, without a figure. */
function kitchenItems(estimate: KitchenEstimate): LineItem[] {
  const work = estimate.lines.map((line, index) => ({ id: `kitchen-${index + 1}`, label: line.label.slice(0, PROJECT_LIMITS.label), estimated: line.quantity === null ? null : cents(line.expected), actual: null }));
  const added = [
    { id: "kitchen-tax", label: "Sales tax on materials", estimated: cents(estimate.expected.salesTax), actual: null },
    { id: "kitchen-contingency", label: "Contingency", estimated: cents(estimate.expected.contingency), actual: null },
  ].filter((item) => item.estimated > 0);
  return [...work, ...added];
}

function kitchenOrigin(estimate: KitchenEstimate): string {
  const priced = estimate.lines.filter((line) => line.quantity !== null);
  const ownCount = priced.filter((line) => line.priceSource === "override").length;
  const national = "national and provisional, not contractor quotes";
  const prices = ownCount === 0 ? `Prices are ${national}.` : ownCount === priced.length ? "Every price is one you entered." : `Some prices are ones you entered. The rest are ${national}.`;
  return `Expected costs from your kitchen estimate. ${prices} A general contractor's fee is not included.`;
}

/** Null when there is no kitchen plan for this home, or nothing in it is priced. */
export function kitchenStart(store: AssumptionStore, propertyId: string, today: string): StartOption | null {
  const plan = readKitchenPlan(store, propertyId);
  const report = buildReportKitchen(plan);
  if (plan === null || report === null) return null;
  const estimate = calculateKitchenEstimate(plan.config, plan.measurements, plan.adjustments, plan.overrides);
  const unpriced = estimate.missing.length > 0 ? " Some work has no price yet because a measurement is missing." : "";
  return {
    key: "kitchen",
    label: "Your kitchen estimate",
    detail: `${report.scope}. Expected cost ${report.expected}, in a range of ${report.low} to ${report.high}.${unpriced}`,
    start: {
      name: "Kitchen renovation",
      room: "kitchen",
      type: classifyRemodel(plan.config) === "major" ? "kitchen_major" : "kitchen_minor",
      budget: isAmount(plan.targetBudget) && plan.targetBudget > 0 ? plan.targetBudget : null,
      items: kitchenItems(estimate),
      origin: { text: kitchenOrigin(estimate), copiedOn: today },
    },
  };
}

function planOrigin(line: PlanProject): string {
  if (line.basis === "national" && line.type) {
    const benchmark = NATIONAL_ROI_BY_PROJECT[line.type];
    return line.cost === benchmark.baselineCost
      ? `The cost is a published national average from your renovation plan, not a quote. Source: ${benchmark.source.name}.`
      : "The cost is the one you entered in your renovation plan.";
  }
  if (line.type && hasPublishedCost(line)) return `The cost is a published national average, not a quote. The value added is the one you entered in your renovation plan. Source: ${NATIONAL_ROI_BY_PROJECT[line.type].source.name}.`;
  return "The cost and the value added are the ones in your renovation plan, entered by you.";
}

/** The projects checked in this home's renovation plan that have both figures. */
export function planStarts(store: AssumptionStore, propertyId: string, today: string): StartOption[] {
  return readPlan(store, propertyId)
    .filter((line) => line.isSelected && projectResult(line, 0).isComplete && isAmount(line.cost) && isAmount(line.valueAdded))
    .map((line) => {
      const isNational = line.basis === "national" && line.type !== undefined;
      return {
        key: `plan-${line.id}`,
        label: line.label,
        detail: `From your renovation plan. ${planOrigin(line)}`,
        start: {
          name: line.label,
          room: line.type ? ROOM_OF_TYPE[line.type] : "other",
          // A value the user set themselves must not be replaced by the national share.
          type: isNational && line.type ? line.type : null,
          ownUplift: isNational ? null : line.valueAdded,
          items: [{ id: "plan-1", label: line.label.slice(0, PROJECT_LIMITS.label), estimated: line.cost, actual: null }],
          origin: { text: planOrigin(line), copiedOn: today },
        },
      };
    });
}

export function startOptions(store: AssumptionStore, propertyId: string, today: string): StartOption[] {
  const kitchen = kitchenStart(store, propertyId, today);
  return [...(kitchen ? [kitchen] : []), ...planStarts(store, propertyId, today)];
}
