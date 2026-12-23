import { describe, expect, it } from "vitest";
import {
  MAX_YEARS,
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  renovateVsSellInputsFrom,
  type DecisionReport,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "./decisions";
import { refinanceInsight, renovateVsSellInsight, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "./decisionInsight";
import { DEFAULT_ASSUMPTIONS, PROJECT_TYPES, type PropertyAssumptions } from "./premiumTypes";

// What an answer says about the figure it depends on, held against the decision itself on a few hundred homes:
// a figure that is said to change the answer does, and "the answer stays the same" is said only when nothing changes it.

/** One figure a sentence can name: how to change it, and how far the insight looks. */
interface Move<Inputs> {
  write: (inputs: Inputs, value: number) => Inputs;
  range: (inputs: Inputs) => readonly [number, number];
  isWhole?: boolean;
}
type Moves<Inputs> = Record<string, Move<Inputs>>;

const YEARS: Move<PropertyAssumptions> = { write: (a, v) => ({ ...a, holdingYears: v }), range: () => [1, MAX_YEARS], isWhole: true };
const MARKET: Moves<PropertyAssumptions> = {
  "Home price growth": { write: (a, v) => ({ ...a, annualAppreciationPercent: v }), range: () => [-5, 10] },
  "The monthly rent": { write: (a, v) => ({ ...a, monthlyRent: v }), range: (a) => [a.monthlyRent * 0.4, a.monthlyRent * 2] },
  "Your loan's interest rate": { write: (a, v) => ({ ...a, interestRatePercent: v }), range: () => [2, 12] },
  "How long you keep the home": YEARS,
  "The home's price": { write: (a, v) => ({ ...a, homeValue: v }), range: (a) => [a.homeValue * 0.6, a.homeValue * 1.6] },
  "Yearly upkeep": { write: (a, v) => ({ ...a, annualMaintenancePercent: v }), range: () => [0, 5] },
};
const { "The home's price": VALUE, ...SHARED } = MARKET;
const RENTAL: Moves<PropertyAssumptions> = {
  ...SHARED,
  "The home's value today": VALUE,
  "Empty months": { write: (a, v) => ({ ...a, vacancyPercent: v }), range: () => [0, 50] },
};
const RENOVATION: Moves<RenovateVsSellInputs> = {
  "The value the work adds": { write: (i, v) => ({ ...i, valueAdded: v }), range: (i) => [0, Math.max(i.valueAdded, 1000) * 5] },
  "The cost of the work": { write: (i, v) => ({ ...i, renovationCost: v }), range: (i) => [i.renovationCost * 0.1, i.renovationCost * 3] },
  "How long the work takes": { write: (i, v) => ({ ...i, monthsOfWork: v }), range: () => [0, 24], isWhole: true },
};
const REFINANCING: Moves<RefinanceInputs> = {
  "The new loan's rate": { write: (i, v) => ({ ...i, newRatePercent: v }), range: () => [1, 12] },
  "How long you keep the loan": { write: (i, v) => ({ ...i, yearsPlanned: v }), range: () => [1, MAX_YEARS], isWhole: true },
  "The refinancing fees": { write: (i, v) => ({ ...i, closingCosts: v }), range: (i) => [0, Math.max(i.closingCosts, 1000) * 4] },
};

/** The option a sentence names, by the key the decision gives it. */
const KEY_OF: Record<string, string> = {
  renting: "rent",
  buying: "buy",
  "selling now": "sell",
  "renting it out": "rent_out",
  "selling as-is": "sell_as_is",
  "renovating first": "renovate",
  "keeping your mortgage": "keep",
  refinancing: "refinance",
};

const TURN = /^(?:(?:Below|Above) about|At) \$?(-?[\d.,]*\d).*, (.+) would come out ahead\.$/;
const AT_THE_EDGE = /^That is almost exactly where the answer changes to (.+)\.$/;
const STAYS = /^The answer stays the same anywhere from .+ to .+\.$/;
const GRID_STEPS = 24;

function answerOf(report: DecisionReport): { key: string; advantage: number } {
  if (report.status !== "ok") throw new Error(`${report.id} has no answer: ${report.missing.join(", ")}`);
  return { key: report.recommendedKey, advantage: report.advantage };
}

/** Every value of a figure worth trying: each whole one, or a grid. */
function valuesOf([low, high]: readonly [number, number], isWhole = false): number[] {
  if (isWhole) return Array.from({ length: Math.floor(high) - Math.ceil(low) + 1 }, (_, i) => Math.ceil(low) + i);
  return Array.from({ length: GRID_STEPS + 1 }, (_, i) => low + ((high - low) * i) / GRID_STEPS);
}

function check<Inputs>(inputs: Inputs, decide: (inputs: Inputs) => DecisionReport, insight: DecisionInsight, moves: Moves<Inputs>): "turns" | "edge" | "stays" {
  const now = answerOf(decide(inputs));
  const about = `${insight.assumption}, set at ${insight.entered}. ${insight.dependence} ${JSON.stringify(inputs)}`;
  const move = moves[insight.assumption];
  expect(move, about).toBeDefined();
  const turn = insight.dependence.match(TURN);
  if (turn) {
    const there = answerOf(decide(move.write(inputs, Number(turn[1].replace(/,/g, "")))));
    // A dead heat at the figure itself is the turning point too.
    if (there.advantage > 0) expect(there.key, about).toBe(KEY_OF[turn[2]]);
    expect(KEY_OF[turn[2]], about).not.toBe(now.key);
    expect(insight.canFlip, about).toBe(true);
    return "turns";
  }
  const edge = insight.dependence.match(AT_THE_EDGE);
  if (edge) {
    expect(KEY_OF[edge[1]], about).not.toBe(now.key);
    expect(insight.canFlip, about).toBe(true);
    return "edge";
  }
  expect(insight.dependence).toMatch(STAYS);
  expect(insight.canFlip, about).toBe(false);
  for (const [name, { write, range, isWhole }] of Object.entries(moves)) {
    for (const value of valuesOf(range(inputs), isWhole)) {
      const there = answerOf(decide(write(inputs, value)));
      if (there.advantage > 0) expect(there.key, `${name} at ${value}: ${about}`).toBe(now.key);
    }
  }
  return "stays";
}

/** The same homes on every run (mulberry32). */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function homes(count: number, seed: number): PropertyAssumptions[] {
  const random = randomFrom(seed);
  const pick = (low: number, high: number, step: number) => Math.round((low + random() * (high - low)) / step) * step;
  return Array.from({ length: count }, () => ({
    ...DEFAULT_ASSUMPTIONS,
    homeValue: pick(120_000, 1_400_000, 5000),
    monthlyRent: pick(900, 6500, 25),
    interestRatePercent: pick(2, 9, 0.125),
    loanTermYears: pick(8, 30, 1),
    downPaymentPercent: pick(0, 100, 5),
    annualMaintenancePercent: pick(0.5, 2.5, 0.25),
    annualAppreciationPercent: pick(-1, 7, 0.1),
    holdingYears: pick(1, 25, 0.5),
    vacancyPercent: pick(0, 12, 1),
    managementPercent: pick(0, 10, 1),
    closingCostPercent: pick(0, 5, 0.5),
  }));
}

const HOMES = homes(250, 20261223);

describe("what is said about the figure an answer depends on is true", () => {
  it("rent or buy, and sell or rent out", () => {
    const seen = HOMES.flatMap((home) => [
      check(home, decideRentVsBuy, rentVsBuyInsight(home), MARKET),
      check(home, decideSellVsRent, sellVsRentInsight(home), RENTAL),
    ]);
    expect(new Set(seen)).toContain("turns");
    expect(new Set(seen)).toContain("stays");
  });

  it("renovate or sell as-is", () => {
    const random = randomFrom(7);
    const seen = HOMES.map((home, i) => {
      const start = renovateVsSellInputsFrom(home, PROJECT_TYPES[i % PROJECT_TYPES.length], Math.round(random() * 24) / 2);
      const inputs = { ...start, valueAdded: Math.round(start.valueAdded * (0.6 + random() * 1.4)) };
      return check(inputs, decideRenovateVsSell, renovateVsSellInsight(inputs), RENOVATION);
    });
    expect(new Set(seen)).toContain("turns");
  });

  it("refinance or keep the mortgage", () => {
    const random = randomFrom(11);
    const seen = HOMES.filter((home) => home.downPaymentPercent < 100).map((home) => {
      const start = refinanceInputsFrom(home);
      const inputs = { ...start, newRatePercent: Math.max(1, Math.round((start.currentRatePercent - 2 + random() * 3) * 8) / 8), newTermYears: random() < 0.5 ? 15 : 30 };
      return check(inputs, decideRefinance, refinanceInsight(inputs), REFINANCING);
    });
    expect(new Set(seen)).toContain("turns");
  });

  it("half a year or half a month entered: the whole one that is named has the other answer", () => {
    const stays = [0.5, 1.5, 2.5, 3.5, 4.5];
    const rents = Array.from({ length: 20 }, (_, i) => 2000 + i * 100);
    for (const holdingYears of stays) {
      for (const monthlyRent of rents) {
        const home = { ...DEFAULT_ASSUMPTIONS, holdingYears, monthlyRent };
        check(home, decideRentVsBuy, rentVsBuyInsight(home), MARKET);
      }
    }
    const kitchen = renovateVsSellInputsFrom(DEFAULT_ASSUMPTIONS, "kitchen_minor", 5.5);
    for (const valueAdded of [30_241, 31_616, 40_000, 52_000]) {
      const inputs = { ...kitchen, valueAdded };
      check(inputs, decideRenovateVsSell, renovateVsSellInsight(inputs), RENOVATION);
    }
  });
});
