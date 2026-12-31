/**
 * lib/sellerUpdate.ts
 *
 * The weekly update for a seller whose home is for sale: the week on one
 * paper, from the agency's own records and the files it imported. It prints
 * on the same paper as the listing presentation, and "you" on it is the seller.
 *
 * The figures are kept with the listing as they were printed, so an earlier
 * update can be opened again after the records have moved on. Private notes and
 * buyers' names never get here, other brokers' homes are only counted, and
 * nothing that was looked up at the data provider is on it. Offer amounts and
 * net proceeds are added for one update at a time, when the agent asks for them.
 */

import type { ReportBranding } from "./api/client";
import { ACTIVITY_KIND_KEYS, ACTIVITY_PLURALS, MAX_UPDATE_NOTE_LENGTH, MAX_UPDATE_STEPS, MAX_UPDATE_STEP_LENGTH, OFFER_STATUSES, type BuyerActivity, type SellerUpdate } from "./buyerActivity";
import { daysText } from "./daysText";
import { emptySection, fileNameOf, money, netSection, preparer, text, type PresentationDocument, type PresentationSection } from "./listingPresentation";
import { daysOnMarket, tidy, type Listing, type TypicalDays } from "./listings";
import { missingCosts } from "./netSheet";
import { daysBefore } from "./marketRecords";
import { pricesSince } from "./priceHistory";
import { countText, countsSinceListed, countsText, recordedCounts, weekUpTo } from "./recordedActivity";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { SIMILAR_RULE, type CompetingHomes } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";

export const SELLER_UPDATE_TITLE = "Seller update";

export type SellerUpdateFigures = Omit<SellerUpdate, "id" | "note" | "steps">;
type OnPaper = Pick<Listing, "stage" | "listPrice" | "originalPrice" | "listedOn" | "activity" | "quietOn">;

const dayText = (day: string): string => formatAsOf(day) ?? day;
const fullStop = (line: string): string => (/[.!?]$/.test(line) ? line : `${line}.`);
const asSentence = (line: string): string => fullStop(`${line.charAt(0).toUpperCase()}${line.slice(1)}`);

/** Can have one: signed with the agency and not closed yet. */
export const canHaveUpdate = ({ stage }: Pick<Listing, "stage">): boolean => stage === "signed" || stage === "active" || stage === "under_contract";

/**
 * The figures of the week that ends today. `typical` has to be the agent's own
 * figure or the median of the agency's imported sales; one that was looked up
 * is left out here again, because it may not be handed to a client.
 */
export function sellerUpdateFigures(listing: OnPaper, typical: TypicalDays | null, competing: CompetingHomes | null, today: string): SellerUpdateFigures {
  const week = weekUpTo(today);
  // Once it is under contract the count has stopped, and the day it did may not be known.
  const days = listing.stage === "active" ? daysOnMarket(listing, today) : null;
  const shown = days === null || typical === null || typical.kind === "lookup" ? null : typical;
  return {
    on: today, ...week,
    listPrice: listing.listPrice,
    ...(listing.listedOn !== null && { listedOn: listing.listedOn }),
    ...(listing.originalPrice !== undefined && { originalPrice: listing.originalPrice }),
    daysOnMarket: days,
    typicalDays: shown?.days ?? null,
    typicalBasis: shown === null ? "" : shown.kind === "entered" ? "entered by your agent" : shown.basis,
    week: recordedCounts(listing, week),
    sinceListed: countsSinceListed(listing, today),
    competing: competing === null || competing.asOf === null ? null : { count: competing.current.length, reduced: competing.current.filter(({ cut }) => cut !== null).length, asOf: competing.asOf },
  };
}

/** The next steps as typed, one on each line. */
export function readSteps(typed: string): { steps: string[] } | { error: string } {
  const steps = typed.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line !== "");
  if (steps.length > MAX_UPDATE_STEPS) return { error: `Keep it to ${MAX_UPDATE_STEPS} steps. You have ${steps.length}.` };
  if (steps.some((step) => step.length > MAX_UPDATE_STEP_LENGTH)) return { error: `Keep each step under ${MAX_UPDATE_STEP_LENGTH} characters.` };
  return { steps };
}

export const sellerUpdateOf = (figures: SellerUpdateFigures, id: string, note: string, steps: readonly string[]): SellerUpdate =>
  ({ ...figures, id, note: note.trim().slice(0, MAX_UPDATE_NOTE_LENGTH), steps: steps.map((step) => tidy(step, MAX_UPDATE_STEP_LENGTH)) });

// ---------------------------------------------------------------------------
// The paper
// ---------------------------------------------------------------------------

