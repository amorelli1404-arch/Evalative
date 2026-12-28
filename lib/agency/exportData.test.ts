import { expect, test } from "vitest";
import type { NewRecord } from "../api/agency";
import type { Property } from "../api/client";
import { EMPTY_CLIENT, addClient, assignProperty } from "../clients";
import { parseCsv } from "../csvImport";
import { addLocalProperty } from "../localPortfolio";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { addValuation, changeValuation, withComparables } from "../valuations";
import { agentProfitFixtures } from "../profit/fixtures";
import { zipFiles } from "../zipFile";
import { COMPLETE_FILE, exportFiles, isNothingSaved, type ExportSource } from "./exportData";
import type { RecordKind } from "./sharedKeys";

const NOW = new Date("2026-12-27T15:00:00Z");
const NOTHING: ExportSource = { exportedAt: NOW.toISOString(), agency: null, branding: null, records: [], homes: [], portfolio: null, alerts: [], decisions: [], reports: [], profit: null };
const HOME: Property = {
  id: "h1", address_line1: "100 Test Street", city: "Austin", state: "TX", zip_code: "78701", data_sync_status: "synced", primary_goal: "undecided",
  estimated_mortgage_balance: null, estimated_mortgage_rate: null, living_area_sqft: 1840, bedrooms: 3, bathrooms: 2, year_built: 1996,
};

const records = (kind: RecordKind, items: readonly object[]): NewRecord[] => items.map((item, index) => ({ kind, key: `${kind}-${index}`, data: { ...item } }));

function agencySource(): ExportSource {
  const local = addLocalProperty([], { name: "12 Oak Street", location: "Austin, TX", assumptions: { ...DEFAULT_ASSUMPTIONS, homeValue: DEFAULT_ASSUMPTIONS.homeValue + 1000 } }, NOW, "one");
  const clients = [local[0].id, HOME.id].reduce((list, id) => assignProperty(list, id, "c1"), addClient([], { ...EMPTY_CLIENT, name: "Ann Ortiz", phone: "+1 512 555 0100" }, "c1", NOW));
  const home = { address: "9 Elm Street", kind: "sold" as const, price: 500_000, soldOn: "2026-11-02", sqft: 1800, bedrooms: 3, bathrooms: 2, distanceMiles: 0.4, source: "Test MLS", id: "k1" };
  const valuations = addValuation([], { property: { address: "12 Oak Street", locality: "", sqft: null, bedrooms: null, bathrooms: null, yearBuilt: null }, propertyId: local[0].id, clientId: "c1", agent: "" }, "v1", NOW)
    .map((valuation) => changeValuation(valuation, { comparables: withComparables([], [home]).map((one) => ({ ...one, adjustments: [{ id: "a1", amount: -5000, reason: "Bigger lot" }] })) }, NOW));
  return {
    ...NOTHING,
    agency: {
      agency: { id: "a1", agency_name: "Test Street Realty" },
      team: [{ id: "m1", name: "Test Owner", email: "owner@example.com", role: "owner", joined_at: "2026-12-01T15:00:00Z", is_you: true }],
    },
    records: [...records("client", clients), ...records("property", local), ...records("valuation", valuations)],
    homes: [HOME],
  };
}

/** The rows of one table, each under its column's name. */
function tableOf(source: ExportSource, name: string): Record<string, string>[] {
  const text = exportFiles(source).find((file) => file.name === name)?.text ?? "";
  const [headers, ...rows] = parseCsv(text.replace("\uFEFF", ""));
  return rows.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index]])));
}

