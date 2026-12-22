import { describe, expect, test } from "vitest";
import { calculateKitchenEstimate } from "../kitchenRenovation/estimate";
import { writeKitchenPlan } from "../kitchenRenovation/planStorage";
import { DEFAULT_ADJUSTMENTS, SCOPE_PRESETS } from "../kitchenRenovation/presets";
import { perHomePersonalKeys, renovationProjectsKey } from "../personalSlots";
import { NATIONAL_ROI_BY_PROJECT, calculateProjectROI } from "../premiumTypes";
import { defaultPlanProjects, withCost, withValueAdded, writePlan } from "../renovationPlan";
import {
  PROJECT_LIMITS, addProject, buildSchedule, canAddProject, changeProject, compareQuotes, createProject, emptyItem, emptyQuote, emptyStep,
  formatAmountDraft, isBackwards, isDay, isKitchenProject, kitchenStart, patchEntry, planStarts, projectPhotoId, projectSpending, projectUplift,
  readAmount, readDay, readProjects, removeProject, startOptions, withoutEntry, writeProjects, type RenovationProject,
} from "./index";

const NOW = new Date("2026-12-22T15:00:00Z");
const LATER = new Date("2026-12-23T15:00:00Z");
const TODAY = "2026-12-22";

function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}
const blocked = {
  getItem: (): string | null => { throw new Error("blocked"); },
  setItem: (): void => { throw new Error("blocked"); },
};
const project = (change: Partial<RenovationProject> = {}): RenovationProject => ({ ...createProject({ name: "Hall bath" }, { id: "p1", now: NOW }), ...change });
const item = (id: string, estimated: number | null, actual: number | null) => ({ ...emptyItem(id), estimated, actual });
const stored = (value: unknown) => memoryStore({ [renovationProjectsKey("home")]: JSON.stringify(value) });

describe("amounts and dates typed in", () => {
  test("reads the ways people write dollars, and an empty field as not entered", () => {
    expect(readAmount("$12,500")).toEqual({ ok: true, value: 12500 });
    expect(readAmount(" 12500.50 ")).toEqual({ ok: true, value: 12500.5 });
    expect(readAmount("0")).toEqual({ ok: true, value: 0 });
    expect(readAmount("")).toEqual({ ok: true, value: null });
  });

  test("refuses what is not a usable amount, with a reason", () => {
    ["-5", "12,50", "1e5", "about 900", "NaN", "Infinity", "100000001"].forEach((text) => expect(readAmount(text).ok).toBe(false));
  });

  test("shows an amount so that it reads back the same", () => {
    [0, 950, 12500.5, 1234567].forEach((value) => expect(readAmount(formatAmountDraft(value))).toEqual({ ok: true, value }));
    expect(formatAmountDraft(null)).toBe("");
  });

  test("accepts only real days in a sensible year", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2026-12-31")).toBe(true);
    ["2026-02-29", "2026-13-01", "0202-01-01", "2026-1-1", "2026-12-22T00:00:00Z", "", null].forEach((value) => expect(isDay(value)).toBe(false));
    expect(readDay("")).toEqual({ ok: true, value: null });
    expect(readDay("0002-01-01").ok).toBe(false);
  });
});