/** What is on this one update alone, and not kept with it. */
export interface UpdateExtras {
  offerAmounts: boolean;
  netProceeds: boolean;
}
export const NO_EXTRAS: UpdateExtras = { offerAmounts: false, netProceeds: false };

export interface SellerUpdateInput {
  update: SellerUpdate;
  listing: Pick<Listing, "agent" | "priceHistory" | "activity" | "costs">;
  extras: UpdateExtras;
  property: { title: string; locality: string };
  client: { name: string; isUnnamed?: true } | null;
  branding: ReportBranding | null;
  isSample: boolean;
}

type Part = Omit<PresentationSection, "number">;
type Row = PresentationSection["rows"][number];
const part = (title: string, content: Partial<Part>): Part => {
  const { number: _none, ...empty } = emptySection(0, title);
  return { ...empty, ...content };
};

/** The day it went on the market as the update knew it: the listing may have come back on another one since. An update from before the day was kept still has the days counted from it. */
const listedDay = ({ on, listedOn, daysOnMarket: days }: SellerUpdate): string | null => listedOn ?? (days === null ? null : daysBefore(on, days));

/** Every change of the list price while it was for sale, up to the day of the update. */
function priceRows({ update, listing }: SellerUpdateInput): Row[] {
  const prices = pricesSince(listing.priceHistory ?? [], listedDay(update)).filter(({ on }) => on === null || on <= update.on);
  return prices.flatMap(({ on, price }, index): Row[] =>
    (index === 0 || on === null ? [] : [{ label: `Price changed on ${dayText(on)}${on >= update.from ? ", this week" : ""}`, value: money(price), note: `Before: ${money(prices[index - 1].price)}.` }]));
}

function listingPart(input: SellerUpdateInput): Part {
  const { listPrice, originalPrice, daysOnMarket: days, typicalDays, typicalBasis } = input.update;
  const listedOn = listedDay(input.update);
  return part("Your listing", {
    rows: [
      { label: "List price", value: listPrice === null ? "Not set" : money(listPrice) },
      ...(originalPrice === undefined || originalPrice === listPrice ? [] : [{ label: "First listed for", value: money(originalPrice) }]),
      ...priceRows(input),
      ...(days === null ? [] : [{ label: "Days on market", value: days.toLocaleString("en-US"), ...(listedOn !== null && { note: `Listed on ${dayText(listedOn)}.` }) }]),
      ...(typicalDays === null ? [] : [{ label: "Typical days on market nearby", value: typicalDays.toLocaleString("en-US"), note: asSentence(typicalBasis) }]),
    ],
  });
}

const offerNote = ({ status, answerBy }: BuyerActivity): string => `${OFFER_STATUSES[status ?? "open"]}${status === "open" && answerBy !== undefined ? `, to be answered by ${dayText(answerBy)}` : ""}.`;

/** Only when the agent asked for them, and never with a name or the agent's note. */
function offerRows({ update, listing, extras }: SellerUpdateInput): Row[] {
  if (!extras.offerAmounts) return [];
  const listedOn = listedDay(update);
  return (listing.activity ?? [])
    .filter(({ kind, on, amount }) => kind === "offer" && amount !== undefined && on <= update.on && (listedOn === null || on >= listedOn))
    .sort((a, b) => a.on.localeCompare(b.on) || a.recordedAt.localeCompare(b.recordedAt))
    .map((offer) => ({ label: `Offer received ${dayText(offer.on)}`, value: money(offer.amount ?? 0), note: offerNote(offer) }));
}

/** The count since it was listed is also missing where that day is not known, so "yet" is said only when nothing was recorded at all. */
const nothingText = ({ update, listing }: SellerUpdateInput): string =>
  ((listing.activity ?? []).some(({ on }) => on <= update.on) ? "Nothing was recorded this week." : "No inquiries, showings or offers have been recorded yet.");

function buyersPart(input: SellerUpdateInput): Part {
  const { week, sinceListed } = input.update;
  return part("Buyers", {
    lines: week === null && sinceListed === null ? [nothingText(input)] : [],
    rows: offerRows(input),
    tables: week === null && sinceListed === null ? [] : [{
      caption: "Inquiries, showings and offers",
      columns: [text("Kind"), { label: "This week", isNumeric: true }, ...(sinceListed === null ? [] : [{ label: "Since it was listed", isNumeric: true }])],
      rows: ACTIVITY_KIND_KEYS.map((kind) => [ACTIVITY_PLURALS[kind], countText(week, kind), ...(sinceListed === null ? [] : [countText(sinceListed, kind)])]),
    }],
    notes: ["As recorded by your agency."],
  });
}

