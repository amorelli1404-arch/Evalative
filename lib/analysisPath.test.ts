import { describe, expect, test } from "vitest";
import {
  ANALYSIS_PATH,
  VIEW_PATH,
  isStepEntryView,
  nextPathStep,
  nextViewStep,
  pathPosition,
  pathProgress,
  stepOfView,
  viewPathPosition,
  viewPathProgress,
  visitedStepKeys,
} from "./analysisPath";
import { WORKSPACE_SECTIONS, resolveView, sectionOfView, viewOf } from "./workspaceNav";

describe("ANALYSIS_PATH", () => {
  test("runs from valuation to reports with no section repeated", () => {
    const keys = ANALYSIS_PATH.map((step) => step.sectionKey);

    expect(keys[0]).toBe("valuation");
    expect(keys.at(-1)).toBe("reports");
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("nextPathStep", () => {
  test("starts the path from the overview", () => {
    expect(nextPathStep("overview")?.sectionKey).toBe("valuation");
  });

  test("moves to the following section along the path", () => {
    expect(nextPathStep("valuation")?.sectionKey).toBe("market");
    expect(nextPathStep("scenarios")?.sectionKey).toBe("reports");
  });

  test("has nothing after the last step", () => {
    expect(nextPathStep("reports")).toBeNull();
  });

  test("has nothing for a section that is not on the path", () => {
    expect(nextPathStep("compare")).toBeNull();
    expect(nextPathStep("nonsense")).toBeNull();
  });
});

describe("pathPosition", () => {
  test("is the 1-based place of a section on the path", () => {
    expect(pathPosition("valuation")).toBe(1);
    expect(pathPosition("reports")).toBe(ANALYSIS_PATH.length);
  });

  test("is null off the path", () => {
    expect(pathPosition("overview")).toBeNull();
    expect(pathPosition("compare")).toBeNull();
  });
});

describe("pathProgress", () => {
  test("counts nothing reviewed and points at the first step to begin with", () => {
    const progress = pathProgress([]);

    expect(progress).toMatchObject({ reviewed: 0, total: ANALYSIS_PATH.length });
    expect(progress.next?.sectionKey).toBe("valuation");
  });

  test("counts only path sections, each once, whatever order they were opened in", () => {
    const progress = pathProgress(["overview", "rental", "valuation", "rental", "compare"]);

    expect(progress.reviewed).toBe(2);
    // Market is the earliest step not yet opened, even though Rental (later) was.
    expect(progress.next?.sectionKey).toBe("market");
  });

  test("has no next step once every section has been opened", () => {
    const progress = pathProgress(ANALYSIS_PATH.map((step) => step.sectionKey));

    expect(progress.reviewed).toBe(progress.total);
    expect(progress.next).toBeNull();
  });
});

describe("VIEW_PATH", () => {
  test("uses exactly the step keys of ANALYSIS_PATH, each once", () => {
    const viewKeys = VIEW_PATH.map((step) => step.stepKey);
    const sectionKeys = ANALYSIS_PATH.map((step) => step.sectionKey);

    expect(viewKeys.slice().sort()).toEqual(sectionKeys.slice().sort());
    expect(new Set(viewKeys).size).toBe(viewKeys.length);
  });

  test("moves forward through the five sections without doubling back", () => {
    const sectionOrder = WORKSPACE_SECTIONS.map((section) => section.key as string);
    const positions = VIEW_PATH.map((step) => sectionOrder.indexOf(sectionOfView(step.tab)?.key ?? ""));

    expect(positions).toEqual(positions.slice().sort((a, b) => a - b));
    expect(positions.every((position) => position > 0)).toBe(true);
  });

  test("opens every step on one of its own views, all of them real views", () => {
    VIEW_PATH.forEach((step) => {
      expect(step.views).toContain(step.tab);
      step.views.forEach((view) => expect(resolveView(view)).toEqual({ view, anchor: null }));
    });
  });

  test("claims no view for two steps", () => {
    const views = VIEW_PATH.flatMap((step) => step.views.slice());

    expect(new Set(views).size).toBe(views.length);
  });

  test("covers every workspace view except the overview, the property list and the comparison", () => {
    const onPath = VIEW_PATH.flatMap((step) => step.views.slice() as string[]);
    const offPath = WORKSPACE_SECTIONS.flatMap((section) => section.views.map((view) => view.key as string)).filter(
      (key) => onPath.indexOf(key) === -1,
    );

    expect(offPath.sort()).toEqual(["compare", "overview", "properties"]);
  });

  test("never opens a step on a Max-only view", () => {
    VIEW_PATH.forEach((step) => expect(viewOf(step.tab)?.maxOnly).toBeFalsy());
  });
});

describe("stepOfView", () => {
  test("maps a secondary view to the step it belongs to", () => {
    expect(stepOfView("cma")?.stepKey).toBe("valuation");
    expect(stepOfView("kitchen")?.stepKey).toBe("renovation");
    expect(stepOfView("alerts")?.stepKey).toBe("reports");
  });

  test("follows an alias to its merged view's step", () => {
    expect(stepOfView("metrics")?.stepKey).toBe("investment");
    expect(stepOfView("dynamic_renovation")?.stepKey).toBe("renovation");
    expect(stepOfView("scenario")?.stepKey).toBe("scenarios");
  });

  test("is null for views that are not part of a step and for unknown keys", () => {
    expect(stepOfView("overview")).toBeNull();
    expect(stepOfView("properties")).toBeNull();
    expect(stepOfView("portfolio")).toBeNull();
    expect(stepOfView("compare")).toBeNull();
    expect(stepOfView("investment")).toBeNull();
    expect(stepOfView("")).toBeNull();
  });
});

describe("nextViewStep", () => {
  test("starts the path from the overview", () => {
    expect(nextViewStep("overview")?.tab).toBe("valuation");
  });

  test("moves to the following step from any view of a step", () => {
    expect(nextViewStep("valuation")?.stepKey).toBe("investment");
    expect(nextViewStep("cma")?.stepKey).toBe("investment");
    expect(nextViewStep("rental")?.tab).toBe("market_intelligence");
    expect(nextViewStep("neighborhood")?.tab).toBe("renovation");
    expect(nextViewStep("capital_decision")?.tab).toBe("export");
  });

  test("has nothing after the last step", () => {
    expect(nextViewStep("export")).toBeNull();
    expect(nextViewStep("alerts")).toBeNull();
  });

  test("has nothing for a view off the path", () => {
    expect(nextViewStep("properties")).toBeNull();
    expect(nextViewStep("compare")).toBeNull();
    expect(nextViewStep("nonsense")).toBeNull();
  });
});

describe("viewPathPosition", () => {
  test("is the 1-based place of the view's step", () => {
    expect(viewPathPosition("valuation")).toBe(1);
    expect(viewPathPosition("cma")).toBe(1);
    expect(viewPathPosition("financial")).toBe(2);
    expect(viewPathPosition("alerts")).toBe(VIEW_PATH.length);
  });

  test("is null off the path", () => {
    expect(viewPathPosition("overview")).toBeNull();
    expect(viewPathPosition("compare")).toBeNull();
  });
});

describe("isStepEntryView", () => {
  test("is true only for the view a step opens on", () => {
    expect(isStepEntryView("valuation")).toBe(true);
    expect(isStepEntryView("simulator")).toBe(true);
    expect(isStepEntryView("cma")).toBe(false);
    expect(isStepEntryView("overview")).toBe(false);
    expect(isStepEntryView("metrics")).toBe(false);
  });
});

describe("visitedStepKeys", () => {
  test("lists opened steps once each in path order, whatever was opened and in what order", () => {
    const keys = visitedStepKeys(["alerts", "overview", "cma", "valuation", "metrics", "compare", "nonsense"]);

    expect(keys).toEqual(["valuation", "investment", "reports"]);
  });

  test("is empty when nothing on the path has been opened", () => {
    expect(visitedStepKeys([])).toEqual([]);
    expect(visitedStepKeys(["overview", "properties"])).toEqual([]);
  });
});

describe("viewPathProgress", () => {
  test("counts nothing reviewed and points at the first step to begin with", () => {
    const progress = viewPathProgress([]);

    expect(progress).toMatchObject({ reviewed: 0, total: VIEW_PATH.length });
    expect(progress.next?.stepKey).toBe("valuation");
  });

  test("counts a step once however many of its views were opened", () => {
    const progress = viewPathProgress(["valuation", "cma", "valuation"]);

    expect(progress.reviewed).toBe(1);
    expect(progress.next?.stepKey).toBe("investment");
  });

  test("points at the earliest unopened step even when a later one was opened", () => {
    const progress = viewPathProgress(["overview", "rental", "valuation", "compare"]);

    expect(progress.reviewed).toBe(2);
    expect(progress.next?.stepKey).toBe("investment");
  });

  test("can reach every step, so progress is never capped below the total", () => {
    const progress = viewPathProgress(VIEW_PATH.map((step) => step.tab));

    expect(progress.reviewed).toBe(progress.total);
    expect(progress.next).toBeNull();
  });

  test("does not change the array it is given", () => {
    const visited = Object.freeze(["rental", "cma"]);

    expect(() => viewPathProgress(visited)).not.toThrow();
  });
});
