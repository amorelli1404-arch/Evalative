/**
 * lib/agencyAssistant/answers.ts
 *
 * The Assistant's answers about the agency's work. No AI writes them: each is
 * worked out by the rules the rest of the dashboard uses (priceReview,
 * valueRange, evidenceOf, marketChanges, agencyMonth), so an answer can never
 * say something else than the page it links to.
 */

import { adjustmentRemarks } from "../adjustmentChecks";
import { REFRESH_AFTER_DAYS, type DecidedOpportunity, type OpportunityKind } from "../agencyOpportunities";
import { agencyMonth, type AgencyMonthProfit } from "../agencyMonth";
import { daysText } from "../daysText";
import { CLIENT_GOALS } from "../clients";
import { localDay } from "../followUps";
import { durationText, isUnanswered } from "../leads";
import { LISTING_STAGES, isBeforeSigning, isOpenListing, listingOfProperty, priceReview, type Listing } from "../listings";
import { marketChanges, type MarketChanges } from "../marketChanges";
import { MIN_SAMPLE, TYPICAL_MONTHS, areaFigures, areasOf, areasOfProperty, daysBefore, sampleText } from "../marketRecords";
import { valuationForListing, valuationToOpen } from "../presentedValuation";
import { MIN_SALES, EVIDENCE_LEVELS, adjustedPrice, approvalGaps, evidenceOf, evidenceReason, placeInRange, totalAdjustment, usedSales, valueRange } from "../valuationRange";
import { sortValuations, type Valuation, type ValuationComparable } from "../valuations";
import { NO_PROPERTY, clientOf, countOf, day, money, propertyOf, titleOf, type AssistantRecords } from "./context";
import type { Answer, AnswerItem, Fact } from "./types";

const recorded = (label: string, value: string, source: string): Fact => ({ label, value, basis: "recorded", source });
const calculated = (label: string, value: string, source: string): Fact => ({ label, value, basis: "calculated", source });
const estimate = (label: string, value: string, source: string): Fact => ({ label, value, basis: "estimate", source });

const YOUR_LISTING = "Your listing";
const YOUR_VALUATION = "Your valuation";
const CLIENT_RECORD = "Client record";
const PERCENT = 100;
const signed = (value: number): string => `${value < 0 ? "-" : "+"}${money(Math.abs(value))}`;

/** The value range a listing is presented from, always as an estimate. */
function rangeFacts(records: AssistantRecords, listing: Listing): { facts: Fact[]; missing: string[] } {
  const presented = valuationForListing(records.valuations, listing);
  const value = presented === null ? null : valueRange(presented.content);
  if (presented === null || value?.status !== "ok") return { facts: [], missing: ["A valuation with a value range"] };
  const { low, high, count } = value.range;
  const standing = presented.status.kind === "draft" ? "not approved yet" : `approved ${day(presented.status.on)}${presented.status.kind === "outdated" ? ", changed since" : ""}`;
  return {
    facts: [
      estimate("Value range", `${money(low)} to ${money(high)}, from ${countOf(count, "sale")}, ${standing}`, YOUR_VALUATION),
      ...(listing.listPrice === null ? [] : [calculated("List price against it", placeInRange(listing.listPrice, value.range), "Your listing and valuation")]),
    ],
    missing: [],
  };
}

// ---------------------------------------------------------------------------
// Which listings need a price review?
// ---------------------------------------------------------------------------

/** The next working day, so a reminder never falls on a day the office is likely closed. */
export function nextWorkday(today: string): string {
  const next = daysBefore(today, -1);
  const weekday = new Date(`${next}T00:00:00Z`).getUTCDay();
  return weekday === 6 ? daysBefore(next, -2) : weekday === 0 ? daysBefore(next, -1) : next;
}