describe("storage", () => {
  test("gives back what was saved, for that home only", () => {
    const store = memoryStore();
    const saved = [project({ items: [item("a", 100, null)], quotes: [{ ...emptyQuote("q"), amount: 5 }], steps: [emptyStep("s")] })];
    expect(writeProjects(store, "local-1", saved)).toBe(true);
    expect(readProjects(store, "local-1")).toEqual({ projects: saved, problem: null });
    expect(readProjects(store, "local-2").projects).toEqual([]);
  });

  test("says when the browser refuses, and never throws", () => {
    expect(readProjects(blocked, "home")).toEqual({ projects: [], problem: "blocked" });
    expect(writeProjects(blocked, "home", [])).toBe(false);
  });

  test("reports unreadable data instead of passing it off as empty", () => {
    expect(readProjects(memoryStore({ [renovationProjectsKey("home")]: "{oops" }), "home").problem).toBe("damaged");
    expect(readProjects(stored({ not: "a list" }), "home").problem).toBe("damaged");
    expect(readProjects(memoryStore(), "home").problem).toBeNull();
  });

  test("an unusable figure becomes not entered, never zero", () => {
    const { projects, problem } = readProjects(stored([{ id: "p1", name: 4, room: "moon", type: "pool", status: "x", budget: -1, ownUplift: "9", items: [{ id: "a", label: "Tile", estimated: "12", actual: null }], quotes: "none", steps: [{ id: "s", start: "2026-02-30", isDone: "yes" }], origin: { text: "Quote" } }]), "home");
    expect(problem).toBeNull();
    expect(projects[0]).toMatchObject({ name: "Untitled project", room: "other", type: null, status: "planning", budget: null, ownUplift: null, quotes: [], origin: null });
    expect(projects[0].items).toEqual([{ id: "a", label: "Tile", estimated: null, actual: null }]);
    expect(projects[0].steps[0]).toMatchObject({ start: null, isDone: false });
  });

  test("leaves out repeats and ids that could reach another photo", () => {
    const { projects, problem } = readProjects(stored([project(), project(), { ...project(), id: "x:after" }, null, 3]), "home");
    expect(projects).toHaveLength(1);
    expect(problem).toBe("damaged");
  });

  test("holds long text and long lists to their limits", () => {
    const { projects } = readProjects(stored([project({ notes: "n".repeat(9000), items: Array.from({ length: 90 }, (_, i) => item(`i${i}`, 1, null)) })]), "home");
    expect(projects[0].notes).toHaveLength(PROJECT_LIMITS.notes);
    expect(projects[0].items).toHaveLength(PROJECT_LIMITS.items);
  });

  test("the key and the photo ids go with the home when it is removed", () => {
    expect(perHomePersonalKeys("home")).toContain(renovationProjectsKey("home"));
    expect(projectPhotoId("home", "p1", "after")).toBe("home:project:p1:after");
  });
});

describe("changes", () => {
  test("a new project starts with nothing entered", () => {
    expect(project()).toMatchObject({ name: "Hall bath", budget: null, items: [], type: null, ownUplift: null, status: "planning", createdAt: NOW.toISOString() });
    expect(createProject({ name: "  " }, { id: "b", now: NOW }).name).toBe("Untitled project");
  });

  test("changes one project and leaves the given list alone", () => {
    const before = [project(), project({ id: "p2" })];
    const after = changeProject(before, "p2", { budget: 900 }, LATER);
    expect(after[1]).toMatchObject({ budget: 900, updatedAt: LATER.toISOString(), createdAt: NOW.toISOString() });
    expect(after[0]).toBe(before[0]);
    expect(before[1].budget).toBeNull();
    expect(removeProject(after, "p1").map((entry) => entry.id)).toEqual(["p2"]);
  });

  test("stops at the most projects a home can hold", () => {
    const full = Array.from({ length: PROJECT_LIMITS.projects }, (_, i) => project({ id: `p${i}` }));
    expect(canAddProject(full)).toBe(false);
    expect(addProject(full, project({ id: "extra" }))).toEqual(full);
    expect(addProject([], project())).toHaveLength(1);
  });

  test("changes and removes one entry of a list", () => {
    const items = [item("a", 1, null), item("b", 2, null)];
    expect(patchEntry(items, "b", { actual: 3 })[1]).toEqual(item("b", 2, 3));
    expect(withoutEntry(items, "a")).toEqual([items[1]]);
    expect(items).toHaveLength(2);
  });

  test("knows a kitchen by its room or its type", () => {
    expect(isKitchenProject({ room: "kitchen", type: null })).toBe(true);
    expect(isKitchenProject({ room: "other", type: "kitchen_major" })).toBe(true);
    expect(isKitchenProject({ room: "bathroom", type: "bathroom" })).toBe(false);
  });
});