test("an agency's tables name what the ids stand for, and leave out what nobody entered", () => {
  const source = agencySource();
  expect(exportFiles(source).map((file) => file.name)).toEqual([COMPLETE_FILE, "clients.csv", "valuations.csv", "valuation-comparables.csv", "properties.csv", "team.csv"]);
  expect(tableOf(source, "clients.csv")[0]).toMatchObject({ Name: "Ann Ortiz", Phone: "'+1 512 555 0100", Properties: "12 Oak Street; 100 Test Street, Austin, TX 78701" });
  expect(tableOf(source, "valuations.csv")[0]).toMatchObject({ Client: "Ann Ortiz", "Square feet": "", "Comparables used": "1" });
  expect(tableOf(source, "valuation-comparables.csv")[0]).toMatchObject({ Price: "500000", "Adjustments total": "-5000", Adjustments: "Bigger lot: -5000" });
  const [typedIn, lookedUp] = tableOf(source, "properties.csv");
  // The rent still has the value every property starts with, so nobody said it.
  expect(typedIn).toMatchObject({ Client: "Ann Ortiz", Value: String(DEFAULT_ASSUMPTIONS.homeValue + 1000), "Monthly rent": "", "Mortgage balance": "" });
  expect(lookedUp).toMatchObject({ "Typed in or looked up": "Looked up", Value: "", "Square feet": "1840" });
  expect(JSON.parse(exportFiles(source)[0].text)).toEqual(JSON.parse(JSON.stringify(source)));
});

test("an owner's download has the deals behind agent profit: unknown amounts empty, a deal's own amounts once", () => {
  const { amy, ben, on, deal } = agentProfitFixtures;
  const deals = [deal({ id: "d1", agents: [on(amy, { share: 60, split: 70 }), on(ben, { share: 40, pay: 100_000 })] }), deal({ id: "d2", closedOn: "2026-10-01", commission: null })];
  const rows = tableOf({ ...NOTHING, profit: { deals, terms: [], costs: [] } }, "agent-profit-deals.csv");
  expect(rows.map((row) => [row["Deal ID"], row.Agent, row["Commission received"], row["Agent pay"], row["Agency keeps"]])).toEqual([["d1", "Amy", "10000", "4200", "1800"], ["d1", "Ben", "", "1000", "3000"], ["d2", "Amy", "", "", ""]]);
  expect(rows[2].Missing).toContain("Commission received");
});

test("a browser's work has only the tables it has something for", () => {
  const source: ExportSource = { ...NOTHING, records: records("task", [{ id: "t1", text: "Call back", dueOn: null, propertyId: null, isDone: false }]) };
  expect(exportFiles(source).map((file) => file.name)).toEqual([COMPLETE_FILE, "tasks.csv"]);
  expect(tableOf(source, "tasks.csv")).toEqual([{ "Task ID": "t1", Task: "Call back", Due: "", Done: "no", "Property ID": "", Property: "" }]);
  expect([isNothingSaved(source), isNothingSaved(NOTHING)]).toEqual([false, true]);
});

/** Reads a ZIP file the way an unzip program does: from its end, through the directory, to each file. */
function unzip(bytes: Uint8Array): { name: string; text: string }[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const textAt = (start: number, length: number) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes.subarray(start, start + length));
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  let line = view.getUint32(end + 16, true);
  return Array.from({ length: view.getUint16(end + 10, true) }, () => {
    expect(view.getUint32(line, true)).toBe(0x02014b50);
    const [size, nameLength, start] = [view.getUint32(line + 24, true), view.getUint16(line + 28, true), view.getUint32(line + 42, true)];
    const name = textAt(line + 46, nameLength);
    expect(view.getUint32(start, true)).toBe(0x04034b50);
    expect(textAt(start + 30, nameLength)).toBe(name);
    line += 46 + nameLength;
    return { name, text: textAt(start + 30 + nameLength, size) };
  });
}

test("the ZIP file gives every file back as it went in", async () => {
  const files = [...exportFiles(agencySource()), { name: "zoë.txt", text: "Zoë\n" }];
  const unzipped = unzip(new Uint8Array(await zipFiles(files, NOW).arrayBuffer()));
  expect(unzipped).toEqual(files);
});
