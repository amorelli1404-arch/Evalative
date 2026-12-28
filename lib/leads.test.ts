import { describe, expect, test } from "vitest";
import type { Lead } from "./api/leads";
import { agentLeads, byUrgency, canRecordContact, durationText, homeOfAddress, newPropertyOf, propertiesAt, timeLeft } from "./leads";
import type { PropertyRecord } from "./propertyRecords";

const NOW = Date.parse("2026-12-28T15:00:00Z");
const lead = (id: string, change: Partial<Lead> = {}): Lead => ({
  id, name: "Test Person", email: null, phone: null, property_address: null, zip: null, source: "form", status: "waiting", created_at: "2026-12-28T14:00:00Z",
  due_at: "2026-12-28T15:10:00Z", waiting_seconds: 60, holder: null, held_by: [], messages: [], contacts: [], answered_at: null, answered_how: null, answered_by: null,
  client_key: null, listing_key: null, reply_status: "none", is_yours: false, can_take: false, can_assign: false, version: 1, ...change,
});
const saved = (title: string, locality: string) => ({ id: title + locality, title, locality }) as PropertyRecord;

describe("time", () => {
  test("counts minutes within the hour, names the moment beyond it, and says when it is up", () => {
    expect(timeLeft("2026-12-28T15:11:30Z", NOW)).toEqual({ text: "12 min left", isUrgent: false });
    expect(timeLeft("2026-12-28T15:04:00Z", NOW)).toEqual({ text: "4 min left", isUrgent: true });
    expect(timeLeft("2026-12-29T15:00:00Z", NOW)?.text).toMatch(/^Answer by Dec 29, /);
    expect(timeLeft("2026-12-28T15:00:00Z", NOW)?.text).toBe("Time is up");
    expect(timeLeft(null, NOW)).toBeNull();
    expect([30, 720, 3600, 3900].map(durationText)).toEqual(["Under 1 min", "12 min", "1 h", "1 h 5 min"]);
  });
});

describe("whose lead it is", () => {
  const nobody = lead("nobody", { status: "with_owner", due_at: null, can_take: true });
  const late = lead("late", { due_at: "2026-12-28T15:30:00Z", is_yours: true });
  const soon = lead("soon", { is_yours: true });

  test("puts a lead nobody has first, then the one that is passed on soonest", () => {
    expect(byUrgency([late, soon, nobody]).map(({ id }) => id)).toEqual(["nobody", "soon", "late"]);
  });

  test("tells an agent's own leads from the open ones, and lets only who had one record a contact", () => {
    const gone = lead("gone", { held_by: [{ id: "me", name: "Me", assigned_at: "2026-12-28T14:00:00Z", ended_at: "2026-12-28T14:15:00Z", outcome: "missed" }] });
    const { yours, forAnyone, passedOn } = agentLeads([late, gone, nobody, soon, lead("done", { status: "answered", is_yours: true })]);
    expect([yours, forAnyone, passedOn].map((list) => list.map(({ id }) => id))).toEqual([["soon", "late"], ["nobody"], ["gone"]]);
    expect([gone, soon, nobody].map((item) => canRecordContact(item, "me", false))).toEqual([true, true, false]);
    expect(canRecordContact(nobody, "me", true)).toBe(true);
    expect(canRecordContact(lead("junk", { status: "spam" }), "me", true)).toBe(false);
  });
});

describe("into the pipeline", () => {
  test("finds the property that is saved already, however the address was written", () => {
    const records = [saved("12 Oak Street", "Austin, TX 78701"), saved("12 Oak St", "Dallas, TX 75201")];
    const home = homeOfAddress("12 oak st, Austin, TX 78701");
    expect(home).toEqual({ title: "12 oak st", locality: "Austin, TX 78701" });
    expect(propertiesAt(records, home)).toEqual([records[0]]);
    expect(propertiesAt(records, homeOfAddress("12 Oak St"))).toEqual(records);
    expect(propertiesAt(records, homeOfAddress("14 Oak St, Austin, TX 78701"))).toEqual([]);
    expect(newPropertyOf(records, { title: "12 Oak St", locality: "Waco, TX" })).toEqual({ name: "12 Oak St, Waco, TX", location: "Waco, TX" });
  });
});