describe("spending", () => {
  test("nothing entered is not zero", () => {
    expect(projectSpending(project({ items: [item("a", null, null)] }))).toMatchObject({ estimated: null, actual: null, projected: null, overrun: null, remaining: null, unpricedCount: 1, state: "no_budget" });
  });

  test("counts the actual cost in place of the estimate, and compares like with like", () => {
    const spending = projectSpending({ budget: 1000, items: [item("a", 400, 450), item("b", 300, null), item("c", null, 100)] });
    expect(spending).toMatchObject({ estimated: 700, actual: 550, projected: 850, overrun: 50, overrunCount: 1, remaining: 450, projectedRemaining: 150, state: "within" });
  });

  test("tells over budget from heading over it", () => {
    expect(projectSpending({ budget: 500, items: [item("a", 400, 450), item("b", 300, null)] })).toMatchObject({ remaining: 50, projectedRemaining: -250, state: "heading_over" });
    expect(projectSpending({ budget: 500, items: [item("a", 400, 600)] })).toMatchObject({ remaining: -100, state: "over" });
    expect(projectSpending({ budget: 500, items: [item("a", null, 500)] }).state).toBe("within");
  });

  test("adds cents without stray fractions", () => {
    expect(projectSpending({ budget: null, items: [item("a", 0.1, null), item("b", 0.2, null)] }).estimated).toBe(0.3);
  });
});

describe("quotes", () => {
  const quote = (id: string, amount: number | null, change = {}) => ({ ...emptyQuote(id), contractor: id, amount, ...change });

  test("differences from the lowest, the estimate and the budget", () => {
    const { rows } = compareQuotes({ budget: 9000, items: [item("a", 8500, null)], quotes: [quote("x", 10000), quote("y", 8000), quote("z", null)] }, TODAY);
    expect(rows.map((row) => [row.fromLowest, row.fromEstimate, row.fromBudget])).toEqual([[2000, 1500, 1000], [0, -500, -1000], [null, null, null]]);
  });

  test("one priced quote has no lowest to compare with, and no estimate means no difference", () => {
    const { rows } = compareQuotes({ budget: null, items: [], quotes: [quote("x", 10000), quote("y", null)] }, TODAY);
    expect(rows[0]).toMatchObject({ fromLowest: null, fromEstimate: null, fromBudget: null });
  });

  test("a quote is good through its last day, and an expired lowest is said", () => {
    const quotes = [quote("x", 100, { validUntil: TODAY }), quote("y", 90, { validUntil: "2026-12-21" })];
    const result = compareQuotes({ budget: null, items: [], quotes }, TODAY);
    expect(result.rows.map((row) => row.isExpired)).toEqual([false, true]);
    expect(result.isLowestExpired).toBe(true);
  });

  test("warns when the scopes differ, or when it cannot tell", () => {
    const scope = (a: object, b: object) => compareQuotes({ budget: null, items: [], quotes: [quote("x", 1, a), quote("y", 2, b)] }, TODAY).scope;
    expect(scope({ includes: "Tile, Labor" }, { includes: "labor,  tile" })).toBe("same");
    expect(scope({ includes: "Tile" }, { includes: "Tile, permits" })).toBe("differ");
    expect(scope({ includes: "Tile" }, { includes: "Tile", excludes: "Permits" })).toBe("differ");
    expect(scope({ includes: "Tile" }, {})).toBe("unstated");
    expect(scope({}, {})).toBe("unstated");
    expect(compareQuotes({ budget: null, items: [], quotes: [quote("x", 1)] }, TODAY).scope).toBe("single");
  });
});

describe("schedule", () => {
  const step = (id: string, start: string | null, end: string | null, isDone = false) => ({ ...emptyStep(id), start, end, isDone });

  test("places steps in date order, first and last day included", () => {
    const schedule = buildSchedule([step("b", "2026-12-25", "2026-12-30"), step("a", "2026-12-21", "2026-12-22", true)], TODAY);
    expect(schedule.placed.map((entry) => entry.step.id)).toEqual(["a", "b"]);
    expect(schedule).toMatchObject({ start: "2026-12-21", end: "2026-12-30", days: 10, doneCount: 1, todayAt: 15 });
    expect(schedule.placed[1]).toMatchObject({ days: 6, left: 40, width: 60, isLate: false });
  });

  test("a step with one date is one day; one with none, or backwards, is not placed", () => {
    const schedule = buildSchedule([step("one", null, "2026-12-01"), step("none", null, null), step("back", "2026-12-05", "2026-12-01")], TODAY);
    expect(schedule.placed[0]).toMatchObject({ days: 1, left: 0, width: 100, isLate: true });
    expect(schedule.unplaced.map((entry) => entry.id)).toEqual(["none", "back"]);
    expect(schedule.todayAt).toBeNull();
    expect(isBackwards({ start: "2026-12-05", end: "2026-12-01" })).toBe(true);
  });

  test("done work is never late, and a clock change does not lose a day", () => {
    expect(buildSchedule([step("a", "2026-12-01", "2026-12-02", true)], TODAY).placed[0].isLate).toBe(false);
    expect(buildSchedule([step("a", "2026-03-07", "2026-03-09")], TODAY).days).toBe(3);
    expect(buildSchedule([], TODAY).placed).toEqual([]);
  });
});

