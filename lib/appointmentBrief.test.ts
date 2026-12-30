import { expect, test } from "vitest";
import { BRIEF_TITLE, buildAppointmentBrief, type AppointmentBriefInput } from "./appointmentBrief";
import type { PresentationDocument } from "./listingPresentation";
import type { Listing } from "./listings";
import type { MarketRecord } from "./marketRecords";
import { SAMPLE_PROPERTIES, sampleAgency } from "./sampleAgency";
import { appointmentDayText, upcomingAppointments } from "./upcomingAppointments";

const TODAY = "2026-12-30";
const { listings, clients, valuations, marketRecords } = sampleAgency(TODAY);
const recordOf = (id: string | null) => SAMPLE_PROPERTIES.find((record) => record.id === id) ?? null;

function briefOf(listing: Listing, change: Partial<AppointmentBriefInput> = {}): PresentationDocument {
  const brief = buildAppointmentBrief({
    listing, record: recordOf(listing.propertyId), listings, clients, valuations, marketRecords, recordOf, missingClient: "Not in your list", branding: null, today: TODAY, generatedOn: new Date(`${TODAY}T12:00:00Z`), isSample: false, ...change,
  });
  if (brief === null) throw new Error("No brief");
  return brief;
}
const sectionOf = (brief: PresentationDocument, title: string) => brief.sections.find((section) => section.title === title);

test("the brief is marked for the agency on every part, is prepared for nobody and holds none of the private notes", () => {
  const listing: Listing = { ...listings[0], stage: "appointment", appointmentOn: "2026-12-31" };
  const brief = briefOf(listing);
  expect(brief).toMatchObject({ title: BRIEF_TITLE, preparedFor: null, mark: { label: "For your agency only" } });
  const written = JSON.stringify(brief);
  expect(written).toContain("Jordan Avery");
  expect(written).not.toContain("Lockbox");
  expect(written).not.toContain("before the new school year");
  // The range is the valuation's own, and a cost that is missing gives no net figure.
  expect(sectionOf(brief, "Value range and evidence")?.rows[0].value).toBe("$414,500 to $425,500");
  const prices = sectionOf(brief, "List prices and estimated net proceeds");
  expect(prices?.tables[0].rows[1]).toEqual(["Middle price (you recommend it)", "$425,000", "Not worked out", "Inside the value range"]);
  expect(prices?.notes.join(" ")).toContain("The net needs these costs: commission.");
});

test("without a value range the closest sales stand in as sales, and a file that has the home for sale comes first as a warning", () => {
  const listing = listings[3];
  const title = recordOf(listing.propertyId)?.title ?? "";
  const listed: MarketRecord = { id: "listed", importId: "one", importedOn: "2026-12-20", address: title, area: "Sampleton", kind: "asking", price: 300_000, soldOn: null, sqft: 1200, daysOnMarket: 10, source: "MLS export" };
  const brief = briefOf(listing, { marketRecords: [...marketRecords, listed] });
  expect(brief.sections[0]).toMatchObject({ number: 1, title: "Check this first" });
  expect(brief.sections[0].lines[0]).toContain("Dec 20, 2026");
  expect(sectionOf(brief, "Value range and evidence")).toBeUndefined();
  expect(sectionOf(brief, "Closest recent sales")?.tables[0].rows.length).toBeGreaterThan(0);
  expect(sectionOf(briefOf(listing), "Check this first")).toBeUndefined();
});

test("a home with nothing on file says what is missing and shows no figure for it", () => {
  const record = { title: "1 Unknown Road", locality: "", livingAreaSqft: null, bedrooms: null, bathrooms: null, propertyType: null };
  const listing: Listing = { ...listings[3], clientId: "gone", propertyId: "unknown" };
  const brief = briefOf(listing, { record, marketRecords: [] });
  expect(sectionOf(brief, "The home")?.rows.every(({ value }) => value === "Not on file")).toBe(true);
  expect(sectionOf(brief, "The appointment")?.rows[0]).toEqual({ label: "Client", value: "Not in your list" });
  expect(brief.sections.flatMap(({ tables }) => tables)).toEqual([]);
  expect(JSON.stringify(brief)).not.toContain("$0");
});

test("appointments are of today, of the next seven days, or behind with nobody saying how they went", () => {
  const on = (id: string, stage: Listing["stage"], appointmentOn: string | null): Listing => ({ ...listings[0], id, stage, appointmentOn });
  const found = upcomingAppointments([
    on("week", "lead", "2027-01-06"), on("later", "appointment", "2027-01-07"), on("today", "appointment", TODAY), on("tomorrow", "appointment", "2026-12-31"),
    on("older", "appointment", "2026-11-02"), on("behind", "appointment", "2026-12-29"), on("lead", "lead", "2026-12-29"), on("signed", "signed", "2026-12-31"), on("none", "appointment", null),
  ], TODAY);
  expect({ today: found.today.map(({ id }) => id), next: found.next.map(({ id }) => id), past: found.past.map(({ id }) => id) }).toEqual({ today: ["today"], next: ["tomorrow", "week"], past: ["behind", "older"] });
  expect([TODAY, "2026-12-31", "2027-01-01"].map((day) => appointmentDayText(day, TODAY))).toEqual(["Today", "Tomorrow, Dec 31", "Friday, Jan 1"]);
});
