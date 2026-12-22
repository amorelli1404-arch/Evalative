import { expect, test } from "vitest";
import { pathRows } from "./pathRows";
import { projectValuePath } from "./valuePath";

const INPUT = { value: 400000, equity: 100000, monthlyCashFlow: 200, growthPercent: 3, interestRatePercent: 6, loanTermYears: 30 };

test("the table holds the same figures as the chart", () => {
  const path = projectValuePath(INPUT);
  const rows = pathRows(path);
  expect(rows.map((row) => row.label)).toEqual(["Today", "Year 1", "Year 3", "Year 5", "Year 10"]);
  expect(rows[0]).toMatchObject({ value: 400000, equity: 100000, cashFlow: 0 });
  expect(rows[4]).toMatchObject({ value: path.value[10], equity: path.equity?.[10], cashFlow: 24000 });
});

test("columns without figures stay empty, and years past the path are left out", () => {
  const rows = pathRows(projectValuePath({ ...INPUT, equity: null, monthlyCashFlow: null }, 3));
  expect(rows.map((row) => row.year)).toEqual([0, 1, 3]);
  expect(rows.every((row) => row.equity === null && row.cashFlow === null)).toBe(true);
});