export function priceReviews(records: AssistantRecords): Answer {
  const { listings, today, typicalOf, staleAfterDays } = records;
  const active = listings.filter(({ stage }) => stage === "active");
  const read = active.map((listing) => ({ listing, review: priceReview(listing, typicalOf(listing), today, staleAfterDays) }));
  const items = read.flatMap(({ listing, review }): (AnswerItem & { days: number })[] => {
    if (review.status !== "review") return [];
    const { typical, days, isPastTypical } = review;
    const range = rangeFacts(records, listing);
    const title = titleOf(records, listing.propertyId);
    return [{
      id: listing.id, title, days,
      detail: isPastTypical ? "On the market longer than is typical nearby." : `On the market for ${daysText(staleAfterDays)} or more, the limit your agency set.`,
      facts: [
        calculated("Days on market", daysText(days), `${YOUR_LISTING}, on the market since ${day(listing.listedOn ?? today)}`),
        ...(typical === null ? [] : [typical.kind === "entered" ? recorded("Local typical", daysText(typical.days), "Entered on your listing") : calculated("Local typical", daysText(typical.days), typical.basis)]),
        ...(listing.listPrice === null ? [] : [recorded("List price", money(listing.listPrice), YOUR_LISTING)]),
        ...range.facts,
      ],
      missing: [...(typical === null ? ["Typical days on market for this area"] : []), ...(listing.listPrice === null ? ["List price"] : []), ...range.missing],
      target: { kind: "listing", id: listing.id },
      reminder: { text: `Review the price of ${title}`, dueOn: nextWorkday(today), propertyId: listing.propertyId },
      message: { kind: "seller", listingId: listing.id },
    }];
  }).sort((a, b) => b.days - a.days).map(({ days: _days, ...item }) => item);
  const unread = read.filter(({ review }) => review.status === "missing");
  return {
    topic: "price_reviews", title: "Listings that need a price review", asOf: today, items,
    summary: active.length === 0 ? "You have no active listings." : items.length === 0 ? `None of your ${countOf(active.length, "active listing")} is due for a price review.` : `${items.length} of your ${countOf(active.length, "active listing")} ${items.length === 1 ? "is" : "are"} due for a price review.`,
    missing: unread.map(({ listing, review }) => `${titleOf(records, listing.propertyId)}: ${review.status === "missing" ? review.missing : ""}`),
    notes: [`A listing is named once it passes the local typical days on market, or ${daysText(staleAfterDays)}. What the price should be is for you and your client to decide.`],
  };
}

// ---------------------------------------------------------------------------
// Prepare a listing appointment brief
// ---------------------------------------------------------------------------

/** What a brief is about: a saved property, or a valuation of an address that is not saved. */
export type Subject = { propertyId: string } | { valuationId: string };

interface Found {
  title: string;
  propertyId: string | null;
  listing: Listing | null;
  valuation: Valuation | null;
}

export function findSubject(records: AssistantRecords, subject: Subject): Found | null {
  if ("valuationId" in subject) {
    const valuation = records.valuations.find(({ id }) => id === subject.valuationId);
    if (valuation === undefined) return null;
    return { title: valuation.property.address, propertyId: valuation.propertyId, listing: listingOfProperty(records.listings, valuation.propertyId), valuation };
  }
  const property = propertyOf(records, subject.propertyId);
  const listing = listingOfProperty(records.listings, subject.propertyId);
  if (property === null && listing === null) return null;
  const valuation = listing === null ? sortValuations(records.valuations).find(({ propertyId }) => propertyId === subject.propertyId) ?? null : valuationToOpen(records.valuations, listing);
  return { title: property?.title ?? NO_PROPERTY, propertyId: subject.propertyId, listing, valuation };
}

function propertyItem(records: AssistantRecords, { title, propertyId, valuation }: Found): AnswerItem {
  const property = propertyOf(records, propertyId);
  const entered = valuation?.property ?? null;
  const pick = (saved: number | null | undefined, typed: number | null | undefined): { value: number; source: string } | null =>
    saved !== null && saved !== undefined ? { value: saved, source: property?.status === "own" ? "Property, entered by your agency" : "Property record" } : typed !== null && typed !== undefined ? { value: typed, source: YOUR_VALUATION } : null;
  const figures = [
    { label: "Bedrooms", found: pick(property?.bedrooms, entered?.bedrooms) },
    { label: "Bathrooms", found: pick(property?.bathrooms, entered?.bathrooms) },
    { label: "Living area", found: pick(property?.livingAreaSqft, entered?.sqft), unit: " sq ft" },
    { label: "Year built", found: pick(null, entered?.yearBuilt), isPlain: true },
  ];
  const locality = property?.locality || entered?.locality || "";
  return {
    id: "property", title: "The property", detail: [title, locality].filter(Boolean).join(", "),
    facts: [
      ...figures.flatMap(({ label, found, unit = "", isPlain = false }) => (found === null ? [] : [recorded(label, `${isPlain ? found.value : found.value.toLocaleString("en-US")}${unit}`, found.source)])),
      ...(property?.value == null ? [] : [property.status === "own" ? recorded("Price your agency entered", money(property.value), "Property") : estimate("Automated estimate", money(property.value), property.valuedAt === null ? "Property data provider" : `Property data provider, ${day(property.valuedAt)}`)]),
    ],
    missing: [...figures.filter(({ found }) => found === null).map(({ label }) => label), ...(locality === "" ? ["City and state"] : [])],
    target: null,
  };
}

