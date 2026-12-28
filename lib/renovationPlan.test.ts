import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAN_SETTINGS,
  bestWithinBudget,
  customProject,
  defaultPlanProjects,
  planSettingsKey,
  planStorageKey,
  hasPublishedCost,
  planVerdict,
  projectResult,
  readPlan,
  readPlanSettings,
  summarisePlan,
  usesNationalFigures,
  withCost,
  withValueAdded,
  writePlan,
  writePlanSettings,
  type PlanProject,
} from "./renovationPlan";

const SETTINGS = { sellingCostPercent: 6, monthsOfWork: 2, monthlyCarryingCost: 1500 };

function project(id: string, cost: number, valueAdded: number, isSelected = true): PlanProject {
  return { id, label: id, cost, valueAdded, isSelected, basis: "own" };
}

describe("defaults", () => {
  it("starts from the five published projects, none selected", () => {
    const projects = defaultPlanProjects();
    expect(projects.map((p) => p.id)).toEqual(["kitchen_minor", "kitchen_major", "bathroom", "addition", "curb_appeal"]);
    expect(projects.every((p) => !p.isSelected && p.basis === "national")).toBe(true);
    const bathroom = projects[2];
    expect(bathroom.cost).toBe(25251);
    expect(bathroom.valueAdded).toBe(Math.round(25251 * 0.737));
  });

  it("a new cost keeps the survey's resale share until the user sets the value", () => {
    const bathroom = defaultPlanProjects()[2];
    const pricier = withCost(bathroom, 40000);
    expect(pricier.valueAdded).toBe(29480);
    expect(pricier.basis).toBe("national");
    const own = withValueAdded(pricier, 35000);
    expect(own.basis).toBe("own");
    expect(withCost(own, 50000).valueAdded).toBe(35000);
  });

  it("a project the user adds starts with no figures at all", () => {
    const added = customProject("c1", "  New   roof ");
    expect(added).toMatchObject({ label: "New roof", cost: 0, valueAdded: 0, basis: "own", isSelected: true });
    expect(customProject("c2", "   ").label).toBe("Other work");
    expect(projectResult(added, 6).isComplete).toBe(false);
  });
});

describe("projectResult", () => {
  it("works a hand-checked example", () => {
    const result = projectResult(project("bath", 20000, 25000), 6);
    expect(result.netGain).toBeCloseTo(3500, 6); // 25,000 x 0.94 - 20,000
    expect(result.returnPercent).toBe(17.5);
    expect(result.paysForItself).toBe(true);
  });

  it("selling costs can turn a 100% recoup into a loss", () => {
    const result = projectResult(project("yard", 9000, 9000), 6);
    expect(result.netGain).toBeCloseTo(-540, 6);
    expect(result.paysForItself).toBe(false);
  });

  it("treats a missing or invalid figure as incomplete, never as zero gain that pays", () => {
    for (const bad of [project("a", 0, 5000), project("b", Number.NaN, 5000), project("c", 5000, -1)]) {
      const result = projectResult(bad, 6);
      expect(result.isComplete).toBe(false);
      expect(result.paysForItself).toBe(false);
      expect(result.returnPercent).toBeNull();
    }
  });
});

describe("summarisePlan", () => {
  const PROJECTS = [project("bath", 20000, 25000), project("yard", 9000, 9000), project("attic", 30000, 45000, false), project("pool", 60000, 20000, false), project("blank", 0, 0)];

  it("totals only the selected, complete projects and subtracts carrying costs once", () => {
    const summary = summarisePlan(PROJECTS, SETTINGS);
    expect(summary.selectedCount).toBe(2);
    expect(summary.totalCost).toBe(29000);
    expect(summary.totalValueAdded).toBe(34000);
    expect(summary.carryingCost).toBe(3000);
    expect(summary.netGain).toBeCloseTo(3500 - 540 - 3000, 6);
    expect(summary.returnPercent).toBe(-0.1);
  });

  it("names the selected project that drags, the unselected one that would help, and the unfinished one", () => {
    const summary = summarisePlan(PROJECTS, SETTINGS);
    expect(summary.dragIds).toEqual(["yard"]);
    expect(summary.missedIds).toEqual(["attic"]);
    expect(summary.incompleteIds).toEqual(["blank"]);
  });

  it("charges no carrying costs when nothing is selected", () => {
    const summary = summarisePlan(PROJECTS.map((p) => ({ ...p, isSelected: false })), SETTINGS);
    expect(summary).toMatchObject({ selectedCount: 0, totalCost: 0, netGain: 0, carryingCost: 0, returnPercent: null });
  });

  it("says in words whether the plan gains or loses", () => {
    expect(planVerdict(summarisePlan([project("bath", 20000, 25000)], { ...SETTINGS, monthsOfWork: 0 }))).toBe("This project costs $20,000 and leaves your client $3,500 ahead at sale, after selling costs.");
    expect(planVerdict(summarisePlan(PROJECTS, SETTINGS))).toContain("$40 worse off");
    expect(planVerdict(summarisePlan([], SETTINGS))).toContain("Pick the projects");
    expect(planVerdict(summarisePlan([project("blank", 0, 0)], SETTINGS))).toContain("Enter a cost");
  });
});

