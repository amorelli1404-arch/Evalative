/**
 * lib/agencyAssistant/buyers.ts
 *
 * Which buyers a property may suit: people who asked about it, and clients and
 * leads who want to buy. Only what they said about the home itself counts. What
 * a client looks for is read from their record by the rule the listing page uses
 * (lib/buyerMatch.ts), and only without one from notes and messages: the
 * address, the price and the bedrooms. Nothing about who somebody is, their
 * family or where people like them live is looked at (fair housing), and what
 * nobody wrote down is listed as missing instead of being guessed.
 */

import type { Lead } from "../api/leads";
import { checkWishes, listedHome, type ListedHome } from "../buyerMatch";
import type { BuyerWishes } from "../buyerWishes";
import { CLIENT_GOALS, type Client } from "../clients";
import { listingOfProperty } from "../listings";
import { addressKey } from "../valuations";
import { countOf, day, money, propertyOf, type AssistantRecords } from "./context";
import type { Answer, AnswerItem, Fact } from "./types";
import { localDay } from "../followUps";

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const BEDROOMS = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight)(?:\s*\+)?[\s-]*(?:bed(?:room)?s?|br|bd)\b/i;
/** A price only where the words around it say it is their limit. */
const BUDGET = /\b(?:budget(?:\s+(?:is|of|up to|around|about))?|up to|under|below|max(?:imum)?(?:\s+of)?|no more than|at most)\s*:?\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|m|million)?\b/i;
const LOWEST_PRICE = 10_000;

export function bedroomsWanted(text: string): number | null {
  const found = BEDROOMS.exec(text)?.[1].toLowerCase();
  if (found === undefined) return null;
  const word = NUMBER_WORDS.indexOf(found);
  return word >= 0 ? word : Number(found);
}

export function budgetIn(text: string): number | null {
  const found = BUDGET.exec(text);
  if (found === null) return null;
  const unit = found[2]?.toLowerCase() ?? "";
  const value = Number(found[1].replace(/,/g, "")) * (unit.startsWith("k") || unit === "thousand" ? 1_000 : unit.startsWith("m") ? 1_000_000 : 1);
  return value >= LOWEST_PRICE ? value : null;
}

/** The street address as it is compared, without a unit. */
const streetOf = (address: string): string => addressKey(address).split("|")[0];

/** Whether a text names this address, however its street is shortened. */
export function namesAddress(text: string, address: string): boolean {
  const street = streetOf(address);
  // A street without a number says too little to be sure.
  if (!/^\d/.test(street)) return false;
  return ` ${streetOf(text.replace(/,/g, " "))} `.includes(` ${street} `);
}

const wantsToSell = (text: string): boolean => /\b(sell|selling|sale of my|my home worth|home worth|list my)\b/i.test(text);
const wantsToBuy = (text: string): boolean => /\b(buy|buying|purchase|looking for|need|move|moving|see it|showing|tour|for sale|available)\b/i.test(text);

interface Home {
  title: string;
  price: number | null;
  bedrooms: number | null;
}

interface Standing {
  facts: Fact[];
  missing: string[];
  fits: number;
  misses: number;
}

/** What somebody wrote about price and bedrooms, held against the home. */
function compare(text: string, source: string, home: Home): Standing {
  const [budget, bedrooms] = [budgetIn(text), bedroomsWanted(text)];
  const isWithin = budget === null || home.price === null ? null : home.price <= budget;
  const hasRooms = bedrooms === null || home.bedrooms === null ? null : home.bedrooms >= bedrooms;
  return {
    facts: [
      ...(budget === null ? [] : [{ label: "Budget they gave", value: `${money(budget)}${isWithin === null ? "" : isWithin ? ", the price is within it" : `, the price is ${money((home.price as number) - budget)} over`}`, basis: "calculated" as const, source }]),
      ...(bedrooms === null ? [] : [{ label: "Bedrooms they asked for", value: `${bedrooms}${hasRooms === null ? "" : `, this home has ${home.bedrooms}`}`, basis: "calculated" as const, source }]),
    ],
    missing: [...(budget === null ? ["Budget"] : []), ...(bedrooms === null ? ["Bedrooms wanted"] : [])],
    fits: [isWithin, hasRooms].filter((one) => one === true).length,
    misses: [isWithin, hasRooms].filter((one) => one === false).length,
  };
}

/** What was noted under "What they look for", held against the home as on the listing page. */
function compareWishes(wishes: BuyerWishes, home: ListedHome): Standing {
  const checks = checkWishes(wishes, home);
  const has = (state: "met" | "notMet"): number => checks.filter((check) => check.state === state).length;
  return {
    facts: checks.map(({ label, wanted, home: found, state }) => ({ label: `${label} they look for`, value: `${wanted}. This home: ${found}${state === "notMet" ? ", which does not fit" : ""}`, basis: "calculated" as const, source: `Client record, noted ${day(wishes.notedOn)}` })),
    missing: checks.filter(({ state }) => state === "unknown").map(({ label }) => `Whether the ${label.toLowerCase()} fits`),
    fits: has("met"), misses: has("notMet"),
  };
}