function clientItem(records: AssistantRecords, clientId: string | null): AnswerItem {
  const client = clientOf(records, clientId);
  if (client === null) return { id: "client", title: "The client", detail: clientId === null ? "No client is chosen." : "The client is not in your list.", facts: [], missing: ["The client"], target: null };
  return {
    id: "client", title: "The client", detail: client.name,
    facts: [
      ...(client.goal === "unsure" ? [] : [recorded("Wants to", CLIENT_GOALS[client.goal], CLIENT_RECORD)]),
      ...(client.nextStep === "" ? [] : [recorded("Next step", `${client.nextStep}${client.nextStepOn === null ? "" : `, by ${day(client.nextStepOn)}`}`, CLIENT_RECORD)]),
      ...(client.phone === "" ? [] : [recorded("Phone", client.phone, CLIENT_RECORD)]),
      ...(client.email === "" ? [] : [recorded("Email", client.email, CLIENT_RECORD)]),
      ...(client.notes === "" ? [] : [recorded("Private notes", client.notes, `${CLIENT_RECORD}. Not for the client.`)]),
    ],
    missing: [...(client.goal === "unsure" ? ["What the client wants to do"] : []), ...(client.phone === "" && client.email === "" ? ["A phone number or email"] : [])],
    target: { kind: "client", id: client.id },
  };
}

function valueItem(records: AssistantRecords, { valuation, listing, propertyId }: Found, clientId: string | null): AnswerItem {
  if (valuation === null) return { id: "value", title: "What it may be worth", detail: "There is no valuation of this property yet.", facts: [], missing: ["A valuation"], target: propertyId === null ? null : { kind: "newValuation", propertyId, clientId } };
  const value = valueRange(valuation);
  const evidence = evidenceOf(valuation, records.today);
  const recommended = valuation.recommended === null ? null : valuation.prices[valuation.recommended];
  return {
    id: "value", title: "What it may be worth",
    detail: value.status === "ok" ? `${valuation.approvedOn === null ? "Not approved yet." : `Approved ${day(valuation.approvedOn)}.`}` : `The valuation has ${countOf(value.count, "usable sale")} and needs ${MIN_SALES} for a range.`,
    facts: [
      ...(value.status === "ok" ? [estimate("Value range", `${money(value.range.low)} to ${money(value.range.high)}`, `${YOUR_VALUATION}, ${countOf(value.range.count, "adjusted sale")}`), estimate("Middle of the range", money(value.range.midpoint), YOUR_VALUATION)] : []),
      ...(evidence === null ? [] : [calculated("Strength of the evidence", `${EVIDENCE_LEVELS[evidence.level]}. ${evidenceReason(evidence)}`, "Evalative's rules, the same for every valuation")]),
      ...(recommended === null ? [] : [recorded("Price you recommend", money(recommended), YOUR_VALUATION)]),
      ...(listing?.listPrice == null ? [] : [recorded("List price", money(listing.listPrice), YOUR_LISTING)]),
    ],
    missing: valuation.approvedOn === null ? approvalGaps(valuation).map(({ text }) => text) : [],
    target: { kind: "valuation", id: valuation.id },
  };
}

function areaItem(records: AssistantRecords, address: { title: string; locality: string }): AnswerItem {
  const [area] = areasOfProperty(address, areasOf(records.marketRecords));
  if (area === undefined) return { id: "area", title: "The local market", detail: "Your market records have no sales for this area.", facts: [], missing: ["Sold homes for this area. Import them under Market."], target: { kind: "view", view: "market_records" } };
  const { price, pricePerSqft, days } = areaFigures(records.marketRecords, area, TYPICAL_MONTHS, records.today);
  const fact = (label: string, figure: typeof price, text: (value: number) => string): Fact[] => (figure.value === null ? [] : [calculated(label, text(figure.value), `Median, ${sampleText(figure)}`)]);
  const facts = [...fact("Median sale price", price, money), ...fact("Median price per sq ft", pricePerSqft, money), ...fact("Median days on market", days, daysText)];
  return { id: "area", title: "The local market", detail: `${area}, last ${TYPICAL_MONTHS} months.`, facts, missing: facts.length === 0 ? [`At least ${MIN_SAMPLE} sales in ${area}`] : [], target: { kind: "market", area } };
}

