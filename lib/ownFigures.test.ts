import { describe, expect, it } from "vitest";
import type { AssumptionKey } from "./assumptionStorage";
import { refinanceInputsFrom, renovateVsSellInputsFrom } from "./decisions";
import { REFINANCE_ORIGIN, RENOVATION_ORIGIN, refinanceFigureKind, renovationFigureKind, restsOnOwnFigures, sharedFiguresBehind, type FigureOrigin, type RefinanceField, type RenovationField } from "./ownFigures";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { ASSUMPTION_KEYS, classifyAssumptions } from "./scenarioCompare";

const UNSYNCED = { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null };
const provenanceOf = (edits: Partial<PropertyAssumptions>) => classifyAssumptions({ ...DEFAULT_ASSUMPTIONS, ...edits }, UNSYNCED);
const UNTOUCHED = provenanceOf({});
const REFINANCE_FIELDS = Object.keys(REFINANCE_ORIGIN) as RefinanceField[];
const RENOVATION_FIELDS = Object.keys(RENOVATION_ORIGIN) as RenovationField[];

function listed(origin: FigureOrigin): AssumptionKey[] {
  if (origin === "published") return [];
  return "copyOf" in origin ? [origin.copyOf] : [...origin.workedOutFrom];
}

const HOME = { ...DEFAULT_ASSUMPTIONS, annualHoa: 600 };
/** The shared figures that move the field when they move, by enough to show in whole dollars. */
function followed(startsAt: (a: PropertyAssumptions) => number): AssumptionKey[] {
  return ASSUMPTION_KEYS.filter((key) => startsAt({ ...HOME, [key]: HOME[key] * 1.5 + 1 }) !== startsAt(HOME));
}

describe("what a field starts from", () => {
  it.each(REFINANCE_FIELDS)("refinance %s: names exactly the shared figures it follows", (field) => {
    expect(listed(REFINANCE_ORIGIN[field]).sort()).toEqual(followed((a) => refinanceInputsFrom(a)[field]).sort());
  });

  it.each(RENOVATION_FIELDS)("renovation %s: names exactly the shared figures it follows", (field) => {
    expect(listed(RENOVATION_ORIGIN[field]).sort()).toEqual(followed((a) => renovateVsSellInputsFrom(a, "kitchen_minor")[field]).sort());
  });

  it("copies are copies", () => {
    const a = { ...DEFAULT_ASSUMPTIONS, interestRatePercent: 3.1, loanTermYears: 22, holdingYears: 12 };
    expect(refinanceInputsFrom(a)).toMatchObject({ currentRatePercent: 3.1, remainingYears: 22, yearsPlanned: 12 });
  });
});

describe("the mark on a refinance field", () => {
  const typed = provenanceOf({ homeValue: 610000, interestRatePercent: 3.1, loanTermYears: 22, holdingYears: 12 });

  it("is sample data on the untouched sample home, and an estimate on any other", () => {
    for (const field of REFINANCE_FIELDS) {
      expect(refinanceFigureKind(field, {}, UNTOUCHED, true), field).toBe("sample");
      expect(refinanceFigureKind(field, {}, UNTOUCHED, false), field).toBe("estimate");
    }
  });

  it("stays the reader's own for a figure they typed on another page", () => {
    for (const field of ["currentRatePercent", "remainingYears", "yearsPlanned"] as const) expect(refinanceFigureKind(field, {}, typed, true), field).toBe("yours");
  });

  it("is an estimate for what is worked out from a typed figure, and never calls a rate nobody offered their own", () => {
    for (const field of ["balance", "closingCosts", "newRatePercent"] as const) expect(refinanceFigureKind(field, {}, typed, true), field).toBe("estimate");
  });

  it("follows a figure typed on the page itself", () => {
    expect(refinanceFigureKind("balance", { balance: 120000 }, UNTOUCHED, true)).toBe("yours");
    expect(refinanceFigureKind("closingCosts", { balance: 120000 }, UNTOUCHED, true)).toBe("estimate");
    expect(refinanceFigureKind("newRatePercent", { currentRatePercent: 7.5 }, UNTOUCHED, true)).toBe("estimate");
    expect(refinanceFigureKind("newRatePercent", { currentRatePercent: 7.5, newRatePercent: 6 }, UNTOUCHED, true)).toBe("yours");
  });

  it("names the outside source for a rate that came from one", () => {
    const synced = classifyAssumptions({ ...DEFAULT_ASSUMPTIONS, interestRatePercent: 6.27 }, { ...UNSYNCED, isSynced: true, marketRatePercent: 6.27 });
    expect(refinanceFigureKind("currentRatePercent", {}, synced, false)).toBe("external");
    expect(refinanceFigureKind("newRatePercent", {}, synced, false)).toBe("estimate");
  });
});

describe("the mark on a renovation field", () => {
  it("published averages are estimates on every home", () => {
    for (const field of ["renovationCost", "valueAdded", "monthsOfWork"] as const) {
      for (const isSample of [true, false]) expect(renovationFigureKind(field, {}, UNTOUCHED, isSample), field).toBe("estimate");
    }
  });

  it("what follows from the home is sample data only while nothing of the reader's is in it", () => {
    for (const field of ["monthlyCarryingCost", "loanBalance"] as const) {
      expect(renovationFigureKind(field, {}, UNTOUCHED, true), field).toBe("sample");
      expect(renovationFigureKind(field, {}, provenanceOf({ homeValue: 610000 }), true), field).toBe("estimate");
      expect(renovationFigureKind(field, { [field]: 1 }, UNTOUCHED, true), field).toBe("yours");
    }
  });
});

describe("whether an answer rests on the reader's own figures", () => {
  const NONE = { renovation: {}, refinance: {} };

  it("does not count a figure the decision never reads", () => {
    const rentTyped = provenanceOf({ monthlyRent: 3100 });
    expect(restsOnOwnFigures("rent_vs_buy", rentTyped, NONE)).toBe(true);
    expect(restsOnOwnFigures("refinance", rentTyped, NONE)).toBe(false);
    expect(restsOnOwnFigures("renovate_vs_sell", rentTyped, NONE)).toBe(false);
  });

  it("counts a shared figure that a form works into one of its own", () => {
    expect(restsOnOwnFigures("refinance", provenanceOf({ interestRatePercent: 3.1 }), NONE)).toBe(true);
    expect(restsOnOwnFigures("renovate_vs_sell", provenanceOf({ annualInsurance: 999 }), NONE)).toBe(true);
  });

  it("counts a figure typed on the form, for that decision only", () => {
    const edits = { renovation: {}, refinance: { newTermYears: 15 } };
    expect(restsOnOwnFigures("refinance", UNTOUCHED, edits)).toBe(true);
    expect(restsOnOwnFigures("renovate_vs_sell", UNTOUCHED, edits)).toBe(false);
  });

  it("is false for the untouched sample home", () => {
    for (const id of ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"] as const) expect(restsOnOwnFigures(id, UNTOUCHED, NONE), id).toBe(false);
  });

  it("reads the loan behind a refinance, which its form does not ask for", () => {
    expect([...sharedFiguresBehind("refinance")].sort()).toEqual(["downPaymentPercent", "holdingYears", "homeValue", "interestRatePercent", "loanTermYears"]);
  });
});