const ASKED = 0;
const FITS = 1;
const UNKNOWN = 2;
const MISSES = 3;
type Rank = typeof ASKED | typeof FITS | typeof UNKNOWN | typeof MISSES;
const REASONS: Record<Rank, string> = {
  [ASKED]: "Asked about this home.",
  [FITS]: "What they asked for fits this home.",
  [UNKNOWN]: "Wants to buy. Not enough is on record to say whether this home fits.",
  [MISSES]: "Something they asked for does not fit this home.",
};
const rankOf = (hasAsked: boolean, { fits, misses }: Standing): Rank => (hasAsked ? ASKED : misses > 0 ? MISSES : fits > 0 ? FITS : UNKNOWN);

export function matchingBuyers(records: AssistantRecords, propertyId: string): Answer | null {
  const property = propertyOf(records, propertyId);
  if (property === null) return null;
  const listing = listingOfProperty(records.listings, propertyId);
  const home: Home = { title: property.title, price: listing?.listPrice ?? null, bedrooms: property.bedrooms };
  const listed = listedHome(listing ?? { propertyId, clientId: null, listPrice: null }, property, records.valuations);
  const leads = (records.leads ?? []).filter(({ status }) => status !== "spam");
  const wordsOf = (lead: Lead): string => lead.messages.flatMap(({ message }) => (message === null ? [] : [message])).join(" ");
  const asksFor = (lead: Lead): boolean => namesAddress(wordsOf(lead), home.title) || (lead.property_address !== null && namesAddress(lead.property_address, home.title));
  const leadOf = (client: Client): Lead | undefined => leads.find(({ client_key: key }) => key === encodeURIComponent(client.id));

  const isBuyer = ({ id, goal, stage, buying, doNotContact }: Client): boolean => (goal === "buy" || goal === "invest" || buying !== undefined) && stage !== "closed" && doNotContact !== true && id !== listing?.clientId;
  const clients = records.clients.filter(isBuyer).map((client): { rank: Rank; item: AnswerItem } => {
    const lead = leadOf(client);
    const said = [client.notes, lead === undefined ? "" : wordsOf(lead)].join(" ");
    const standing = client.buying !== undefined && listed !== null ? compareWishes(client.buying, listed) : compare(said, client.notes === "" ? "Their message" : "Client notes", home);
    const { cashAvailable } = records.affordabilityOf(client.id);
    const rank = rankOf(lead !== undefined && asksFor(lead) && !wantsToSell(wordsOf(lead)), standing);
    return {
      rank,
      item: {
        id: `client:${client.id}`, title: client.name, detail: REASONS[rank],
        facts: [
          ...(client.goal === "unsure" ? [] : [{ label: "Wants to", value: CLIENT_GOALS[client.goal], basis: "recorded" as const, source: "Client record" }]), ...standing.facts,
          ...(cashAvailable > 0 ? [{ label: "Cash available", value: money(cashAvailable), basis: "recorded" as const, source: "Client record" }] : []),
          ...(client.notes === "" ? [] : [{ label: "Private notes", value: client.notes, basis: "recorded" as const, source: "Client record. Not for the client." }]),
        ],
        missing: standing.missing, target: { kind: "client", id: client.id }, message: { kind: "client", clientId: client.id },
      },
    };
  });
  const known = new Set(records.clients.map(({ id }) => encodeURIComponent(id)));
  const others = leads.filter(({ client_key: key }) => key === null || !known.has(key)).flatMap((lead): { rank: Rank; item: AnswerItem }[] => {
    const said = wordsOf(lead);
    // Whoever wants to sell gave the address of their own home.
    if (lead.status === "closed" || wantsToSell(said) || !(asksFor(lead) || wantsToBuy(said))) return [];
    const standing = compare(said, "Their message", home);
    const rank = rankOf(asksFor(lead), standing);
    return [{
      rank,
      item: {
        id: `lead:${lead.id}`, title: lead.name, detail: REASONS[rank],
        facts: [{ label: "Their message", value: said || "No message", basis: "recorded", source: `Lead, ${day(localDay(new Date(lead.created_at)))}` }, ...standing.facts],
        missing: standing.missing, target: { kind: "lead", id: lead.id }, message: { kind: "lead", leadId: lead.id },
      },
    }];
  });
  const ranked = [...clients, ...others].sort((a, b) => a.rank - b.rank || a.item.title.localeCompare(b.item.title));
  const count = (rank: Rank): number => ranked.filter((entry) => entry.rank === rank).length;
  return {
    topic: "buyers", title: `Buyers for ${home.title}`, asOf: records.today, items: ranked.map(({ item }) => item),
    summary: ranked.length === 0 ? "Nobody in your clients and leads is on record as a buyer." : `${countOf(count(ASKED), "person", "people")} asked about this home and ${count(FITS)} more ${count(FITS) === 1 ? "fits" : "fit"} what is on record. For ${count(UNKNOWN)} there is not enough to say.`,
    missing: [
      ...(home.price === null ? ["The list price, so no budget can be compared"] : []), ...(home.bedrooms === null ? ["The bedrooms of this home"] : []),
      ...(records.leads === null ? ["Your leads could not be read, so only clients are checked."] : []),
    ],
    notes: ["What a client looks for is read from their record. Where nothing is saved there, budget and bedrooms are read from your notes and from messages. Check them with the buyer.", "Only the home is compared: its address, price, area, size, rooms and type, never anything about the person. That keeps the list in line with fair housing rules."],
  };
}
