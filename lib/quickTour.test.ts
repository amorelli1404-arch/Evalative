import { describe, expect, test } from "vitest";
import { GUIDE_OPTIONS } from "./decisionGuide";
import { decideRefinance, decideRenovateVsSell, decideRentVsBuy, decideSellVsRent, refinanceInputsFrom, renovateVsSellInputsFrom, type DecisionId, type DecisionReady, type DecisionReport } from "./decisions";
import { TOUR_INVITE } from "./firstVisit";
import { SAMPLES } from "./marketingSamples";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { TOUR, TOUR_DECISIONS, TOUR_REPORT_NOTE, TOUR_STEPS, keysIn, leverRange, tourAnswer, tourFigureKind, typedAt } from "./quickTour";

const IDS = TOUR_DECISIONS.map(({ id }) => id);
const words = (text: string) => text.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;

function ready(report: DecisionReport): DecisionReady {
  if (report.status !== "ok") throw new Error(`${report.id} has no answer`);
  return report;
}

/** What the dashboard itself shows for the sample home before anything is changed. */
const DASHBOARD: Record<DecisionId, DecisionReport> = {
  rent_vs_buy: decideRentVsBuy(DEFAULT_ASSUMPTIONS),
  sell_vs_rent: decideSellVsRent(DEFAULT_ASSUMPTIONS),
  renovate_vs_sell: decideRenovateVsSell(renovateVsSellInputsFrom(DEFAULT_ASSUMPTIONS, "kitchen_minor")),
  refinance: decideRefinance(refinanceInputsFrom(DEFAULT_ASSUMPTIONS)),
};

describe("the words of the tour", () => {
  const fixed = [...TOUR_STEPS.flatMap(({ title, text }) => [title, text]), ...TOUR_DECISIONS.map(({ label }) => label), TOUR_REPORT_NOTE];

  test("there are four steps, each with one to three short sentences", () => {
    expect(TOUR_STEPS).toHaveLength(4);
    for (const { title, text } of TOUR_STEPS) {
      expect(words(title), title).toBeLessThanOrEqual(4);
      expect(text.match(/[.?!](\s|$)/g)!.length, title).toBeLessThanOrEqual(3);
      expect(words(text), title).toBeLessThanOrEqual(16);
    }
  });

  test("the whole tour is read in well under the 45 seconds it promises", () => {
    expect(TOUR_INVITE.offer).toContain("45-second");
    expect(words(fixed.join(" "))).toBeLessThanOrEqual(110);
    // With the longest computed reason and the note beside it, at 240 words a minute, a third of the time is left for pressing.
    for (const id of IDS) {
      const all = words([...fixed, TOUR[id].note ?? "", tourAnswer(id, {}).insight!.reason].join(" "));
      expect((all / 240) * 60, id).toBeLessThanOrEqual(38);
    }
  });

  test("they are plain: no long dashes, and the figures of step two are called a sample", () => {
    expect(fixed.join(" ")).not.toMatch(/[\u2013\u2014]|\bAI\b|coming soon|planned/i);
    expect(TOUR_STEPS[1].text).toMatch(/sample/);
  });
});

