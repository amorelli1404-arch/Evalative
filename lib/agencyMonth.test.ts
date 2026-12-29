import { describe, expect, test } from "vitest";
import { monthProfitText } from "../components/dashboard/profit/profitText";
import { agencyMonth, agencyMonthProfit } from "./agencyMonth";
import { parseListings, type Listing } from "./listings";
import { isGivenTo, onTeam, theirsFirst } from "./opportunityDecisions";
import { profitBook, profitReport } from "./profit/agentProfit";
import { agentProfitFixtures as f } from "./profit/fixtures";
import { periodOf } from "./profit/periods";
import { sampleProfit } from "./sampleProfit";
import { SAMPLE_TEAM } from "./sampleTeam";
import type { Valuation } from "./valuations";

const TODAY = "2027-01-15";
const listing = (change: Partial<Listing>): Listing => ({ id: "l", propertyId: "p1", stage: "signed", signedOn: null, presentation: "none", presentationOn: null, ...change }) as Listing;
const approved = (id: string, on: string, propertyId: string | null): Valuation => ({ id, approval: { on, content: { propertyId } } }) as Valuation;

describe("agencyMonth", () => {
  test("counts each month from the dates on the records, across a new year", () => {
    const listings = [
      listing({ signedOn: "2027-01-02" }), listing({ signedOn: "2026-12-31", stage: "closed" }),
      listing({ signedOn: "2027-01-20" }), listing({ signedOn: "2027-01-03", stage: "lead" }), listing({ signedOn: "2026-01-04" }),
    ];
    const { title, beforeName, now, before } = agencyMonth(listings, [approved("v1", "2027-01-05", "p1"), approved("v2", "2026-12-05", "p2")], TODAY);
    expect([title, beforeName]).toEqual(["January 2027", "December"]);
    // Not the day still to come, not a lead, not last January.
    expect(now).toEqual({ approved: 1, presentations: 1, won: 1 });
    expect(before).toEqual({ approved: 1, presentations: 1, won: 1 });
  });

  test("an approved valuation takes the place of the listing's own presentation, and what is left out is said", () => {
    const listings = [
      listing({ presentation: "draft", presentationOn: "2027-01-04" }), listing({ propertyId: "p3", presentation: "ready", presentationOn: "2027-01-06" }),
      listing({ propertyId: "p4", presentation: "ready" }), listing({ stage: "active", signedOn: "2027-12-10" }), listing({ stage: "appointment", signedOn: "2027-01-10" }),
    ];
    const month = agencyMonth(listings, [approved("v1", "2027-01-05", "p1"), approved("v2", "2027-01-05", "p1")], TODAY);
    expect(month.now).toEqual({ approved: 2, presentations: 3, won: 0 });
    expect(month.leftOut).toEqual({ unsignedDay: 3, notSignedYet: 1, futureDay: 1, undatedPresentations: 1 });
  });
});

test("a listing saved before the day was kept opens without one", () => {
  const [saved] = parseListings(JSON.stringify([{ id: "l1", propertyId: "p1", stage: "signed", presentation: "ready", addedAt: "2026-12-01T12:00:00.000Z" }]));
  expect(saved).toMatchObject({ presentation: "ready", presentationOn: null });
});

test("what was given to you comes first, also when it was given by name before you joined", () => {
  const dana = { id: "u1", name: "Dana Cole" };
  const team = [dana, { id: "u2", name: "Sam Lee" }, { id: "u3", name: "Sam Lee" }];
  const items = [{ id: "u2", name: "Sam Lee" }, null, { id: null, name: "dana cole" }, { id: "u1", name: "Old name" }].map((assignee) => ({ assignee: onTeam(assignee, team) }));
  expect(items.slice(2)).toEqual([{ assignee: dana }, { assignee: dana }]);
  expect(theirsFirst(items, "u1")).toEqual([items[2], items[3], items[1], items[0]]);
  // Two people of one name, and somebody who left: nobody is guessed.
  expect(onTeam({ id: null, name: "Sam Lee" }, team)).toEqual({ id: null, name: "Sam Lee" });
  expect(onTeam({ id: "gone", name: "Lee Park" }, team)).toEqual({ id: "gone", name: "Lee Park" });
  expect(isGivenTo(null, "u1") || isGivenTo({ id: null, name: "Dana Cole" }, null)).toBe(false);
});

describe("agencyMonthProfit", () => {
  test("is the figure of the profit page for the month and the one before, on any day of the sample", () => {
    for (const today of ["2027-01-01", "2027-01-15", "2028-02-29", "2026-12-31"]) {
      const records = sampleProfit(today);
      const page = (steps: number) => profitReport(profitBook(records, SAMPLE_TEAM), periodOf("month", today, steps), today).profit;
      const { now, before } = agencyMonthProfit(records, SAMPLE_TEAM, today);
      expect([now.profit, before.profit]).toEqual([page(0), page(-1)]);
      expect([now.deals, now.incomplete, before.deals, before.incomplete], today).toEqual([2, 1, 2, 0]);
      expect(now.profit).toBeGreaterThan(0);
    }
  });

  test("never says $0 for a month without deals, or with only unfinished ones", () => {
    const textOf = (deals: ReturnType<typeof f.deal>[]) => monthProfitText(agencyMonthProfit({ deals, terms: [], costs: [] }, f.team, TODAY).now);
    expect(textOf([])).toBe("No deals");
    expect(textOf([f.deal({ closedOn: "2027-01-04", commission: null })])).toBe("Not known yet");
  });
});