function costsItem({ listing, valuation }: Found): AnswerItem | null {
  const costs = listing?.costs ?? valuation?.costs;
  if (costs === undefined) return null;
  const source = listing === null ? YOUR_VALUATION : YOUR_LISTING;
  const lines = [["Mortgage payoff", costs.mortgagePayoff, money], ["Commission", costs.commissionPercent, (value: number) => `${value}%`], ["Closing costs", costs.closingCosts, money], ["Other costs", costs.otherCosts, money]] as const;
  return {
    id: "costs", title: "The seller's costs", detail: "For the net sheet.",
    facts: lines.flatMap(([label, value, text]) => (value === null ? [] : [recorded(label, text(value), source)])),
    missing: lines.filter(([, value]) => value === null).map(([label]) => label),
    target: listing === null ? (valuation === null ? null : { kind: "valuation", id: valuation.id }) : { kind: "listing", id: listing.id },
  };
}

export function appointmentBrief(records: AssistantRecords, subject: Subject): Answer | null {
  const found = findSubject(records, subject);
  if (found === null) return null;
  const { title, listing, valuation, propertyId } = found;
  const clientId = listing?.clientId ?? valuation?.clientId ?? records.clients.find(({ propertyIds }) => propertyId !== null && propertyIds.includes(propertyId))?.id ?? null;
  const locality = propertyOf(records, propertyId)?.locality ?? valuation?.property.locality ?? "";
  const stage: AnswerItem = listing === null
    ? { id: "appointment", title: "The appointment", detail: "There is no listing for this property yet.", facts: [], missing: ["A listing with the day of the appointment"], target: null }
    : {
      id: "appointment", title: "The appointment", detail: `Stage: ${LISTING_STAGES[listing.stage]}.`,
      facts: [
        ...(listing.appointmentOn === null ? [] : [recorded("Appointment", day(listing.appointmentOn), YOUR_LISTING)]),
        ...(listing.agent === "" ? [] : [recorded("Agent", listing.agent, YOUR_LISTING)]),
        ...(listing.nextTask === "" ? [] : [recorded("Next task", `${listing.nextTask}${listing.nextTaskOn === null ? "" : `, by ${day(listing.nextTaskOn)}`}`, YOUR_LISTING)]),
        ...(listing.notes === "" ? [] : [recorded("Notes", listing.notes, `${YOUR_LISTING}. For your agency only.`)]),
      ],
      missing: listing.appointmentOn === null && isBeforeSigning(listing) ? ["The day of the appointment"] : [], target: { kind: "listing", id: listing.id },
    };
  const costs = costsItem(found);
  const items = [stage, clientItem(records, clientId), propertyItem(records, found), valueItem(records, found, clientId), areaItem(records, { title, locality }), ...(costs === null ? [] : [costs])];
  const gaps = items.reduce((sum, { missing }) => sum + missing.length, 0);
  return {
    topic: "brief", title: `Appointment brief: ${title}`, asOf: records.today, items, missing: [],
    summary: gaps === 0 ? "Everything a listing appointment needs is on record." : `${countOf(gaps, "thing")} ${gaps === 1 ? "is" : "are"} missing. Each is named below.`,
    notes: ["A brief for you. It holds private notes, so do not hand it to the client. The listing presentation is made for that."],
  };
}

// ---------------------------------------------------------------------------
// What changed in my market this week?
// ---------------------------------------------------------------------------

const WEEK_DAYS = 7;
const MEDIAN_NAMES = { price: "median price", pricePerSqft: "median price per sq ft", days: "median days on market" } as const;
/** Named one by one up to this many; the page they open has them all. */
const MOST_NAMED = 5;

function changeItems({ file, sales, listings, priceChanges, ended, medians }: MarketChanges): AnswerItem[] {
  const source = `${file.source || "Imported file"}, imported ${day(file.importedOn)}`;
  const group = <T extends { id: string; area: string }>(id: string, title: string, records: readonly T[], label: (record: T) => string, value: (record: T) => string): AnswerItem[] => {
    if (records.length === 0) return [];
    return [{
      id, title: `${title}: ${records.length}`, detail: records.length > MOST_NAMED ? `The first ${MOST_NAMED} are named here.` : "", facts: records.slice(0, MOST_NAMED).map((record) => recorded(label(record), value(record), source)), missing: [],
      target: { kind: "market", area: records[0].area },
    }];
  };
  const at = ({ address, area }: { address: string; area: string }): string => `${address}, ${area}`;
  return [
    ...group("sales", "New sales", sales, at, ({ price, soldOn }) => `${money(price)}${soldOn === null ? ", date not given" : `, sold ${day(soldOn)}`}`),
    ...group("prices", "Price changes", priceChanges, at, ({ price, previousPrice }) => `${money(previousPrice)} to ${money(price)}`),
    ...group("listings", "New listings", listings, at, ({ price }) => `Asking ${money(price)}`),
    ...group("ended", "Listings that ended", ended, at, ({ price }) => `Last asked ${money(price)}`),
    ...(medians.length === 0 ? [] : [{
      id: "medians", title: "Medians that moved", detail: `Over ${TYPICAL_MONTHS} months of sales, without the new file and with it.`, missing: [], target: { kind: "market" as const, area: medians[0].area },
      facts: medians.map(({ area, key, before, now }) => { const text = key === "days" ? daysText : money; return calculated(`${area}, ${MEDIAN_NAMES[key]}`, `${text(before.value)} to ${text(now.value)}`, sampleText(now)); }),
    }]),
  ];
}