describe("the answers of the tour", () => {
  test("it offers the dashboard's own four decisions, by the same names", () => {
    expect(IDS).toEqual(["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"]);
    for (const { id, label } of TOUR_DECISIONS) expect(GUIDE_OPTIONS.find((option) => option.choice === id)?.label).toBe(label);
  });

  test.each(IDS)("%s: the answer is the one the sample dashboard opens with", (id) => {
    const { report, insight } = tourAnswer(id, {});
    expect(report).toEqual(DASHBOARD[id]);
    expect(insight?.reason).toMatch(/\$[\d,]+/);
  });

  test("it agrees with the sample answers elsewhere on the homepage", () => {
    for (const id of ["rent_vs_buy", "sell_vs_rent"] as const) {
      expect(`+$${ready(tourAnswer(id, {}).report).advantage.toLocaleString("en-US")}`).toBe(SAMPLES[id].number);
    }
  });

  test.each(IDS)("%s: the fields show the figures the answer was worked out from", (id) => {
    const { valueOf } = tourAnswer(id, {});
    expect(TOUR[id].fields).toHaveLength(4);
    for (const field of TOUR[id].fields) expect(valueOf(field.key), field.key).toBeGreaterThan(0);
  });

  test.each(IDS)("%s: every field changes the answer", (id) => {
    const before = ready(tourAnswer(id, {}).report);
    for (const { key, step } of TOUR[id].fields) {
      const next = tourAnswer(id, {}).valueOf(key) + step;
      const { report, valueOf } = tourAnswer(id, { [key]: next });
      expect(valueOf(key), key).toBe(next);
      expect(ready(report), key).not.toEqual(before);
    }
  });

  test.each(IDS)("%s: the slider can turn the answer around, and the answer is recomputed", (id) => {
    const { lever } = TOUR[id];
    const start = tourAnswer(id, {}).valueOf(lever.key);
    const { min, max } = leverRange(lever, start);
    const answers = [min, start, max].map((value) => ready(tourAnswer(id, { [lever.key]: value }).report).recommendedKey);
    expect(new Set(answers).size).toBe(2);
  });

  test("a rate nobody has offered never makes refinancing look good", () => {
    expect(tourAnswer("refinance", { currentRatePercent: 8 }).valueOf("newRatePercent")).toBe(8);
    expect(ready(tourAnswer("refinance", { currentRatePercent: 8 }).report).recommendedKey).toBe("keep");
  });

  test("a home's value typed for the renovation brings its own loan and running costs", () => {
    expect(tourAnswer("renovate_vs_sell", { homeValue: 600_000 }).valueOf("loanBalance")).toBe(480_000);
  });

  test("without a figure it needs there is no answer, and no reason either", () => {
    const { report, insight } = tourAnswer("rent_vs_buy", { homeValue: 0 });
    expect(report.status).toBe("insufficient_data");
    expect(insight).toBeNull();
  });
});

describe("whose figure it is", () => {
  const kinds = (id: DecisionId, edits = {}) => TOUR[id].fields.map(({ key }) => tourFigureKind(id, key, edits));

  test("until somebody types, everything is the sample's or a published average", () => {
    for (const id of ["rent_vs_buy", "sell_vs_rent", "refinance"] as const) expect(kinds(id), id).toEqual(["sample", "sample", "sample", "sample"]);
    expect(kinds("renovate_vs_sell")).toEqual(["sample", "estimate", "estimate", "estimate"]);
  });

  test("a typed figure is the visitor's own, and only that one", () => {
    expect(kinds("rent_vs_buy", { monthlyRent: 3100 })).toEqual(["sample", "yours", "sample", "sample"]);
    expect(kinds("renovate_vs_sell", { homeValue: 610_000, renovationCost: 40_000 })).toEqual(["yours", "estimate", "yours", "estimate"]);
  });

  test("a new rate that only follows the typed one is never called their own", () => {
    expect(kinds("refinance", { currentRatePercent: 7.25 })).toEqual(["sample", "sample", "yours", "estimate"]);
  });
});

describe("the slider", () => {
  test("starts exactly on the figure, wherever that lies between the steps", () => {
    expect(leverRange({ step: 1000, min: 0, max: 80_000 }, 26_420)).toEqual({ min: 420, max: 79_420 });
    expect(leverRange({ step: 0.1, min: -2, max: 8 }, 4.2)).toEqual({ min: -2, max: 8 });
    expect(leverRange({ step: 0.125, min: 3, max: 9 }, 6.5)).toEqual({ min: 3, max: 9 });
  });

  test("reaches a figure typed beyond its ends", () => {
    expect(leverRange({ step: 1, min: 1, max: 20 }, 35)).toEqual({ min: 1, max: 35 });
    expect(leverRange({ step: 0.125, min: 3, max: 9 }, 2).min).toBe(2);
  });
});

describe("typing the figures in", () => {
  const figures = [425_000, 6.5, 7];

  test("goes key by key, one field after the other", () => {
    expect(keysIn(figures)).toBe(10);
    expect(typedAt(figures, 0)).toEqual([NaN, NaN, NaN]);
    expect(typedAt(figures, 3)).toEqual([425, NaN, NaN]);
    expect(typedAt(figures, 7)).toEqual([425_000, 6, NaN]);
    expect(typedAt(figures, 9)).toEqual([425_000, 6.5, NaN]);
  });

  test("ends on the figures themselves", () => {
    expect(typedAt(figures, 10)).toEqual(figures);
    expect(typedAt(figures, 99)).toEqual(figures);
  });
});
