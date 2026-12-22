import { describe, expect, test } from "vitest";
import { summarizeRenovationStakes } from "./renovationStakes";

const project = (type: string, costEstimate: number, valueAdded: number) => ({ type, label: type, costEstimate, valueAdded });

describe("summarizeRenovationStakes", () => {
  test("works out the dollars that do not come back for each project", () => {
    const { rows } = summarizeRenovationStakes([project("bath", 25000, 18000)])!;

    expect(rows[0]).toMatchObject({ type: "bath", notRecovered: 7000, gain: 0 });
  });

  test("reports a gain, and nothing lost, when a project adds more than it costs", () => {
    const { rows } = summarizeRenovationStakes([project("yard", 9000, 9900)])!;

    expect(rows[0]).toMatchObject({ notRecovered: 0, gain: 900 });
  });

  test("orders projects from the least money lost to the most", () => {
    const { rows } = summarizeRenovationStakes([project("addition", 160000, 57000), project("yard", 9000, 9000), project("bath", 25000, 18000)])!;

    expect(rows.map((r) => r.type)).toEqual(["yard", "bath", "addition"]);
  });

  test("names the projects losing the least and the most", () => {
    const summary = summarizeRenovationStakes([project("addition", 160000, 57000), project("yard", 9000, 9000), project("bath", 25000, 18000)])!;

    expect(summary.leastLost.type).toBe("yard");
    expect(summary.mostLost.type).toBe("addition");
    expect(summary.mostLost.notRecovered).toBe(103000);
  });

  test("gives the largest cost, for scaling the bars", () => {
    expect(summarizeRenovationStakes([project("a", 5000, 1000), project("b", 80000, 1000)])!.largestCost).toBe(80000);
  });

  test("leaves out a project with no cost", () => {
    const summary = summarizeRenovationStakes([project("free", 0, 0), project("bath", 25000, 18000)])!;

    expect(summary.rows.map((r) => r.type)).toEqual(["bath"]);
  });

  test("is null when no project has a cost", () => {
    expect(summarizeRenovationStakes([])).toBeNull();
    expect(summarizeRenovationStakes([project("free", 0, 0)])).toBeNull();
  });
});
