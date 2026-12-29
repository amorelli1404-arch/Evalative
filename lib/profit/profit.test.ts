import { describe, expect, test } from "vitest";
import { agentProfitFixtures as f } from "./fixtures";
import { profitBook, profitReport } from "./agentProfit";
import { agentKeys, capProgress } from "./dealProfit";
import { periodOf } from "./periods";
import { checkProfitRows, guessProfitMapping } from "./profitImport";
import { newDealDraft, readDealDraft } from "./dealForm";
import type { ProfitRecords } from "./types";

const TODAY = "2026-12-28";
const YEAR = periodOf("year", TODAY);
const reportOf = (records: Partial<ProfitRecords>, period = YEAR) => profitReport(profitBook({ deals: [], terms: [], costs: [], ...records }, f.team), period, TODAY);

describe("what the agency keeps", () => {
  test("a normal split: commission minus agent pay, referral, franchise and deal costs, then the agent's own costs", () => {
    const deal = f.deal({ commission: 1_500_000, referralFee: 100_000, franchiseFee: 60_000, otherCosts: 15_000, splitBase: "after_referral", agents: [f.on(f.amy, { split: 70 })] });
    const report = reportOf({ deals: [deal], costs: [f.cost({ amount: 20_000, startsOn: "2026-11-30", isMonthly: true })] });
    // 70% of 14,000 is 9,800. Two costs fell on Nov 30 and, still to come, Dec 30.
    expect(report.agents).toMatchObject([{ name: "Amy", keeps: 345_000, costs: 20_000, profit: 325_000 }]);
    expect(report.agents[0].deals[0].part.pay).toBe(980_000);
    expect(report).toMatchObject({ keeps: 345_000, profit: 325_000 });
  });

  test("co-agents each have their own split, and their parts add up to the deal to the cent", () => {
    const deal = f.deal({ commission: 1_000_001, referralFee: 0, franchiseFee: 0, otherCosts: 10_001, agents: [f.on(f.amy, { share: 33.333, split: 80 }), f.on(f.ben, { share: 66.667, pay: 400_000 })] });
    const report = reportOf({ deals: [deal] });
    expect(report.deals).toHaveLength(1);
    expect(report.agents.map(({ deals }) => deals.length)).toEqual([1, 1]);
    expect(report.agents.reduce((sum, { keeps }) => sum + keeps, 0)).toBe(report.keeps);
    const [ben, amy] = [report.agents.find(({ name }) => name === "Ben"), report.agents.find(({ name }) => name === "Amy")];
    expect(amy?.deals[0].part).toMatchObject({ commission: 333_330, pay: 266_664 });
    expect(ben?.deals[0].part.pay).toBe(400_000);
    expect(report.keeps).toBe(1_000_001 - 266_664 - 400_000 - 10_001);
  });

  test("the deal that crosses the cap pays the agent the rest, and the next cap year starts again", () => {
    const terms = f.terms({ split: 70, splitBase: "commission", cap: 500_000, capYearStarts: "03-01", capUsed: 100_000, startsOn: "2026-03-01" });
    const deals = [["a", "2026-04-10"], ["b", "2026-05-10"], ["c", "2026-06-10"], ["d", "2027-03-01"]].map(([id, closedOn]) => f.deal({ id, closedOn, commission: 1_000_000 }));
    const { results } = profitBook({ deals, terms: [terms], costs: [] }, f.team);
    const kept = Object.fromEntries(results.map(({ deal, figures }) => [deal.id, [figures?.keeps, figures?.parts[0].cap?.after]]));
    // 1,000 counted before; 3,000 of the first deal; 1,000 of the second reaches 5,000; then nothing.
    expect(kept).toEqual({ a: [300_000, 400_000], b: [100_000, 500_000], c: [0, 500_000], d: [300_000, 300_000] });
    expect(capProgress("amy", [terms], results, "2026-05-01")).toMatchObject({ limit: 500_000, used: 400_000, from: "2026-03-01", unknown: 0 });
  });

  test("a deal with something missing says what and counts nowhere, and later deals of the cap year wait for it", () => {
    const terms = f.terms({ split: 70, splitBase: "commission", cap: 500_000, capYearStarts: "01-01" });
    const early = f.deal({ id: "a", address: "1 Elm St", closedOn: "2026-04-10", commission: null });
    const report = reportOf({ deals: [f.deal({ id: "b", closedOn: "2026-05-10" }), early], terms: [terms] });
    expect(report.incomplete.map(({ deal, missing }) => [deal.id, missing])).toEqual([["b", ["1 Elm St closed earlier in Amy's cap year and is not complete"]], ["a", ["Commission received"]]]);
    expect(report).toMatchObject({ deals: [], keeps: 0 });
    // Without terms or a split nothing is assumed, and neither is what a split is taken from.
    const unknown = reportOf({ deals: [f.deal({}), f.deal({ id: "c", referralFee: 5_000, agents: [f.on(f.amy, { split: 70 })] })] });
    expect(unknown.incomplete.map(({ missing }) => missing)).toEqual(expect.arrayContaining([["The split for Amy"], ["What the split is taken from"]]));
  });

  test("a cap is worked out once: a deal that waits for a cost counts toward it on every page, and a deal before the cap says what it needs", () => {
    const terms = f.terms({ split: 70, splitBase: "commission", cap: 500_000, capYearStarts: "01-01", startsOn: "2026-03-01" });
    const waiting = f.deal({ id: "a", closedOn: "2026-04-10", commission: 2_000_000, otherCosts: null });
    const { results } = profitBook({ deals: [waiting, f.deal({ id: "b", closedOn: "2026-05-10" })], terms: [terms], costs: [] }, f.team);
    expect(results[0].figures?.parts[0]).toMatchObject({ keeps: 0, cap: { before: 500_000 } });
    expect(capProgress("amy", [terms], results, TODAY)).toMatchObject({ used: 500_000, unknown: 0 });
    const paid = f.deal({ id: "c", closedOn: "2026-02-10", referralFee: 200_000, agents: [f.on(f.amy, { pay: 500_000 })] });
    expect(reportOf({ deals: [paid], terms: [terms] }).incomplete[0].missing).toEqual(["What the split is taken from"]);
    expect(reportOf({ deals: [paid] }).incomplete).toEqual([]);
  });

  test("a period holds what closed in it", () => {
    const deals = ["2026-09-30", "2026-10-01", "2026-12-31", "2027-01-01"].map((closedOn, index) => f.deal({ id: String(index), closedOn, agents: [f.on(f.amy, { split: 50 })] }));
    const quarter = periodOf("quarter", TODAY);
    expect([quarter.title, quarter.from, quarter.to, periodOf("quarter", TODAY, -4).title, periodOf("month", TODAY, 1).title]).toEqual(["Q4 2026", "2026-10-01", "2026-12-31", "Q4 2025", "January 2027"]);
    expect(reportOf({ deals }, quarter).deals.map(({ deal }) => deal.id)).toEqual(["2", "1"]);
  });
});

