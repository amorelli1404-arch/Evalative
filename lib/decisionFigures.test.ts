import { describe, expect, it } from "vitest";
import { ASSUMPTION_HELP, HELP_MAX_LENGTH, REFINANCE_HELP, RENOVATION_HELP } from "./assumptionHelp";
import { ALL_DECISION_FIGURES, DECISION_FIGURES } from "./decisionFigures";
import { decideRentVsBuy, decideSellVsRent, type DecisionReport } from "./decisions";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { ASSUMPTION_KEYS } from "./scenarioCompare";

const position = (report: DecisionReport) => (report.status === "ok" ? report.options.map((option) => option.endPosition) : null);
/** Each decision on its own reads only some of the figures. */
const HOME = { ...DEFAULT_ASSUMPTIONS, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 2, annualHoa: 600 };

describe("the figures a decision asks for", () => {
  for (const [id, decide] of [["rent_vs_buy", decideRentVsBuy], ["sell_vs_rent", decideSellVsRent]] as const) {
    it(`${id}: exactly the ones that change its answer`, () => {
      const { essential, advanced } = DECISION_FIGURES[id];
      const before = position(decide(HOME));
      const matter = ASSUMPTION_KEYS.filter((key) => JSON.stringify(position(decide({ ...HOME, [key]: HOME[key] + 1 }))) !== JSON.stringify(before));
      expect([...essential, ...advanced].sort()).toEqual([...matter].sort());
    });
  }

  it("asks an owner for the years left on the mortgage, not for its full length", () => {
    const owner = { ...HOME, homeValue: 500_000, downPaymentPercent: 45, monthlyRent: 2300, annualAppreciationPercent: 2.5, vacancyPercent: 0, managementPercent: 0 };
    const answer = (loanTermYears: number) => {
      const report = decideSellVsRent({ ...owner, loanTermYears });
      return report.status === "ok" ? report.recommendedKey : null;
    };
    // The wrong one of the two can turn the answer around.
    expect(answer(30)).not.toBe(answer(15));
    expect(DECISION_FIGURES.sell_vs_rent.labels?.loanTermYears).toBe("Years left on your mortgage");
    expect(ASSUMPTION_HELP.loanTermYears).toMatch(/left/);
  });

  it("asks for each only once, and for six at most to begin with", () => {
    for (const { essential, advanced } of [...Object.values(DECISION_FIGURES), ALL_DECISION_FIGURES]) {
      const keys = [...essential, ...advanced];
      expect(new Set(keys).size).toBe(keys.length);
      expect(essential.length).toBeLessThanOrEqual(6);
    }
  });

  it("asks for every shared figure of the four where they stand side by side", () => {
    const shared = new Set(Object.values(DECISION_FIGURES).flatMap(({ essential, advanced }) => [...essential, ...advanced]));
    expect([...ALL_DECISION_FIGURES.essential, ...ALL_DECISION_FIGURES.advanced].sort()).toEqual([...shared].sort());
  });
});

describe("the explanation under a figure", () => {
  it("exists for every figure, is short and ends like a sentence", () => {
    expect(Object.keys(ASSUMPTION_HELP).sort()).toEqual([...ASSUMPTION_KEYS].sort());
    for (const text of [...Object.values(ASSUMPTION_HELP), ...Object.values(RENOVATION_HELP), ...Object.values(REFINANCE_HELP)]) {
      expect(text.length, text).toBeLessThanOrEqual(HELP_MAX_LENGTH);
      expect(text).toMatch(/\.$/);
      expect(text).not.toContain("\u2014");
    }
  });
});
