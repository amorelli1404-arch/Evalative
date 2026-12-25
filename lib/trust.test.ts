import { describe, expect, it } from "vitest";
import { decideRentVsBuy } from "./decisions";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { DEMONSTRATION_CASES, TESTIMONIALS, publishable, type Testimonial } from "./trust";

const GENUINE: Testimonial = {
  quote: "The words as they were written.",
  name: "A Name",
  detail: "Broker, Tampa, Florida",
  source: "professional",
  permittedOn: "2026-12-01",
};

describe("testimonials", () => {
  it("shows one that is complete and permitted", () => {
    expect(publishable([GENUINE])).toEqual([GENUINE]);
  });

  it("holds back one without a day of permission, or without a name", () => {
    expect(publishable([{ ...GENUINE, permittedOn: "" }, { ...GENUINE, permittedOn: "yes" }, { ...GENUINE, name: " " }])).toEqual([]);
  });

  it("lists nothing that could not be shown", () => {
    expect(publishable(TESTIMONIALS)).toHaveLength(TESTIMONIALS.length);
  });
});

describe("example cases", () => {
  it("give the dashboard's own answer for the sample home", () => {
    const report = decideRentVsBuy(DEFAULT_ASSUMPTIONS);
    const [first] = DEMONSTRATION_CASES;

    if (report.status !== "ok") throw new Error("the sample home has every figure this decision needs");
    expect(first.answer).toBe("Buy, if you plan to live here");
    expect(first.difference).toBe(`About $${Math.round(report.advantage).toLocaleString("en-US")} ahead ${report.horizon}`);
  });

  it("each say what the answer depends on", () => {
    expect(DEMONSTRATION_CASES.map((one) => one.id)).toEqual(["rent_vs_buy", "sell_vs_rent"]);
    for (const one of DEMONSTRATION_CASES) expect(one.dependence).toMatch(/set at .+\. .+ would come out ahead\.$/);
  });
});
