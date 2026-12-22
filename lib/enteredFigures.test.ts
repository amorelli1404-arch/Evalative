import { expect, test } from "vitest";
import { confirmFigures, enteredFigures, isFigureEntered, notesWhenSaved, readConfirmedFigures } from "./enteredFigures";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";

function memoryStore() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

test("each figure is judged on its own", () => {
  expect(enteredFigures({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 1800 })).toEqual({ price: false, rent: true, loan: false, area: false });
  expect(enteredFigures({ ...DEFAULT_ASSUMPTIONS, interestRatePercent: 7 }).loan).toBe(false);
  expect(enteredFigures(DEFAULT_ASSUMPTIONS, ["homeValue", "downPaymentPercent"])).toEqual({ price: true, rent: false, loan: true, area: false });
  expect(isFigureEntered("homeValue", null, ["homeValue"])).toBe(false);
});

test("notes are kept per home, changed one by one, and forgotten again", () => {
  const store = memoryStore();
  expect(confirmFigures(store, "local-a", { homeValue: true, monthlyRent: true })).toBe(true);
  confirmFigures(store, "local-a", { homeValue: false });
  expect(readConfirmedFigures(store, "local-a")).toEqual(["monthlyRent"]);
  expect(readConfirmedFigures(store, "local-b")).toEqual([]);
});

test("damaged and blocked storage confirm nothing", () => {
  expect(readConfirmedFigures({ getItem: () => "{" }, "a")).toEqual([]);
  expect(readConfirmedFigures({ getItem: () => '["other",1]' }, "a")).toEqual([]);
  expect(confirmFigures({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "a", { homeValue: true })).toBe(false);
});

test("a saved starting figure is noted when it was typed, or already noted at that value, never after a reset", () => {
  const never = () => false;
  const own = { figures: DEFAULT_ASSUMPTIONS, confirmed: ["homeValue"] as const };
  expect(notesWhenSaved(DEFAULT_ASSUMPTIONS, null, never)).toEqual({ homeValue: false, monthlyRent: false, downPaymentPercent: false, livingAreaSqft: false });
  expect(notesWhenSaved(DEFAULT_ASSUMPTIONS, null, (key) => key === "monthlyRent").monthlyRent).toBe(true);
  expect(notesWhenSaved(DEFAULT_ASSUMPTIONS, own, never).homeValue).toBe(true);
  expect(notesWhenSaved(DEFAULT_ASSUMPTIONS, own, never, true).homeValue).toBe(false);
  // Noted at 425,000, saved as 510,000, then put back by something other than typing.
  expect(notesWhenSaved(DEFAULT_ASSUMPTIONS, { ...own, figures: { ...DEFAULT_ASSUMPTIONS, homeValue: 510000 } }, never).homeValue).toBe(false);
  expect(notesWhenSaved({ ...DEFAULT_ASSUMPTIONS, homeValue: 510000 }, own, () => true).homeValue).toBe(false);
});
