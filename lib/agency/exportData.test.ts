import { expect, test } from "vitest";
import type { DecidedOpportunity } from "../agencyOpportunities";
import type { NewRecord } from "../api/agency";
import type { Property } from "../api/client";
import type { Lead } from "../api/leads";
import { EMPTY_CLIENT, addClient, assignProperty } from "../clients";
import { parseCsv } from "../csvImport";
import { EMPTY_LISTING, addListing, type Listing } from "../listings";
import { addLocalProperty } from "../localPortfolio";
import { DECISIONS_NAME, decide } from "../opportunityDecisions";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { addValuation, changeValuation, withComparables } from "../valuations";
import { agentProfitFixtures } from "../profit/fixtures";
import { zipFiles } from "../zipFile";
import { COMPLETE_FILE, exportFiles, isNothingSaved, pageFile, type ExportSource } from "./exportData";
import type { RecordKind } from "./sharedKeys";

const NOW = new Date("2026-12-27T15:00:00Z");
const NOTHING: ExportSource = { exportedAt: NOW.toISOString(), agency: null, branding: null, records: [], homes: [], portfolio: null, alerts: [], decisions: [], reports: [], profit: null, leads: null, people: null };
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
      team: [{ id: "m1", name: "Test Owner", email: "owner@example.com", role: "owner", joined_at: "2026-12-01T15:00:00Z", is_you: true, is_manager: false }],
      teams: [],
    },
    people: {},
    records: [...records("client", clients), ...records("property", local), ...records("valuation", valuations)],
    homes: [HOME],
  };
}

