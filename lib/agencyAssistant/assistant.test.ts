import { describe, expect, test } from "vitest";
import { agencyOpportunities, withDecisions } from "../agencyOpportunities";
import { EMPTY_PROFILE } from "../affordability";
import { updateClient } from "../clients";
import { typicalFromRecords } from "../marketRecords";
import { SAMPLE_PROPERTIES, sampleAgency } from "../sampleAgency";
import { sampleLeads } from "../sampleLeads";
import { valueRange } from "../valuationRange";
import { agencyPerformance, appointmentBrief, comparableSupport, leadsToFollowUp, marketWeek, opportunityReview, priceReviews, valuationReviews } from "./answers";
import { understand } from "./ask";
import { bedroomsWanted, budgetIn, matchingBuyers } from "./buyers";
import type { AssistantRecords } from "./context";
import { answerText, messageDraft, openPlaces } from "./drafts";
import { DEFAULT_WEEKDAY, dueRoutines, isDue, parseSchedule, withOpened, withRoutine } from "./schedule";

const TODAY = "2026-12-30";
const NOW = new Date(`${TODAY}T15:00:00Z`);

function records(change: Partial<AssistantRecords> = {}): AssistantRecords {
  const agency = sampleAgency(TODAY);
  const recordOf = (id: string | null) => SAMPLE_PROPERTIES.find((property) => property.id === id) ?? null;
  const typicalOf = (listing: { propertyId: string }) => typicalFromRecords(agency.marketRecords, recordOf(listing.propertyId), TODAY, true);
  const settings = { contactEveryDays: 90, staleAfterDays: 21 };
  return {
    ...agency, today: TODAY, properties: SAMPLE_PROPERTIES, typicalOf, staleAfterDays: settings.staleAfterDays, affordabilityOf: () => EMPTY_PROFILE, leads: sampleLeads(NOW), areas: null, isPartial: false,
    opportunities: withDecisions(agencyOpportunities({ ...agency, recordOf, typicalOf, settings, today: TODAY }).items, []), ...change,
  };
}