export function marketWeek(records: AssistantRecords): Answer {
  const { marketRecords, areas, today } = records;
  const base = { topic: "market_week" as const, title: "Your market this week", asOf: today };
  const changes = marketChanges(marketRecords, areas, today);
  if (changes === null) return { ...base, summary: "There are no market records yet, so this cannot be answered.", items: [], missing: ["Sold and active homes from your MLS. Import them under Market."], notes: [] };
  const from = daysBefore(today, WEEK_DAYS);
  const isThisWeek = changes.file.importedOn > from;
  const items = changeItems(changes);
  const soldThisWeek = changes.sales.filter(({ soldOn }) => soldOn !== null && soldOn > from).length;
  const where = areas === null ? "" : ` in ${areas.join(", ")}`;
  return {
    ...base, items,
    summary: `${isThisWeek ? `The file you imported on ${day(changes.file.importedOn)}` : `Nothing was imported in the last ${WEEK_DAYS} days. The newest file, from ${day(changes.file.importedOn)},`} ${items.length === 0 ? `changed nothing${where}.` : `brought ${countOf(changes.sales.length, "new sale")}, ${countOf(changes.listings.length, "new listing")} and ${countOf(changes.priceChanges.length, "price change")}${where}. ${soldThisWeek === 0 ? "None of the sales" : soldThisWeek === 1 ? "One of the sales" : `${soldThisWeek} of the sales`} closed in the last ${WEEK_DAYS} days.`}`,
    missing: isThisWeek ? [] : ["A file from this week. Import a new one under Market."],
    notes: [`It compares your newest file with those before it${changes.previousFile === null ? ". This is your first file, so everything in it counts as new" : ""}. A change nobody imported is not in it.`],
  };
}

// ---------------------------------------------------------------------------
// Which leads have not been followed up?
// ---------------------------------------------------------------------------

const YOUR_LEADS = "Your leads";
const secondsSince = (iso: string, now: Date): number => Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 1000));

export function leadsToFollowUp(records: AssistantRecords, now: Date): Answer {
  const { leads, clients, today } = records;
  const waiting = (leads ?? []).filter(isUnanswered).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((lead): AnswerItem => ({
    id: `lead:${lead.id}`, title: lead.name, detail: "Nobody has answered yet.",
    facts: [
      calculated("Waiting", `${durationText(secondsSince(lead.created_at, now))}, since ${day(localDay(new Date(lead.created_at)))}`, YOUR_LEADS),
      recorded("With", lead.holder === null ? "Nobody" : lead.holder.name ?? "A colleague", YOUR_LEADS),
      ...(lead.property_address === null ? [] : [recorded("Address they gave", lead.property_address, YOUR_LEADS)]),
      ...lead.messages.slice(-1).flatMap(({ message }) => (message === null ? [] : [recorded("Their message", message, "Written by the lead")])),
    ],
    missing: lead.email === null && lead.phone === null ? ["A phone number or email"] : [], target: { kind: "lead", id: lead.id }, message: { kind: "lead", leadId: lead.id },
  }));
  const clientByKey = new Map(clients.map((client) => [encodeURIComponent(client.id), client]));
  // Answered, and then nothing was planned.
  const quiet = (leads ?? []).filter(({ status, client_key: key, is_client_with_colleague: isElsewhere }) => status === "answered" && !isElsewhere && (key === null || (clientByKey.get(key)?.nextStep === "" && clientByKey.get(key)?.stage !== "closed"))).map((lead): AnswerItem => {
    const client = lead.client_key === null ? null : clientByKey.get(lead.client_key) ?? null;
    return {
      id: `quiet:${lead.id}`, title: lead.name, detail: client === null ? "Answered, but not saved as a client." : "Answered, but no next step is planned.",
      facts: [...(lead.answered_at === null ? [] : [recorded("Answered", day(localDay(new Date(lead.answered_at))), YOUR_LEADS)]), ...(lead.property_address === null ? [] : [recorded("Address they gave", lead.property_address, YOUR_LEADS)])],
      missing: ["A next step"], target: client === null ? { kind: "lead", id: lead.id } : { kind: "client", id: client.id }, message: client === null ? { kind: "lead", leadId: lead.id } : { kind: "client", clientId: client.id },
    };
  });
  const overdue = clients.filter(({ stage, nextStep, nextStepOn }) => stage !== "closed" && nextStep !== "" && nextStepOn !== null && nextStepOn < today).sort((a, b) => (a.nextStepOn ?? "").localeCompare(b.nextStepOn ?? "")).map((client): AnswerItem => ({
    id: `client:${client.id}`, title: client.name, detail: "The next step with this client is overdue.",
    facts: [recorded("Next step", client.nextStep, CLIENT_RECORD), recorded("Was due", day(client.nextStepOn ?? today), CLIENT_RECORD)], missing: [], target: { kind: "client", id: client.id }, message: { kind: "client", clientId: client.id },
  }));
  const counts = [...(leads === null ? [] : [`${countOf(waiting.length, "lead")} ${waiting.length === 1 ? "has" : "have"} no answer yet`, `${quiet.length} answered ${quiet.length === 1 ? "one has" : "ones have"} nothing planned`]), `${countOf(overdue.length, "client")} ${overdue.length === 1 ? "has" : "have"} an overdue next step`];
  return {
    topic: "leads", title: "Leads to follow up", asOf: today, items: [...waiting, ...overdue, ...quiet], summary: `${counts.join(", ")}.`,
    missing: leads === null ? ["Your leads could not be read, so only clients are checked."] : [],
    notes: ["A lead counts as answered once somebody records a call, an email or a meeting. The automatic reply does not count."],
  };
}