function competingPart({ update: { competing } }: SellerUpdateInput): Part[] {
  if (competing === null) return [];
  const { count, reduced, asOf } = competing;
  return [part("Similar homes for sale", {
    rows: [
      { label: "Similar homes for sale nearby", value: count.toLocaleString("en-US"), note: `Counted from files up to ${dayText(asOf)}.` },
      { label: "Of these, asking less than before", value: reduced === 0 ? "None known" : `${reduced} of ${count}` },
    ],
    notes: [SIMILAR_RULE],
  })];
}

/** Without a price, or with a cost missing, there is nothing to print. */
export const canShowNet = ({ listPrice, costs }: Pick<Listing, "listPrice" | "costs">): boolean => listPrice !== null && missingCosts(costs).length === 0;

function netPart({ update: { listPrice }, listing: { costs }, extras }: SellerUpdateInput): Part[] {
  if (!extras.netProceeds || listPrice === null || !canShowNet({ listPrice, costs })) return [];
  const sale = { listing: { prices: { low: null, middle: null, high: null }, listPrice, costs }, property: { livingAreaSqft: null }, comparables: [] };
  const { number: _none, ...section } = netSection(sale, [{ label: "At the list price", price: listPrice }]);
  return [section];
}

function agentPart({ update: { note, steps } }: SellerUpdateInput): Part[] {
  const lines = note.split("\n").map((line) => line.trim()).filter((line) => line !== "");
  return [
    ...(lines.length === 0 ? [] : [part("From your agent", { lines })]),
    ...(steps.length === 0 ? [] : [part("Next steps", { steps })]),
  ];
}

function sourcesOf({ update }: SellerUpdateInput): string[] {
  return [
    "List price, dates, inquiries, showings and offers: your agency's own records.",
    ...(update.typicalDays === null ? [] : [`Typical days on market: ${fullStop(update.typicalBasis)}`]),
    ...(update.competing === null ? [] : [`Similar homes for sale: files imported by your agency, up to ${dayText(update.competing.asOf)}. They may not be every home for sale.`]),
  ];
}

export function buildSellerUpdate(input: SellerUpdateInput): PresentationDocument {
  const { update, listing, property, client, branding, isSample } = input;
  const parts = [listingPart(input), buyersPart(input), ...competingPart(input), ...netPart(input), ...agentPart(input)];
  return {
    title: `${SELLER_UPDATE_TITLE}, ${dayText(update.from)} to ${dayText(update.to)}`,
    fileName: fileNameOf(property.title, new Date(`${update.on}T12:00:00`), isSample, "seller-update"),
    agencyName: branding?.agency_name || null,
    preparedOn: dayText(update.on),
    isSample,
    address: property.title,
    locality: property.locality,
    facts: "",
    preparedFor: client === null || client.isUnnamed || client.name === "" ? null : client.name,
    ...preparer(branding, listing.agent),
    sections: parts.map((section, index) => ({ ...section, number: index + 1 })),
    sources: sourcesOf(input),
    disclaimer: REPORT_DISCLAIMER,
    gaps: [],
  };
}

// ---------------------------------------------------------------------------
// The email
// ---------------------------------------------------------------------------

/** Some mail programs cut a longer one off when it is handed to them. */
export const LONG_MESSAGE = 1200;

/** The same week as an email for the agent to look over and send. Without offer amounts and net proceeds: those are on the paper only. */
export function sellerUpdateMessage(update: SellerUpdate, title: string, clientName: string, sender: string): { subject: string; body: string } {
  const { listPrice, daysOnMarket: days, typicalDays, typicalBasis, week, competing, note, steps } = update;
  const facts = [
    ...(listPrice === null ? [] : [`List price: ${money(listPrice)}`]),
    ...(days === null ? [] : [`On the market for ${daysText(days)}${typicalDays === null ? "" : `. Typical nearby: ${daysText(typicalDays)} (${typicalBasis})`}`]),
    ...(week === null ? [] : [`This week: ${countsText(week)}`]),
    ...(competing === null ? [] : [`Similar homes for sale in the files we imported, up to ${dayText(competing.asOf)}: ${competing.count}${competing.reduced === 0 ? "" : `, ${competing.reduced} of them asking less than before`}`]),
  ];
  const parts = [
    clientName === "" ? "Hello," : `Hello ${clientName},`,
    `Here is the update for ${title}, ${dayText(update.from)} to ${dayText(update.to)}.`,
    note,
    facts.map((fact) => `- ${fact}`).join("\n"),
    steps.length === 0 ? "" : `Next steps:\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`,
    sender,
  ];
  return { subject: `${SELLER_UPDATE_TITLE} for ${title}`, body: parts.filter((entry) => entry !== "").join("\n\n") };
}