describe("bestWithinBudget", () => {
  const PROJECTS = [project("a", 10000, 14000), project("b", 20000, 30000), project("c", 25000, 38000), project("loss", 5000, 4000), project("big", 90000, 140000)];

  it("finds the exact best set, not the greedy one", () => {
    // Gains at 6%: a 3,160; b 8,200; c 10,720. With $30,000: a+b = 11,360 beats c alone (10,720).
    const choice = bestWithinBudget(PROJECTS, 30000, 6);
    expect(choice.ids).toEqual(["a", "b"]);
    expect(choice.totalCost).toBe(30000);
    expect(choice.netGain).toBeCloseTo(11360, 6);
    expect(choice.left).toBe(0);
    // With $45,000: b+c = 18,920 beats a+c (13,880) and a+b.
    expect(bestWithinBudget(PROJECTS, 45000, 6).ids).toEqual(["b", "c"]);
  });

  it("never includes a project that loses money or one that does not fit", () => {
    const choice = bestWithinBudget(PROJECTS, 60000, 6);
    expect(choice.ids).toEqual(["a", "b", "c"]);
    expect(choice.left).toBe(5000);
  });

  it("is empty when nothing that gains fits, or the budget is not a real amount", () => {
    expect(bestWithinBudget(PROJECTS, 4000, 6)).toEqual({ ids: [], totalCost: 0, netGain: 0, left: 4000 });
    expect(bestWithinBudget(PROJECTS, 0, 6).ids).toEqual([]);
    expect(bestWithinBudget(PROJECTS, Number.NaN, 6)).toEqual({ ids: [], totalCost: 0, netGain: 0, left: 0 });
  });

  it("ignores whether a project is currently selected", () => {
    expect(bestWithinBudget(PROJECTS.map((p) => ({ ...p, isSelected: false })), 30000, 6).ids).toEqual(["a", "b"]);
  });
});

describe("storage", () => {
  function memory(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return { data, getItem: (k: string) => (k in data ? data[k] : null), setItem: (k: string, v: string) => { data[k] = v; } };
  }

  it("round-trips a plan per property", () => {
    const store = memory();
    const plan = [...defaultPlanProjects(), { ...customProject("c1", "Roof"), cost: 18000, valueAdded: 12000 }];
    plan[0] = { ...plan[0], isSelected: true };
    expect(writePlan(store, "p1", plan)).toBe(true);
    expect(readPlan(store, "p1")).toEqual(plan);
    expect(readPlan(store, "p2")).toEqual(defaultPlanProjects());
    expect(planStorageKey(null)).not.toBe(planStorageKey("p1"));
  });

  it("falls back to the default plan on damaged data and drops bad rows", () => {
    expect(readPlan(memory({ [planStorageKey("p1")]: "{oops" }), "p1")).toEqual(defaultPlanProjects());
    expect(readPlan(memory({ [planStorageKey("p1")]: "{}" }), "p1")).toEqual(defaultPlanProjects());
    const mixed = JSON.stringify([{ id: "ok", label: "Deck", cost: 100, valueAdded: 50, isSelected: true, basis: "national" }, { id: "ok", label: "Dup", cost: 1, valueAdded: 1 }, { id: "bad", label: "x", cost: -5, valueAdded: 1 }, 7]);
    expect(readPlan(memory({ [planStorageKey("p1")]: mixed }), "p1")).toEqual([{ id: "ok", label: "Deck", cost: 100, valueAdded: 50, isSelected: true, basis: "own" }]);
  });

  it("survives a browser that blocks storage", () => {
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(readPlan(blocked, "p1")).toEqual(defaultPlanProjects());
    expect(writePlan(blocked, "p1", [])).toBe(false);
  });

  it("round-trips the budget and months of work per property", () => {
    const store = memory();
    expect(writePlanSettings(store, "p1", { budget: 45000, monthsOfWork: 5 })).toBe(true);
    expect(readPlanSettings(store, "p1")).toEqual({ budget: 45000, monthsOfWork: 5 });
    expect(readPlanSettings(store, "p2")).toEqual(DEFAULT_PLAN_SETTINGS);
    expect(readPlanSettings(store, null)).toEqual(DEFAULT_PLAN_SETTINGS);
    expect(planSettingsKey("p1")).not.toBe(planStorageKey("p1"));
  });

  it("keeps the good setting when the other is junk, and defaults on damaged data", () => {
    const read = (raw: string) => readPlanSettings(memory({ [planSettingsKey("p1")]: raw }), "p1");
    expect(read(JSON.stringify({ budget: "lots", monthsOfWork: 0 }))).toEqual({ ...DEFAULT_PLAN_SETTINGS, monthsOfWork: 0 });
    expect(read(JSON.stringify({ budget: 100, monthsOfWork: 400 }))).toEqual({ ...DEFAULT_PLAN_SETTINGS, budget: 100 });
    ["{oops", "null", "[]", "7"].forEach((raw) => expect(read(raw)).toEqual(DEFAULT_PLAN_SETTINGS));
  });

  it("reports settings the browser refuses to store", () => {
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(readPlanSettings(blocked, "p1")).toEqual(DEFAULT_PLAN_SETTINGS);
    expect(writePlanSettings(blocked, "p1", DEFAULT_PLAN_SETTINGS)).toBe(false);
  });
});

it("a cost left at the published average is still national when only the value added was changed", () => {
  const line = defaultPlanProjects().find(({ type }) => type === "bathroom")!;
  const edited = withValueAdded(line, 30000);
  expect(edited.basis).toBe("own");
  expect(hasPublishedCost(edited)).toBe(true);
  expect(usesNationalFigures(edited)).toBe(true);
  expect(usesNationalFigures(withCost(edited, 20000))).toBe(false);
});