describe("the Assistant's answers", () => {
  test("understands the questions of the brief, with the record they are about", () => {
    const all = records();
    const asked = (text: string) => { const { topic, about } = understand(all, text); return [topic?.id, about.propertyId]; };
    expect(asked("Which listings need a price review?")).toEqual(["price_reviews", null]);
    expect(asked("Prepare a listing appointment brief for 210 Demo Ave")).toEqual(["brief", "sample-property-4"]);
    expect(asked("Which buyers match 42 Example Court?")).toEqual(["buyers", "sample-property-2"]);
    expect(asked("What changed in my local market this week?")).toEqual(["market_week", null]);
    expect(asked("Which leads have not been followed up?")).toEqual(["leads", null]);
    expect(asked("Compare our agency's performance this month with last month.")).toEqual(["performance", null]);
    expect(asked("Which comparable sales support the valuation of 18 Sample Lane?")).toEqual(["comparables", "sample-property-1"]);
    expect(asked("Write a follow-up to Marcus Bell")[0]).toBe("follow_up");
    expect(understand(all, "What is the weather on Mars?").topic).toBeNull();
  });

  test("names the records behind it, says what is an estimate and what is missing", () => {
    const all = records();
    const reviews = priceReviews(all);
    expect(reviews.items.map(({ title, target }) => [title, target])).toEqual([["42 Example Court", { kind: "listing", id: "sample-listing-2" }]]);
    // There is no valuation of it, so no value is given.
    expect(reviews.items[0].missing).toContain("A valuation with a value range");
    expect(reviews.items[0].facts.some(({ basis }) => basis === "estimate")).toBe(false);

    const support = comparableSupport(all, "sample-valuation-1");
    const range = valueRange(all.valuations[0]);
    if (range.status !== "ok") throw new Error("the sample has a range");
    expect(support?.summary).toContain(`$${range.range.low.toLocaleString("en-US")} to $${range.range.high.toLocaleString("en-US")}`);
    expect(support?.items.find(({ title }) => title === "8 Fictional Way")?.detail).toBe("Left out: Much larger, on a corner lot.");
    // Two sales are too few: it says so and gives no figure.
    const thin = comparableSupport(all, "sample-valuation-2");
    expect(thin?.summary).toMatch(/^Only 2 sales can be used/);
    expect(thin?.summary).not.toContain("$");

    const undated = { ...all, listings: all.listings.map((listing) => (listing.id === "sample-listing-4" ? { ...listing, appointmentOn: null } : listing)) };
    const brief = appointmentBrief(undated, { propertyId: "sample-property-4" });
    expect(brief?.items.flatMap(({ missing }) => missing)).toEqual(expect.arrayContaining(["The day of the appointment", "Year built", "Mortgage payoff"]));
    expect(appointmentBrief(all, { propertyId: "nowhere" })).toBeNull();
    expect(answerText(support!)).toContain("(estimate)");
  });

  test("says when records are absent or old instead of answering as if they were there", () => {
    expect(marketWeek(records({ marketRecords: [] })).summary).toBe("There are no market records yet, so this cannot be answered.");
    const old = records();
    const later = marketWeek({ ...old, today: "2027-02-20" });
    expect(later.summary).toMatch(/^Nothing was imported in the last 7 days/);
    expect(leadsToFollowUp(records({ leads: null }), NOW).missing[0]).toMatch(/could not be read/);
    const { summary, items } = leadsToFollowUp(old, NOW);
    expect(summary).toContain("4 leads have no answer yet");
    expect(items.map(({ title }) => title)).toEqual(expect.arrayContaining(["Morgan Tate", "Priya Cole"]));
    expect(agencyPerformance(old, null).notes[0]).toContain("compared with a whole month");
    expect(valuationReviews(old).summary).toContain("2 drafts wait for your approval");
  });

  test("reviews the market's opportunities in their own words, without those that are done", () => {
    const all = records();
    const match = opportunityReview(all).items.find(({ id }) => id === "match:sample-client-4");
    expect(match?.reminder?.text).toBe("Check the new matches for Elena Ruiz");
    const done = all.opportunities.map((item) => ({ ...item, isDone: item.id === match?.id }));
    expect(opportunityReview({ ...all, opportunities: done }).items.map(({ id }) => id)).not.toContain(match?.id);
  });

  test("matches buyers on the address, the price and the bedrooms alone", () => {
    const all = records();
    const marcus = all.clients.map((client) => (client.id === "sample-client-3" ? { ...client, notes: "Budget up to $450k, 3 bedrooms. Has two kids." } : client));
    const found = matchingBuyers({ ...all, clients: marcus }, "sample-property-2")!;
    expect(found.items[0]).toMatchObject({ title: "Devon Shaw", detail: "Asked about this home." });
    expect(found.items.find(({ title }) => title === "Marcus Bell")).toMatchObject({ detail: "Something they asked for does not fit this home." });
    // The seller, and people who want to sell, are nobody's buyers.
    expect(found.items.map(({ title }) => title)).not.toEqual(expect.arrayContaining(["Priya Cole"]));
    expect(found.items.map(({ title }) => title)).not.toEqual(expect.arrayContaining(["Harper Lin"]));
    expect([budgetIn("under 1.2m"), budgetIn("up to 3 bedrooms"), budgetIn("sold for $400,000"), bedroomsWanted("need three bedrooms"), bedroomsWanted("two kids")]).toEqual([1_200_000, null, null, 3, null]);
  });

  test("holds the wishes noted on a client against the home, as the listing page does, before anything in the notes", () => {
    const all = records();
    const wishes = { minPrice: null, maxPrice: 700_000, areas: [], minBedrooms: null, minBathrooms: null, minSqft: null, propertyTypes: [], notedOn: "2026-12-20" };
    const of = (change: object) => matchingBuyers({ ...all, clients: all.clients.map((client) => (client.id === "sample-client-3" ? { ...client, notes: "Budget up to $450k.", ...change } : client)) }, "sample-property-2")!.items.find(({ title }) => title === "Marcus Bell");
    expect(of({ buying: wishes })).toMatchObject({ detail: "What they asked for fits this home.", facts: expect.arrayContaining([expect.objectContaining({ label: "Price they look for", value: "up to $700,000. This home: $635,000", source: expect.stringContaining("noted Dec 20, 2026") })]) });
    expect(of({ buying: undefined })?.detail).toBe("Something they asked for does not fit this home.");
    expect(of({ buying: wishes, doNotContact: true })).toBeUndefined();
  });

  test("a message leaves gaps for the agent, tells no secrets and respects a wish for no contact", () => {
    const all = records();
    const draft = messageDraft(all, { kind: "seller", listingId: "sample-listing-2" }, "Alex Sample")!;
    expect(draft.body).toContain("42 Example Court has been on the market for 36 days at $635,000.");
    expect(openPlaces(draft.body)).toEqual(["[showings and feedback]", "[your next step]"]);
    expect(draft.body).not.toMatch(/median|typical|estimate/i);
    const followUp = messageDraft(all, { kind: "client", clientId: "sample-client-1" }, "")!;
    expect(followUp.body).not.toContain("school year");
    expect(openPlaces(followUp.body)).toContain("[Your name]");
    const quiet = { ...all.clients[1], doNotContact: true as const };
    expect(messageDraft({ ...all, clients: [quiet, ...updateClient(all.clients, "none", quiet).filter(({ id }) => id !== quiet.id)] }, { kind: "seller", listingId: "sample-listing-2" }, "Alex")?.blocked).toMatch(/asked not to be contacted/);
  });

  test("a scheduled review is due on its day until it is opened, also when that day was missed", () => {
    // 2026-12-30 is a Wednesday.
    const on = withRoutine([], "price_reviews", true, TODAY);
    expect(on[0].weekday).toBe(DEFAULT_WEEKDAY);
    expect(isDue(on[0], TODAY)).toBe(false);
    expect(isDue(on[0], "2027-01-04")).toBe(true);
    expect(dueRoutines(on, "2027-01-06").map(({ label }) => label)).toEqual(["Listing review"]);
    const opened = withOpened(on, "price_reviews", "2027-01-06");
    expect([isDue(opened[0], "2027-01-10"), isDue(opened[0], "2027-01-11")]).toEqual([false, true]);
    const [monthly] = withRoutine([], "performance", true, TODAY);
    expect([isDue(monthly, "2026-12-31"), isDue(monthly, "2027-01-03")]).toEqual([false, true]);
    expect(parseSchedule(JSON.stringify(opened))).toEqual(opened);
    expect(parseSchedule("{broken")).toEqual([]);
  });
});
