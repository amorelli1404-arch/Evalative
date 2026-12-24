/**
 * lib/propertyQuery.ts
 *
 * Searching, filtering and sorting the saved properties, and the shape a
 * saved view stores. Pure: it takes the rows on screen and returns some of
 * them. A row without the figure being sorted on goes last in either
 * direction, and a filter on a figure never matches a row that lacks it.
 */

import type { PropertyRecord } from "./propertyRecords";

export const STATUS_FILTERS = { all: "Any status", synced: "Live data", pending: "Loading", failed: "Update failed", own: "Your figures" } as const;
export const CASH_FILTERS = { all: "Any cash flow", positive: "Makes money", negative: "Costs money" } as const;
export const SORTS = {
  address: "Address",
  value: "Highest value",
  yield: "Highest yield",
  cashFlow: "Best cash flow",
  change: "Biggest value rise",
  recent: "Recently valued",
} as const;
export const LAYOUTS = { cards: "Cards", table: "Table" } as const;

/** Client filter values: everyone, properties without a client, or one client's name prefixed so it can never clash. */
export const ANY_CLIENT = "all";
export const NO_CLIENT = "none";
export const clientFilter = (name: string): string => `client:${name}`;

export interface PropertyQuery {
  text: string;
  status: keyof typeof STATUS_FILTERS;
  cash: keyof typeof CASH_FILTERS;
  client: string;
  sort: keyof typeof SORTS;
  layout: keyof typeof LAYOUTS;
}

export const DEFAULT_PROPERTY_QUERY: PropertyQuery = { text: "", status: "all", cash: "all", client: ANY_CLIENT, sort: "address", layout: "cards" };

const MAX_TEXT_LENGTH = 80;

function pick<T extends object>(options: T, value: unknown, fallback: keyof T): keyof T {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value) ? (value as keyof T) : fallback;
}

export function parsePropertyQuery(raw: unknown): PropertyQuery {
  if (typeof raw !== "object" || raw === null) return DEFAULT_PROPERTY_QUERY;
  const r = raw as Record<string, unknown>;
  const isClient = typeof r.client === "string" && (r.client === NO_CLIENT || r.client.startsWith("client:"));
  return {
    text: typeof r.text === "string" ? r.text.slice(0, MAX_TEXT_LENGTH) : "",
    status: pick(STATUS_FILTERS, r.status, "all"),
    cash: pick(CASH_FILTERS, r.cash, "all"),
    client: isClient ? (r.client as string) : ANY_CLIENT,
    sort: pick(SORTS, r.sort, "address"),
    layout: pick(LAYOUTS, r.layout, "cards"),
  };
}

/** How many filters are narrowing the list. Sorting and layout do not hide anything, so they do not count. */
export function activeFilterCount(query: PropertyQuery): number {
  return [query.text.trim() !== "", query.status !== "all", query.cash !== "all", query.client !== ANY_CLIENT].filter(Boolean).length;
}

export function isSameQuery(a: PropertyQuery, b: PropertyQuery): boolean {
  return (Object.keys(DEFAULT_PROPERTY_QUERY) as (keyof PropertyQuery)[]).every((key) => a[key] === b[key]);
}

function matchesText(record: PropertyRecord, text: string): boolean {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = [record.title, record.locality, record.client ?? "", record.propertyType ?? ""].join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

function matchesClient(record: PropertyRecord, client: string): boolean {
  if (client === ANY_CLIENT) return true;
  return client === NO_CLIENT ? record.client === null : record.client !== null && clientFilter(record.client) === client;
}

function matchesCash(record: PropertyRecord, cash: PropertyQuery["cash"]): boolean {
  if (cash === "all") return true;
  if (record.monthlyCashFlow === null) return false;
  return cash === "positive" ? record.monthlyCashFlow >= 0 : record.monthlyCashFlow < 0;
}

const SORT_FIGURE: Record<Exclude<PropertyQuery["sort"], "address">, (record: PropertyRecord) => number | null> = {
  value: (r) => r.value,
  yield: (r) => r.grossYieldPercent,
  cashFlow: (r) => r.monthlyCashFlow,
  change: (r) => r.movement?.changePercent ?? null,
  recent: (r) => {
    const time = r.valuedAt === null ? NaN : Date.parse(r.valuedAt);
    return Number.isNaN(time) ? null : time;
  },
};

const byAddress = (a: PropertyRecord, b: PropertyRecord): number => a.title.localeCompare(b.title, "en", { numeric: true, sensitivity: "base" });

export function applyPropertyQuery(records: readonly PropertyRecord[], query: PropertyQuery): PropertyRecord[] {
  const found = records.filter(
    (record) => matchesText(record, query.text) && (query.status === "all" || record.status === query.status) && matchesCash(record, query.cash) && matchesClient(record, query.client),
  );
  if (query.sort === "address") return found.sort(byAddress);
  const figure = SORT_FIGURE[query.sort];
  return found.sort((a, b) => {
    const [first, second] = [figure(a), figure(b)];
    if (first === null || second === null) return first === second ? byAddress(a, b) : first === null ? 1 : -1;
    return second - first || byAddress(a, b);
  });
}