/** The rows of one table, each under its column's name. */
function tableOf(source: ExportSource, name: string, current: readonly DecidedOpportunity[] = []): Record<string, string>[] {
  const text = exportFiles(source, current).find((file) => file.name === name)?.text ?? "";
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

test("leads: what a stranger wrote is text and never a formula, and links are named", () => {
  const base = agencySource();
  const listings = addListing([], { ...EMPTY_LISTING, propertyId: HOME.id, clientId: "c1" }, "listing 1", NOW);
  const lead: Lead = {
    id: "w1", name: "=HYPERLINK(\"http://example.com\")", email: "sam@example.com", phone: "+1 512 555 0111", property_address: "@SUM(A1)", zip: "78701", source: "form", status: "answered",
    created_at: "2026-12-20T15:00:00Z", due_at: null, waiting_seconds: null, holder: { id: "m1", name: "Test Owner" }, held_by: [], contacts: [], answered_at: "2026-12-20T16:00:00Z", answered_how: "call", answered_by: { id: "m1", name: "Test Owner" },
    messages: [{ received_at: "2026-12-21T15:00:00Z", message: "\n=1+1", property_address: null, page_url: null }, { received_at: "2026-12-20T15:00:00Z", message: "Older", property_address: null, page_url: null }],
    client_key: "c1", listing_key: "listing%201", reply_status: "sent", is_yours: true, can_take: false, can_assign: true, version: 1,
  };
  const source: ExportSource = { ...base, records: [...base.records, ...records("listing", listings)], leads: [lead, { ...lead, id: "w2", status: "waiting", holder: null, answered_at: null, answered_how: null, answered_by: null, client_key: "gone", listing_key: null }] };
  const [first, second] = tableOf(source, "leads.csv");
  expect(first).toMatchObject({ Received: lead.created_at, Name: `'${lead.name}`, Phone: "'+1 512 555 0111", "Property address": "'@SUM(A1)", Source: "Website form", Status: "Answered", With: "Test Owner", "Answered how": "Call", "Latest message": "'\n=1+1", Client: "Ann Ortiz", Listing: "100 Test Street, Austin, TX 78701" });
  expect(second).toMatchObject({ Status: "Waiting for an answer", With: "", "Answered on": "", "Answered how": "", "Answered by": "", Client: "", Listing: "" });
  expect(pageFile({ ...source, leads: null }, "leads")).toBeNull();
});

test("opportunities: the open list with its evidence, then what was decided about ones that are gone; a page's file is the one in the full export", () => {
  const open: DecidedOpportunity = {
    id: "past:c1", kind: "past", property: "12 Oak Street", client: "Ann Ortiz", reason: "Purchase anniversary.", evidence: "Bought on Dec 27, 2024.", source: "Your past deals", asOf: "2024-12-27", nextStep: "Call your client.",
    target: { kind: "client", id: "c1" }, since: "2026-12-20", evidenceKey: "a", assignee: { id: "m1", name: "Test Owner" }, isSaved: false, isDismissed: false, isDone: false, doneOn: null,
  };
  // One from before a client had one reminder, one for a listing in a file that is gone, and one for a client who was deleted.
  const decisions = ["past:c1:h1", "ended:9 elm", "past:deleted"].reduce((list, id) => decide(list, { id, title: "Title" }, { isSaved: true }, "2026-12-01"), decide([], { id: "past:c1", title: "Title" }, { assignee: open.assignee }, "2026-12-26"));
  const base = agencySource();
  const source: ExportSource = { ...base, records: [...base.records, ...decisions.map((data, index): NewRecord => ({ kind: "report", key: `${DECISIONS_NAME}~${index}`, data: { ...data } }))] };
  const rows = tableOf(source, "opportunities.csv", [open]);
  expect(rows.map((row) => [row["Opportunity ID"], row.Status, row["Assigned to"], row.Changed])).toEqual([["past:c1", "Open", "Test Owner", "2026-12-26"], ["ended:9 elm", "No longer listed", "", "2026-12-01"]]);
  expect(rows[0]).toMatchObject({ Opportunity: "Contact a past client", Client: "Ann Ortiz", Evidence: open.evidence, "As of": "2024-12-27", "Next step": open.nextStep });
  const files = exportFiles(source, [open]);
  for (const page of ["clients", "valuations", "opportunities"] as const) expect(files).toContainEqual(pageFile(source, page, [open]));
});

test("an agency's files say who looks after what and their team, last; nobody, unsaved and gone stay empty", () => {
  const base = agencySource();
  const [owner] = base.agency?.team ?? [];
  // Two people of one name are told apart, as they are on screen.
  const team = [owner, { ...owner, id: "m2", name: "Ann Lee", email: "ann1@example.com", role: "agent" as const, team_id: "t1", is_manager: true }, { ...owner, id: "m3", name: "Ann Lee", email: "ann2@example.com", role: "agent" as const, team_id: null }];
  const listings = ["l0", "l 1", "l2", "l3"].reduce<Listing[]>((list, id) => addListing(list, { ...EMPTY_LISTING, propertyId: HOME.id, clientId: "c1" }, id, NOW), []);
  const source: ExportSource = {
    ...base,
    agency: { agency: { id: "a1", agency_name: "Test Street Realty" }, team, teams: [{ id: "t1", name: "North office" }] },
    records: [...base.records, ...records("listing", listings), ...records("task", [{ id: "t1", text: "Call back", dueOn: null, propertyId: null, isDone: false }])],
    homes: [{ ...HOME, assigned_to: "m2" }],
    people: { "client~c1": "m2", "listing~l%201": "m2", "listing~l2": null, "listing~l3": "left", "task~t1": "m3" },
  };
  const cells = (name: string) => tableOf(source, name).map((row) => [row["Looked after by"], row.Team]);
  expect(cells("clients.csv")).toEqual([["Ann Lee (ann1@example.com)", "North office"]]);
  expect(Object.fromEntries(tableOf(source, "listings.csv").map((row) => [row["Listing ID"], [row["Looked after by"], row.Team]]))).toEqual({ l0: ["", ""], "l 1": ["Ann Lee (ann1@example.com)", "North office"], l2: ["", ""], l3: ["", ""] });
  expect(cells("tasks.csv")).toEqual([["Ann Lee (ann2@example.com)", ""]]);
  expect(cells("properties.csv")).toEqual([["", ""], ["Ann Lee (ann1@example.com)", "North office"]]);
  expect(Object.keys(tableOf(source, "valuations.csv")[0]).slice(-2)).toEqual(["Looked after by", "Team"]);
  expect(tableOf(source, "team.csv").map((row) => [row.Team, row.Manager])).toEqual([["", "no"], ["North office", "yes"], ["", "no"]]);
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
