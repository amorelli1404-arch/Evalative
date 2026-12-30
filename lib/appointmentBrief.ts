/**
 * lib/appointmentBrief.ts
 *
 * What an agent reads before a listing appointment, on the paper of the
 * listing presentation: the appointment, the home and its past, the value
 * range or the closest sales, the list prices, similar homes, the area, what
 * to ask and what is still missing. Nothing in it is new: every figure comes
 * from the function that works it out elsewhere in the dashboard.
 *
 * It is for the agency only. It names a client's contact details and other
 * brokers' listings, so every part is marked, it is never prepared "for"
 * anybody, and it is never offered as a private link. The private notes of
 * the listing and of the client are not printed here either.
 */

import { appointmentHome, appointmentWork, brokerRecord, brokerText, listText, valuationStanding, type AppointmentHome, type AppointmentWork, type HomeRecord } from "./appointmentPrep";
import { NO_AREA, areaMarket, closestSalesSection, dayText, similarHomesSection } from "./appointmentBriefMarket";
import type { ReportBranding } from "./api/client";
import type { Client } from "./clients";
import { NO_HISTORY, homeHistory } from "./homeHistory";
import { emptySection, factsLine, figure, fileNameOf, money, orNotGiven, preparer, pricedOptions, text, whole, type PresentationDocument, type PresentationSection, type PricedOption } from "./listingPresentation";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS, stageText, type Listing } from "./listings";
import { homeAreaOf, type MarketRecord } from "./marketRecords";
import { missingCosts, netSheet, type NetSheetCosts } from "./netSheet";
import { readPropertyType } from "./propertyTypes";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { EVIDENCE_LEVELS, adjustedPrice, evidenceOf, evidenceReason, placeInRange, usedSales, valueRange, type ValueRange } from "./valuationRange";
import type { Valuation, ValuationContent } from "./valuations";

export const BRIEF_TITLE = "Appointment brief";
const MARK = { label: "For your agency only", text: "FOR YOUR AGENCY ONLY: it has your client's contact details and other brokers' listings in it. Do not hand it over or leave it at the home." };
const SAMPLE_BANNER = "SAMPLE DATA: the property, the client and every figure here are made up.";
const NOT_ON_FILE = "Not on file";
/** A home's whole past can be long; the newest part of it is what comes up. */
const SHOWN_EVENTS = 12;

/** About the home, the sale and the agreement. Never about the people in the home or in the area. */
export const SELLER_QUESTIONS: readonly string[] = [
  "When would you like to move, and is any date fixed?",
  "What price do you have in mind, and what is it based on?",
  "Is there a mortgage or another loan on the home, and about how much is left to pay?",
  "What work was done on the home, when, and were there permits for it?",
  "What needs repair, and what would a buyer have to know about?",
  "What stays with the home, and what are you taking with you?",
  "Are there HOA fees, leases, easements or liens on the home?",
  "Who is on the title and has to sign?",
  "Is an agreement with another broker still running, or was the home listed before?",
  "What matters most to you in this sale: the price, the date or how certain it is?",
  "How and how often would you like to hear from me?",
];