// ---------------------------------------------------------------------------
// Compare this month with last month
// ---------------------------------------------------------------------------

const cents = (value: number): string => (value < 0 ? `-${money(-value / 100)}` : money(value / 100));

export function agencyPerformance(records: AssistantRecords, profit: AgencyMonthProfit | null): Answer {
  const { listings, valuations, today, isPartial } = records;
  const { title, beforeName, now, before, leftOut } = agencyMonth(listings, valuations, today);
  const monthDay = Number(today.slice(8));
  const row = (id: string, name: string, is: number, was: number, source: string, view: "valuations" | "listings" | "presentation"): AnswerItem => ({
    id, title: name, detail: is === was ? "The same as all of last month." : `${Math.abs(is - was)} ${is > was ? "more" : "fewer"} than in all of ${beforeName}.`,
    facts: [calculated(title, String(is), source), calculated(beforeName, String(was), source)], missing: [], target: { kind: "view", view },
  });
  const items = [
    row("approved", "Valuations approved", now.approved, before.approved, "The day of each approval", "valuations"),
    row("presentations", "Presentations created", now.presentations, before.presentations, "The day each was made", "presentation"),
    row("won", "Listings won", now.won, before.won, "The day each agreement was signed", "listings"),
    ...(profit === null ? [] : [{
      id: "profit", title: "Agency profit", detail: "From the deals and costs your owners entered.", target: { kind: "view" as const, view: "profit" as const },
      facts: [calculated(title, `${cents(profit.now.profit)} from ${countOf(profit.now.deals, "deal")}`, "Agent profit"), calculated(beforeName, `${cents(profit.before.profit)} from ${countOf(profit.before.deals, "deal")}`, "Agent profit")],
      missing: profit.now.incomplete + profit.before.incomplete === 0 ? [] : [`Figures for ${countOf(profit.now.incomplete + profit.before.incomplete, "deal")}`],
    }]),
  ];
  return {
    topic: "performance", title: `${title} against ${beforeName}`, asOf: today, items,
    summary: `So far this month: ${countOf(now.approved, "valuation")} approved, ${countOf(now.presentations, "presentation")} created and ${countOf(now.won, "listing")} won. In ${beforeName}: ${before.approved}, ${before.presentations} and ${before.won}.`,
    missing: [
      ...(leftOut.unsignedDay === 0 ? [] : [`${countOf(leftOut.unsignedDay, "signed listing")} without the day of the agreement`]),
      ...(leftOut.futureDay === 0 ? [] : [`${countOf(leftOut.futureDay, "signed listing")} with a day still to come`]),
      ...(leftOut.notSignedYet === 0 ? [] : [`${countOf(leftOut.notSignedYet, "lead or appointment", "leads or appointments")} with a signing day but not marked signed`]),
      ...(leftOut.undatedPresentations === 0 ? [] : [`${countOf(leftOut.undatedPresentations, "presentation")} without a day`]),
    ],
    notes: [`This month is ${daysText(monthDay)} old and is compared with a whole month.`, ...(isPartial ? ["It counts the work you can see, which may not be the whole agency's."] : [])],
  };
}

