import { describe, expect, it } from "vitest";
import type { LeadResults, ResultLead } from "./api/leads";
import { NO_FIGURES, leadAppointments, leadsBehind, personRows, sampleLeadResults, typicalSeconds } from "./leadResults";
import { sampleLeads } from "./sampleLeads";
import { ALEX, CASEY, SAMPLE_TEAM } from "./sampleTeam";

const lead = (id: string, more: Partial<ResultLead> = {}): ResultLead => ({
  id, name: id, created_at: "2026-11-10T15:00:00Z", received_on: "2026-11-10", met_on: null, status: "answered", answered_at: "2026-11-10T16:00:00Z", response_seconds: 600,
  holder: null, answered_by: { id: "amy", name: "Amy" }, client_key: null, listing_key: null, had_by: ["amy"], missed_by: [], ...more,
});

describe("from lead to appointment", () => {
  it("counts a lead once, by its own listing, its client's or a meeting, and never by an appointment from before it", () => {
    const listings = [
      { id: "listing one", clientId: "client/1", appointmentOn: "2026-11-10" },
      { id: "listing-2", clientId: "client/1", appointmentOn: "2026-11-20" },
      { id: "listing-3", clientId: "client-3", appointmentOn: "2026-11-09" },
      { id: "listing-4", clientId: "client-4", appointmentOn: null },
    ];
    const leads = [
      lead("own", { listing_key: "listing%20one", client_key: "client%2F1", met_on: "2026-11-12" }),
      lead("client", { client_key: "client%2F1", received_on: "2026-11-11" }),
      lead("met", { client_key: "client-3", met_on: "2026-11-12" }),
      lead("before", { client_key: "client-3" }),
      lead("no day", { client_key: "client-4", listing_key: "listing-4" }),
      lead("no client"),
    ];
    const { found, fromListing, fromMeeting } = leadAppointments({ leads }, listings);
    expect([...found]).toEqual([
      ["own", { kind: "listing", on: "2026-11-10", listingId: "listing one" }],
      ["client", { kind: "listing", on: "2026-11-20", listingId: "listing-2" }],
      ["met", { kind: "meeting", on: "2026-11-12" }],
    ]);
    expect([fromListing, fromMeeting]).toEqual([2, 1]);
  });
});

describe("people beside the period before", () => {
  it("stand in the order of their names, whatever their figures, and nobody goes missing", () => {
    const person = (id: string, name: string, received: number, hasLeft = false) => ({ ...NO_FIGURES, id, name, team_id: null, has_left: hasLeft, received });
    const results = (agents: LeadResults["agents"]): LeadResults => ({ from: "", to: "", time_zone: "UTC", agents, teams: [], total: NO_FIGURES, leads: [], is_cut: false });
    const rows = personRows(results([person("z", "Zoe", 40), person("n", "Nobody", 0), person("a", "amy", 1)]), results([person("b", "Ben", 5, true), person("a", "amy", 7)]));
    expect(rows.map(({ who, now, before, hasLeft }) => [who.name, now.received, before.received, hasLeft])).toEqual([["amy", 1, 7, false], ["Ben", 0, 5, true], ["Zoe", 40, 0, false]]);
    expect([4, 5].map((count) => typicalSeconds({ ...NO_FIGURES, timed_answers: count, median_seconds: 60 }))).toEqual([null, 60]);
  });
});

describe("the leads behind a figure", () => {
  it("are as many as the figure says, for each person of the sample and for all of them", () => {
    const now = new Date("2026-12-30T17:00:00Z");
    const found = sampleLeadResults(sampleLeads(now), SAMPLE_TEAM, { from: "2026-12-01", to: "2026-12-31" }, (iso) => iso.slice(0, 10), "UTC");
    const everybody = { name: "", memberIds: null };
    [{ who: everybody, figures: found.total }, ...found.agents.map((agent) => ({ who: { name: "", memberIds: [agent.id] }, figures: agent }))].forEach(({ who, figures }) => {
      expect((["received", "answered", "time"] as const).map((figure) => leadsBehind(found, who, figure).length)).toEqual([figures.received, figures.answered, figures.timed_answers]);
    });
    expect([found.total.received, found.total.answered, found.total.missed]).toEqual([11, 7, 3]);
    expect(found.agents.find(({ id }) => id === CASEY.id)).toMatchObject({ received: 5, answered: 3, missed: 1, median_seconds: 660 });
    expect(leadsBehind(found, { name: "", memberIds: [ALEX.id] }, "missed")).toEqual([]);
  });
});