export interface AppointmentBriefInput {
  listing: Listing;
  /** The saved property; null while it is not on hand. */
  record: HomeRecord | null;
  listings: readonly Listing[];
  clients: readonly Client[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  recordOf: (propertyId: string | null) => HomeRecord | null;
  /** In place of a client who is named and not on the list, where a colleague may have them. */
  missingClient: string;
  branding: ReportBranding | null;
  /** The agent's own day, YYYY-MM-DD. */
  today: string;
  generatedOn: Date;
  isSample: boolean;
}

interface Brief extends AppointmentBriefInput {
  home: AppointmentHome;
  work: AppointmentWork;
  client: Client | null;
  range: ValueRange | null;
  prices: PricesOf;
}

type Row = PresentationSection["rows"][number];

// ---------------------------------------------------------------------------
// The appointment and the home
// ---------------------------------------------------------------------------

function clientRows({ client, listing, missingClient }: Brief): Row[] {
  if (client === null) return [{ label: "Client", value: listing.clientId === null ? "None chosen" : missingClient }];
  if (client.isUnnamed || client.name === "") return [{ label: "Client", value: "Name left off reports, as you chose" }];
  return [
    { label: "Client", value: client.name },
    ...(client.phone === "" ? [] : [{ label: "Phone", value: client.phone }]),
    ...(client.email === "" ? [] : [{ label: "Email", value: client.email }]),
  ];
}

function appointmentSection(brief: Brief): PresentationSection {
  const { listing } = brief;
  return {
    ...emptySection(0, "The appointment"),
    rows: [
      ...clientRows(brief),
      { label: "Day", value: listing.appointmentOn === null ? "Not set" : dayText(listing.appointmentOn) },
      { label: "Agent", value: agentOf(brief) || "Not entered" },
      { label: "Stage", value: stageText(listing) },
    ],
  };
}

const agentOf = ({ listing, work }: Brief): string => listing.agent || (work.valuation?.agent ?? "");

interface HomeFact {
  label: string;
  value: string | null;
}

const factsOf = ({ sqft, bedrooms, bathrooms, propertyType, yearBuilt }: AppointmentHome): HomeFact[] => [
  { label: "Living area", value: sqft === null ? null : `${whole(sqft)} sq ft` },
  { label: "Bedrooms", value: bedrooms === null ? null : String(bedrooms) },
  { label: "Bathrooms", value: bathrooms === null ? null : String(bathrooms) },
  { label: "Type of home", value: readPropertyType(propertyType) ?? (propertyType || null) },
  { label: "Year built", value: yearBuilt === null ? null : String(yearBuilt) },
];

function homeSection({ home }: Brief): PresentationSection {
  const facts = factsOf(home);
  const missing = facts.filter(({ value }) => value === null).map(({ label }) => label.toLowerCase());
  return {
    ...emptySection(0, "The home"),
    rows: facts.map(({ label, value }) => ({ label, value: value ?? NOT_ON_FILE })),
    lines: [
      ...(missing.length === 0 ? [] : [`Find out at the home: ${listText(missing)}. ${missing.length === 1 ? "It is" : "They are"} not on file.`]),
      ...(missing.length === facts.length ? [] : ["Confirm the figures below with your client."]),
    ],
    notes: ["Condition, features and work done are not in this brief. Write down what you see, because the adjustments in the valuation rest on it."],
  };
}

function historySection({ home, listing, listings, clients, marketRecords, recordOf }: Brief): PresentationSection {
  const events = homeHistory(home, { marketRecords, listings, clients, recordOf, exceptListingId: listing.id });
  const section = emptySection(0, "What your records say about its past");
  if (events.length === 0) return { ...section, lines: [NO_HISTORY] };
  return {
    ...section,
    tables: [{
      caption: events.length > SHOWN_EVENTS ? `The newest ${SHOWN_EVENTS} of ${events.length} entries` : "The newest first",
      columns: [text("Day"), text("What"), text("Source"), text("Detail")],
      rows: events.slice(0, SHOWN_EVENTS).map(({ on, what, detail, source, isPossibleMatch }) => [on === null ? "Not known" : dayText(on), `${what}${isPossibleMatch ? " (may be this home)" : ""}`, source, detail || "None"]),
    }],
    notes: [
      ...(events.some(({ isPossibleMatch }) => isPossibleMatch) ? ["A file names a home by its address only, so a match may be this home."] : []),
      "This is not a full listing history.",
    ],
  };
}

// ---------------------------------------------------------------------------
// The value and the prices
// ---------------------------------------------------------------------------

/** The day of the approved copy the figures come from, once the valuation says something else. */
const outdatedOn = ({ presented }: AppointmentWork): string | null => (presented?.status.kind === "outdated" ? dayText(presented.status.on) : null);

function rangeSection(content: ValuationContent, { low, midpoint, high, count }: ValueRange, { work, today }: Brief): PresentationSection {
  const { presented } = work;
  const oldDay = outdatedOn(work);
  const evidence = evidenceOf({ ...content, approvedOn: presented === null || presented.status.kind === "draft" ? null : presented.status.on }, today);
  return {
    ...emptySection(0, "Value range and evidence"),
    rows: [
      { label: "Estimated value range", value: `${money(low)} to ${money(high)}`, note: `From ${count} adjusted sales. The midpoint is ${money(midpoint)}.` },
      ...(evidence === null ? [] : [{ label: "Evidence", value: EVIDENCE_LEVELS[evidence.level], note: evidenceReason(evidence) }]),
      { label: "Valuation", value: valuationStanding(work), ...(oldDay !== null && { note: `The range and the sales here are as you approved them on ${oldDay}.` }) },
    ],
    tables: [{
      caption: "The sales behind it",
      columns: [text("Address"), text("Sold on"), figure("Sq ft"), figure("Sold for"), figure("Adjusted price"), text("Source")],
      rows: usedSales(content).map((sale) => [sale.address, dayText(sale.soldOn), orNotGiven(sale.sqft, whole), money(sale.price), money(adjustedPrice(sale)), sale.source || "Not named"]),
    }],
    notes: ["A comparative market analysis, not an appraisal."],
  };
}

interface PricesOf {
  options: PricedOption[];
  costs: NetSheetCosts;
  /** Why each price, in the agent's words. */
  reasons: string[];
  from: "valuation" | "listing";
}

/** The three prices of the valuation, or those of the listing while the valuation has none. */
function pricesOf(listing: Listing, { presented, valuation }: AppointmentWork): PricesOf {
  const content = presented?.content ?? valuation;
  const valued = content === null ? [] : PRICE_OPTION_KEYS.flatMap((key) => {
    const price = content.prices[key];
    return price === null ? [] : [{ label: `${PRICE_OPTIONS[key]}${content.recommended === key ? " (you recommend it)" : ""}`, price, reason: content.priceNotes?.[key] }];
  });
  if (content === null || valued.length === 0) {
    const options = pricedOptions(listing);
    return { options, costs: options.length === 0 && content !== null ? content.costs : listing.costs, reasons: [], from: "listing" };
  }
  return {
    options: valued.map(({ label, price }) => ({ label, price })), costs: content.costs, from: "valuation",
    reasons: valued.flatMap(({ label, reason }) => (reason === undefined ? [] : [`${label}: ${reason}`])),
  };
}

/** A cost that is missing gives no figure at all, never a zero. */
function netText(price: number, costs: NetSheetCosts): string {
  const result = netSheet(price, costs);
  if (result.status !== "ok") return "Not worked out";
  return result.sheet.isShortfall ? `Would owe ${money(-result.sheet.net)}` : money(result.sheet.net);
}

function pricesSection({ prices: { options, costs, reasons, from }, range, work }: Brief): PresentationSection {
  const section = emptySection(0, "List prices and estimated net proceeds");
  if (options.length === 0) return { ...section, lines: ["No list prices are entered yet."] };
  const missing = missingCosts(costs);
  const oldDay = outdatedOn(work);
  return {
    ...section,
    tables: [{
      caption: "What your client would keep at each price",
      columns: [text("Option"), figure("List price"), figure("Estimated net"), text("Beside the value range")],
      rows: options.map(({ label, price }) => [label, money(price), netText(price, costs), range === null ? "No range yet" : placeInRange(price, range)]),
    }],
    notes: [
      ...reasons,
      missing.length === 0 ? "The net is what is left if it sells at that price, after the costs you entered. It is an estimate, not a settlement statement." : `The net needs these costs: ${listText(missing.map((cost) => cost.toLowerCase()))}.`,
      from === "valuation" ? `Prices and costs are from the valuation${oldDay === null ? "" : ` as you approved it on ${oldDay}`}.` : "Prices and costs are from the listing.",
    ],
  };
}

// ---------------------------------------------------------------------------
// What to ask, and what is still open
// ---------------------------------------------------------------------------

const questionsSection = (): PresentationSection => ({
  ...emptySection(0, "Questions for the seller"),
  steps: [...SELLER_QUESTIONS],
  notes: ["Keep to the home, the sale and the agreement. Do not ask or talk about the kind of people who live nearby or who might buy."],
});

function openSection({ work }: Brief): PresentationSection {
  const section = emptySection(0, "Before you can approve the valuation");
  if (work.gaps.length === 0) return { ...section, lines: [work.valuation === null ? "No valuation is started for this home." : valuationStanding(work)] };
  return { ...section, steps: work.gaps.map(({ text: gap }) => `${gap}.`) };
}

function missingSection({ listing, home, range, prices, marketRecords }: Brief): PresentationSection {
  const missing = [
    ...(listing.appointmentOn === null ? ["The day of the appointment. Set it on the listing."] : []),
    ...(listing.clientId === null ? ["The client. Choose one on the listing."] : []),
    ...factsOf(home).filter(({ value }) => value === null).map(({ label }) => `${label}.`),
    ...(homeAreaOf(home) === null ? [NO_AREA] : []),
    ...(marketRecords.length === 0 ? ["Sales and homes for sale. Import a file under Market."] : []),
    ...(range === null ? ["A value range."] : []),
    ...(prices.options.length === 0 ? ["List prices."] : []),
    ...missingCosts(prices.costs).map((cost) => `${cost}.`),
  ];
  return {
    ...emptySection(0, "What this brief does not have"),
    ...(missing.length === 0 ? { lines: ["Everything it looks for is on file."] } : { steps: missing }),
    notes: ["Your notes, and what the owner wrote in an inquiry, are left out of every paper. Read them on the listing, the client and the lead."],
  };
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

function brokerSection({ home, marketRecords }: Brief): PresentationSection[] {
  const record = brokerRecord(marketRecords, home);
  return record === null ? [] : [{ ...emptySection(0, "Check this first"), lines: [brokerText(record)] }];
}

function sectionsOf(brief: Brief, area: PresentationSection): PresentationSection[] {
  const { home, work, range, marketRecords, today } = brief;
  const value = work.presented === null || range === null ? closestSalesSection(home, marketRecords, today) : rangeSection(work.presented.content, range, brief);
  return [
    ...brokerSection(brief), appointmentSection(brief), homeSection(brief), historySection(brief), value, pricesSection(brief),
    similarHomesSection(home, marketRecords, today), area, questionsSection(), openSection(brief), missingSection(brief),
  ].map((section, index) => ({ ...section, number: index + 1 }));
}

/** Null when nothing is on hand about the home. */
export function buildAppointmentBrief(input: AppointmentBriefInput): PresentationDocument | null {
  const { listing, record, clients, valuations, marketRecords, branding, today, generatedOn, isSample } = input;
  const work = appointmentWork(valuations, listing);
  const home = appointmentHome(record, work);
  if (home === null) return null;
  const result = work.presented === null ? null : valueRange(work.presented.content);
  const brief: Brief = { ...input, home, work, client: clients.find(({ id }) => id === listing.clientId) ?? null, range: result?.status === "ok" ? result.range : null, prices: pricesOf(listing, work) };
  const area = areaMarket(home, marketRecords, today);
  return {
    title: BRIEF_TITLE,
    mark: MARK,
    sampleBanner: SAMPLE_BANNER,
    fileName: fileNameOf(home.title, generatedOn, isSample, "agency-only-appointment-brief"),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: home.title,
    locality: home.locality,
    facts: factsLine({ title: home.title, locality: home.locality, livingAreaSqft: home.sqft, bedrooms: home.bedrooms, bathrooms: home.bathrooms }),
    preparedFor: null,
    ...preparer(branding, agentOf(brief)),
    sections: sectionsOf(brief, area.section),
    sources: ["Appointment, client, property, prices and costs: your agency's own records.", "Past of the home, sales and homes for sale: the source and day beside each one.", ...area.sources],
    disclaimer: `For preparation only. ${REPORT_DISCLAIMER}`,
    gaps: [],
  };
}