// ---------------------------------------------------------------------------
// Which comparable sales support this valuation?
// ---------------------------------------------------------------------------

function saleItem(sale: ValuationComparable, { property, id }: Valuation, isUsed: boolean): AnswerItem {
  const source = sale.source || "Source not named";
  const total = totalAdjustment(sale);
  const size = sale.sqft === null || property.sqft === null ? null : ((sale.sqft - property.sqft) / property.sqft) * PERCENT;
  return {
    id: sale.id, title: sale.address,
    detail: isUsed ? `Supports the range at ${money(adjustedPrice(sale))}.` : sale.kind === "asking" ? "For sale now. It shows the competition and does not count toward the range." : `Left out: ${sale.leftOutReason || "no usable price after adjustments"}.`,
    facts: [
      recorded(sale.kind === "sold" ? "Sold for" : "Asking", `${money(sale.price)}${sale.soldOn === null ? "" : `, ${day(sale.soldOn)}`}`, source),
      ...(sale.sqft === null ? [] : [recorded("Living area", `${sale.sqft.toLocaleString("en-US")} sq ft${size === null ? "" : Math.abs(size) < 0.5 ? ", the same size" : `, ${Math.abs(size).toFixed(0)}% ${size > 0 ? "larger" : "smaller"}`}`, source)]),
      ...(sale.bedrooms === null && sale.bathrooms === null ? [] : [recorded("Bedrooms and bathrooms", `${sale.bedrooms ?? "?"} and ${sale.bathrooms ?? "?"}`, source)]),
      ...(sale.distanceMiles === null ? [] : [recorded("Distance", `${sale.distanceMiles} miles`, source)]),
      ...(isUsed && sale.adjustments.length > 0 ? [estimate("Adjusted by", `${signed(total)}: ${sale.adjustments.map(({ amount, reason }) => `${reason} ${signed(amount)}`).join("; ")}`, "Your adjustments"), estimate("Adjusted price", money(adjustedPrice(sale)), YOUR_VALUATION)] : []),
    ],
    missing: [...(sale.kind === "sold" && sale.soldOn === null ? ["Sale date"] : []), ...(sale.sqft === null ? ["Living area"] : []), ...(sale.distanceMiles === null ? ["Distance"] : []), ...(sale.source === "" ? ["Source"] : [])],
    target: { kind: "valuation", id },
  };
}

export function comparableSupport(records: AssistantRecords, valuationId: string): Answer | null {
  const valuation = records.valuations.find(({ id }) => id === valuationId);
  if (valuation === undefined) return null;
  const used = usedSales(valuation);
  const usedIds = new Set(used.map(({ id }) => id));
  const value = valueRange(valuation);
  const evidence = evidenceOf(valuation, records.today);
  const byPrice = [...used].sort((a, b) => adjustedPrice(a) - adjustedPrice(b));
  return {
    topic: "comparables", title: `Comparable sales for ${valuation.property.address}`, asOf: records.today,
    summary: value.status === "ok"
      ? `${countOf(used.length, "sale")} support an estimated range of ${money(value.range.low)} to ${money(value.range.high)}. The evidence is ${evidence === null ? "not rated" : EVIDENCE_LEVELS[evidence.level].toLowerCase()}: ${evidence === null ? "" : evidenceReason(evidence)}`
      : `Only ${countOf(value.count, "sale")} can be used. A value range needs ${MIN_SALES}, so none is given.`,
    items: [...byPrice.map((sale) => saleItem(sale, valuation, true)), ...valuation.comparables.filter(({ id }) => !usedIds.has(id)).map((sale) => saleItem(sale, valuation, false))],
    missing: [...(value.status === "ok" ? [] : [`${countOf(MIN_SALES - value.count, "more sale")}`]), ...(valuation.property.sqft === null ? ["The living area of the property itself"] : []), ...(valuation.hasDataRights ? [] : ["Your confirmation that you may use this data"])],
    notes: [...(evidence?.rules.map(({ label, found, level }) => `${label}: ${found} (${EVIDENCE_LEVELS[level].toLowerCase()}).`) ?? []), ...adjustmentRemarks(valuation).map(({ text }) => text)],
  };
}

// ---------------------------------------------------------------------------
// Reviews of valuations and opportunities
// ---------------------------------------------------------------------------