describe("value uplift", () => {
  test("uses the existing national share on the project's own cost", () => {
    const uplift = projectUplift(project({ type: "bathroom", items: [item("a", 10000, 12000), item("b", null, null)], ownUplift: 99999 }));
    expect(uplift).toMatchObject({ basis: "national", cost: 12000, valueAdded: calculateProjectROI("bathroom", 12000).valueAdded, unpricedCount: 1, source: NATIONAL_ROI_BY_PROJECT.bathroom.source });
  });

  test("states the published share exactly, even on a small cost", () => {
    expect(projectUplift(project({ type: "kitchen_minor", items: [item("a", 600, null)] }))).toMatchObject({ recoupPercent: 96.1 });
  });

  test("falls back to the user's figure, then to not known", () => {
    expect(projectUplift(project({ ownUplift: 4000 }))).toEqual({ basis: "own", valueAdded: 4000 });
    expect(projectUplift(project({ items: [item("a", 10000, null)] }))).toEqual({ basis: "unknown", reason: "needs_figure" });
    expect(projectUplift(project({ type: "bathroom" }))).toEqual({ basis: "unknown", reason: "needs_cost" });
  });
});

describe("starting from saved work", () => {
  const PLAN = { config: SCOPE_PRESETS.complete.config, measurements: { floorAreaSqFt: 120, cabinetRunFt: 18 }, adjustments: DEFAULT_ADJUSTMENTS, targetBudget: 40000 };

  test("nothing is offered when nothing was saved for this home", () => {
    const store = memoryStore();
    writeKitchenPlan(store, null, JSON.stringify(PLAN));
    writePlan(store, null, defaultPlanProjects().map((line) => ({ ...line, isSelected: true })));
    expect(startOptions(store, "home", TODAY)).toEqual([]);
    expect(startOptions(blocked, "home", TODAY)).toEqual([]);
  });

  test("copies the kitchen estimate to the cent, with its source", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "home", JSON.stringify(PLAN));
    const option = kitchenStart(store, "home", TODAY);
    const expected = calculateKitchenEstimate(PLAN.config, PLAN.measurements, PLAN.adjustments).expected.total;
    const copied = projectSpending({ budget: null, items: option?.start.items ?? [] }).estimated;
    expect(copied).toBeCloseTo(expected, 0);
    expect(option?.start).toMatchObject({ room: "kitchen", type: "kitchen_major", budget: 40000, origin: { copiedOn: TODAY } });
    expect(option?.start.origin?.text).toContain("not contractor quotes");
    expect(option?.start.items?.every((entry) => entry.actual === null)).toBe(true);
  });

  test("work the kitchen estimate could not price stays unpriced", () => {
    const store = memoryStore();
    writeKitchenPlan(store, "home", JSON.stringify({ ...PLAN, measurements: { floorAreaSqFt: 120 } }));
    const estimate = calculateKitchenEstimate(PLAN.config, { floorAreaSqFt: 120 }, PLAN.adjustments);
    const unpriced = kitchenStart(store, "home", TODAY)?.start.items?.filter((entry) => entry.estimated === null) ?? [];
    expect(unpriced).toHaveLength(estimate.missing.length);
  });

  test("offers only checked plan lines, and says whose figures they are", () => {
    const store = memoryStore();
    const [minor, major, bathroom, addition] = defaultPlanProjects().map((line) => ({ ...line, isSelected: true }));
    writePlan(store, "home", [minor, { ...major, isSelected: false }, withValueAdded(bathroom, 7000), withCost(addition, 90000)]);
    const [first, second, third, ...rest] = planStarts(store, "home", TODAY);
    expect(rest).toEqual([]);
    expect(first.start).toMatchObject({ type: "kitchen_minor", ownUplift: null });
    expect(first.start.origin?.text).toContain("published national average");
    expect(second.start).toMatchObject({ type: null, ownUplift: 7000, room: "bathroom" });
    expect(third.start.origin?.text).toContain("you entered");
  });
});