describe("what is typed or imported", () => {
  test("a form keeps a blank amount as not entered, and says what it cannot read", () => {
    const draft = { ...newDealDraft({ address: "12 Oak Ave", closedOn: "2026-12-01", agent: f.amy }), commission: "$15,000.50", referralFee: "0" };
    expect(readDealDraft(draft, TODAY)).toMatchObject({ data: { commission: 1_500_050, referralFee: 0, franchiseFee: null, salePrice: null, splitBase: null, agents: [{ id: "amy", share: 100, split: null, pay: null }] } });
    const second = { ...draft.agents[0], agent: f.ben, share: "40" };
    expect(readDealDraft({ ...draft, commission: "3%", closedOn: "2027-01-01", agents: [{ ...draft.agents[0], share: "50" }, second] }, TODAY)).toMatchObject({ errors: { commission: expect.any(String), closedOn: expect.any(String), agents: expect.stringContaining("90%") } });
    const twice = [{ ...draft.agents[0], share: "50" }, { ...second, agent: { id: null, name: "amy" }, share: "50" }];
    expect(readDealDraft({ ...draft, agents: twice }, TODAY, agentKeys({ deals: [], terms: [], costs: [] }, f.team))).toEqual({ errors: { agent1: expect.stringContaining("already") } });
  });

  test("a file with a second agent is read, and a duplicate or an unclear split is not added", () => {
    const headers = ["Address", "Closing Date", "Agent", "Sale Price", "Commission", "Split", "Referral Fee", "Franchise Fee", "Other Costs", "Second Agent", "Second Agent's Share", "Second Agent's Split"];
    const row = (line: number, ...cells: string[]) => ({ line, cells });
    const table = { headers, rows: [
      row(2, "12 Oak Ave", "11/20/2026", "amy", "$500,000", "15,000", "70%", "0", "0", "0", "Cat Poe", "40", "60"),
      row(3, "9 Elm St", "11/21/2026", "Amy", "", "9,000", "0.7", "0", "0", "0", "", "", ""),
      row(4, "7 Fir Ct", "11/22/2026", "Amy", "", "9,000", "70", "", "0", "0", "", "", ""),
      row(6, "5 Yew Ln", "11/23/2026", "Amy", "", "9,000", "70", "0", "0", "0", "", "50", "70"),
      row(5, "1 Main St", "11/01/2026", "Amy", "", "9,000", "70", "0", "0", "0", "", "", ""),
    ] };
    const rows = checkProfitRows(table, { mapping: guessProfitMapping(headers), team: f.team, entered: [f.deal({ address: "1 Main Street", closedOn: "2026-11-01" })], today: TODAY });
    expect(rows.map(({ status }) => status)).toEqual(["ready", "error", "ready", "error", "duplicate"]);
    expect(rows[0].comparable).toMatchObject({ salePrice: 50_000_000, commission: 1_500_000, agents: [{ id: "amy", share: 60, split: 70 }, { id: null, name: "Cat Poe", share: 40, split: 60 }] });
    expect([rows[2].comparable?.referralFee, rows[2].notes[0]]).toEqual([null, expect.stringContaining("referral fee")]);
  });
});
