import { describe, expect, test } from "vitest";
import { checkRows, guessMapping, readTable, type CsvTable } from "./csvImport";
import { netSheet } from "./netSheet";
import { isSameHome } from "./sameHome";
import { approvalGaps, evidenceOf, valueRange } from "./valuationRange";
import { addValuation, approveValuation, firstApproval, homeFigures, parseValuations, updateValuation, withoutHomeFigures, withComparables, type NewComparable, type Valuation } from "./valuations";

const NOW = new Date("2026-12-27T12:00:00Z");
const TODAY = "2026-12-27";
const sale = (address: string, price: number, extra: Partial<NewComparable> = {}): NewComparable & { id: string } => ({ id: address, address, kind: "sold", price, soldOn: "2026-10-01", sqft: 1900, bedrooms: 3, bathrooms: 2, distanceMiles: 0.4, source: "Test MLS", ...extra });
const start = (): Valuation[] => addValuation([], { property: { address: "18 Test Lane", locality: "Austin, TX", sqft: 1900, bedrooms: 3, bathrooms: 2, yearBuilt: 1998 }, propertyId: null, clientId: null, agent: "" }, "v1", NOW);
const withSales = (...sales: (NewComparable & { id: string })[]): Valuation => updateValuation(start(), "v1", () => ({ hasDataRights: true, comparables: withComparables([], sales) }), NOW)[0];

describe("value range", () => {
  test("two sales give no range; a third gives lowest, median and highest adjusted price, asking prices left out", () => {
    const two = withSales(sale("1 A St", 400_000), sale("2 B St", 430_000), sale("3 C St", 999_000, { kind: "asking", soldOn: null }));
    expect(valueRange(two)).toEqual({ status: "missing", count: 2 });
    expect(evidenceOf(two, TODAY)).toBeNull();

    const three = withSales(sale("1 A St", 400_000), sale("2 B St", 430_000), sale("3 C St", 410_000), sale("4 D St", 999_000, { kind: "asking", soldOn: null }));
    const adjusted = updateValuation([three], "v1", ({ comparables }) => ({ comparables: comparables.map((comp) => (comp.id === "1 A St" ? { ...comp, adjustments: [{ id: "a", amount: 15_000, reason: "No garage" }, { id: "b", amount: 5_000, reason: " " }] } : comp)) }), NOW)[0];
    // The adjustment without a reason is not kept.
    expect(valueRange(adjusted)).toEqual({ status: "ok", range: { low: 410_000, midpoint: 415_000, high: 430_000, count: 3 } });
  });

  test("the weakest rule sets the evidence rating", () => {
    const five = [1, 2, 3, 4, 5].map((n) => sale(`${n} Oak St`, 400_000 + n * 1000));
    expect(evidenceOf(withSales(...five), TODAY)?.level).toBe("strong");
    expect(evidenceOf(withSales(...five.slice(0, 3)), TODAY)?.level).toBe("moderate");
    expect(evidenceOf(withSales(...five.slice(0, 4), sale("5 Oak St", 405_000, { soldOn: null })), TODAY)?.level).toBe("limited");
  });
});

test("a valuation that turns to another home loses the old figures, not the commission or what was approved", () => {
  const [approved] = approveValuation([{ ...withSales(sale("1 A St", 400_000)), prices: { low: null, middle: 420_000, high: null }, recommended: "middle", costs: { mortgagePayoff: 210_000, commissionPercent: 5, closingCosts: null, otherCosts: null } }], "v1", TODAY, NOW);
  expect(homeFigures(approved)).toEqual(["list prices", "mortgage payoff", "1 comparable"]);

  const [moved] = updateValuation([approved], "v1", (current) => ({ ...withoutHomeFigures(current), property: { ...current.property, address: "9 Elm St" } }), NOW);
  expect(homeFigures(moved)).toEqual([]);
  expect(moved).toMatchObject({ hasDataRights: false, recommended: null, approvedOn: null, costs: { mortgagePayoff: null, commissionPercent: 5 }, nextSteps: approved.nextSteps });
  expect(moved.approval?.content.property.address).toBe("18 Test Lane");
});

test("the first approval is kept when the same home is approved again, and starts over with another home", () => {
  const [first] = approveValuation(start(), "v1", "2027-01-10", NOW);
  const approvedAs = (address: string, from = first) => approveValuation(updateValuation([from], "v1", ({ property }) => ({ property: { ...property, address } }), NOW), "v1", "2027-06-01", NOW)[0];
  expect(firstApproval(approvedAs("18 Test Ln"))).toBe("2027-01-10");
  const moved = approvedAs("9 Elm St");
  expect(moved.firstApprovedOn).toBe("2027-06-01");
  // Also for one approved before that day was kept, from its versions.
  expect(firstApproval({ ...moved, firstApprovedOn: undefined })).toBe("2027-06-01");
});