/** What a reminder says for each kind of opportunity. A past client's is made from their own record. */
const REMINDERS: Record<Exclude<OpportunityKind, "past">, string> = {
  offer: "Answer the offer on", price: "Review the price of", marketing: "Review the marketing of", update: "Prepare the seller update for",
  valuation: "Prepare the valuation of", refresh: "Refresh the valuation of", ended: "Review the ended listing at",
  lead: "Answer the lead:", sales: "Check new comparable sales for", near: "Compare the new listings near", match: "Check the new matches for", share: "Look at your market share in",
};

const itemOf = (records: AssistantRecords, { id, kind, property, client, reason, evidence, source, asOf, nextStep, target }: DecidedOpportunity): AnswerItem => {
  const listing = target.kind === "listing" ? records.listings.find((one) => one.id === target.id) : undefined;
  // A colleague may work on these homes. The Opportunities page asks before it shows a way to reach anybody.
  const isCheckedThere = kind === "past" || kind === "ended";
  return {
    id, title: property, detail: reason, missing: [], target: isCheckedThere ? { kind: "view", view: "opportunities" } : target,
    facts: [...(client === null ? [] : [recorded("Client", client, CLIENT_RECORD)]), calculated("Evidence", evidence, `${source || "Source not named"}, ${day(asOf)}`), calculated("Next step", nextStep, "Evalative's rule for this kind")],
    reminder: kind === "past" ? undefined : { text: `${REMINDERS[kind]} ${property}`.slice(0, 140), dueOn: nextWorkday(records.today), propertyId: listing?.propertyId ?? null },
  };
};
const openOnes = ({ opportunities }: AssistantRecords): DecidedOpportunity[] => opportunities.filter((item) => !item.isDismissed && !item.isDone);

/** Valuations of open listings that are too old, and the day each of the others will be. */
export function valuationReviews(records: AssistantRecords): Answer {
  const { listings, valuations, today } = records;
  const due = openOnes(records).filter(({ kind }) => kind === "refresh");
  const ahead = listings.filter(isOpenListing).flatMap((listing): AnswerItem[] => {
    const presented = valuationForListing(valuations, listing);
    if (presented === null || presented.status.kind === "draft" || due.some(({ id }) => id === `refresh:${listing.id}`)) return [];
    const reviewOn = daysBefore(presented.status.on, -REFRESH_AFTER_DAYS);
    if (reviewOn < today) return [];
    const title = titleOf(records, listing.propertyId);
    return [{
      id: `ahead:${listing.id}`, title, detail: `Good until ${day(reviewOn)}.`, facts: [recorded("Approved", day(presented.status.on), YOUR_VALUATION), calculated("Review by", day(reviewOn), `${REFRESH_AFTER_DAYS} days after the approval`)], missing: [],
      target: { kind: "valuation", id: presented.valuation.id }, reminder: { text: `Review the valuation of ${title}`.slice(0, 140), dueOn: reviewOn, propertyId: listing.propertyId },
    }];
  });
  const drafts = sortValuations(valuations).filter(({ approval }) => approval === null).map((valuation): AnswerItem => ({
    id: `draft:${valuation.id}`, title: valuation.property.address, detail: "Not approved yet.", facts: [recorded("Last changed", day(localDay(new Date(valuation.updatedAt))), YOUR_VALUATION)], missing: approvalGaps(valuation).map(({ text }) => text), target: { kind: "valuation", id: valuation.id },
    reminder: { text: `Finish the valuation of ${valuation.property.address}`.slice(0, 140), dueOn: nextWorkday(today), propertyId: valuation.propertyId },
  }));
  return {
    topic: "valuation_reviews", title: "Valuations to review", asOf: today, items: [...due.map((item) => itemOf(records, item)), ...drafts, ...ahead], missing: [],
    summary: `${countOf(due.length, "valuation")} ${due.length === 1 ? "is" : "are"} more than ${REFRESH_AFTER_DAYS} days old, and ${countOf(drafts.length, "draft")} ${drafts.length === 1 ? "waits" : "wait"} for your approval.`,
    notes: [`A valuation of an open listing is due for a review ${REFRESH_AFTER_DAYS} days after its approval.`],
  };
}

export function opportunityReview(records: AssistantRecords): Answer {
  const items = openOnes(records);
  const undecided = items.filter(({ assignee, isSaved }) => assignee === null && !isSaved).length;
  return {
    topic: "opportunities", title: "Opportunities to review", asOf: records.today, items: items.map((item) => itemOf(records, item)), missing: [],
    summary: items.length === 0 ? "There is nothing to act on right now." : `${countOf(items.length, "opportunity", "opportunities")} in your records, ${undecided} of them not saved or assigned yet.`,
    notes: ["The same list as on the Opportunities page, where you save, assign, dismiss or finish each one."],
  };
}