test("an address written another way is the same home; another number, unit, city or ZIP code is not", () => {
  const home = (title: string, locality = "") => ({ title, locality });
  const old = home("18 Test Lane", "Austin, TX 78701");
  expect([home("18 test ln"), home("18 Test Ln", "Austin"), home("18 Test Lane, Austin")].map((other) => isSameHome(old, other))).toEqual([true, true, true]);
  expect([home("19 Test Lane"), home("18 Test Lane Unit 2"), home("18 Test Lane, Lot 5"), home("18 Test Lane", "Dallas, TX"), home("18 Test Lane", "Austin, TX 78702")].map((other) => isSameHome(old, other))).toEqual([false, false, false, false, false]);
});

test("an approval is taken back by a change to the content, and what was approved is kept", () => {
  const ready = updateValuation([withSales(sale("1 A St", 400_000), sale("2 B St", 430_000), sale("3 C St", 410_000))], "v1", () => ({ prices: { low: 400_000, middle: 415_000, high: 430_000 }, recommended: "middle", costs: { mortgagePayoff: 460_000, commissionPercent: 5, closingCosts: 6_000, otherCosts: null } }), NOW);
  expect(approvalGaps(ready[0])).toEqual([]);
  const approved = approveValuation(ready, "v1", TODAY, NOW);
  expect(updateValuation(approved, "v1", () => ({ step: "range" }), NOW)[0].approvedOn).toBe(TODAY);
  const changed = updateValuation(approved, "v1", () => ({ prices: { low: 400_000, middle: 415_000, high: 431_000 } }), NOW);
  expect(changed[0].approvedOn).toBeNull();
  expect(changed[0].approval).toMatchObject({ on: TODAY, content: { prices: { high: 430_000 } } });
  // One approved before the copy was kept stays approved, as it stands.
  const { approval: _copy, recommended: _price, nextSteps: _steps, ...old } = approved[0];
  expect(parseValuations(JSON.stringify([old]))[0]).toMatchObject({ approvedOn: TODAY, recommended: null, nextSteps: [] });
  expect(parseValuations(JSON.stringify(approved))).toEqual(approved);
  const net = netSheet(400_000, ready[0].costs);
  expect(net.status === "ok" && [net.sheet.net, net.sheet.isShortfall]).toEqual([-86_000, true]);
});

test("a CSV with bad and duplicate rows says what is wrong with each", () => {
  const text = [
    "Address,Status,Close Price,List Price,CloseDate,Living Area,Beds",
    '"12 Oak Street, Austin",Closed,"$412,500",420000,8/4/2026,"1,850",3',
    "12 Oak St.,Sold,412500,,2026-08-04,1850,3",
    "40 Elm Ave,Active,,455000,,2010,4",
    "41 Elm Ave,Sold,,455000,,2010,4",
    ",Sold,400000,,,,",
    "43 Elm Ave,Sold,4x0,,,,",
    "44 Elm Ave,Expired,400000,,,,",
    "45 Elm Ave,Sold,400000,,2/30/2026,big,3",
    "18 test ln,Sold,300000,,1/5/2024,1900,3",
    "46 Elm Ave,Sold,400000,,1/5/2027,,",
    "47 Elm Ave,Active Under Contract,,455000,,,",
    "48 Elm Ave,C,400000,,8/4/2026,,",
  ].join("\r\n");
  const table = readTable(text) as CsvTable;
  const rows = checkRows(table, { mapping: guessMapping(table.headers), defaultKind: null, source: "Test MLS", subjectAddress: "18 Test Lane", existing: [], today: TODAY });
  expect(rows.map(({ status }) => status)).toEqual(["ready", "duplicate", "ready", "error", "error", "error", "error", "ready", "duplicate", "error", "error", "error"]);
  expect(rows[0].comparable).toMatchObject({ address: "12 Oak Street, Austin", kind: "sold", price: 412_500, soldOn: "2026-08-04", sqft: 1850, bedrooms: 3 });
  expect(rows[1].notes).toEqual(["Same address as row 2."]);
  expect(rows[2].comparable).toMatchObject({ kind: "asking", price: 455_000, soldOn: null });
  expect(rows[3].notes).toEqual(["No sold price."]);
  expect(rows[7].comparable).toMatchObject({ soldOn: null, sqft: null });
  expect(rows[7].notes).toHaveLength(2);
  expect(rows[10].notes[0]).toContain("under contract");
  expect(rows[11].notes).toEqual(['Status "C" is not known.']);
});
