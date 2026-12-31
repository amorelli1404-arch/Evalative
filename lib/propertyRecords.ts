/**
 * lib/propertyRecords.ts
 *
 * One record per saved property for the cards, the table and the client
 * list: the property list's row joined with what else is really known about
 * it. Values come from the portfolio, the movement from an earlier recorded
 * valuation or a value-change notification, and the purchase price from what
 * the user typed. Whatever is unknown stays null.
 *
 * Properties saved in this browser are records too, marked "own": every
 * figure on them is the user's, not a synced valuation.
 */

import type { Notification, PortfolioSummary, Property } from "./api/client";
import type { EnteredFacts } from "./propertyFacts";
import type { LocalPortfolioRow } from "./localPortfolio";
import { isFigureEntered, type ConfirmedFigures } from "./enteredFigures";
import { buildPropertyList, PROPERTY_STATUS_LABELS } from "./propertyList";
import { compareValuations, recordValuation, type ValuationHistory } from "./valuationHistory";

export interface ValueMovement {
  changeAmount: number;
  changePercent: number;
  /** The date of the earlier valuation, when it is known. */
  since: string | null;
  /** When the present value was first recorded; a later sync of the same value is not a change. */
  changedAt?: string | null;
}

/** The sync state of an account property, or "own" for one kept in this browser on the user's figures. */
export type RecordStatus = Property["data_sync_status"] | "own";

export interface PropertyRecord {
  id: string;
  title: string;
  locality: string;
  status: RecordStatus;
  statusLabel: string;
  /** The latest automated valuation; for an "own" record, the price the user entered. */
  value: number | null;
  monthlyCashFlow: number | null;
  /** The property the workspace has open. */
  isActive: boolean;
  /** The client or group the user filed it under. */
  client: string | null;
  propertyType: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  livingAreaSqft: number | null;
  equity: number | null;
  monthlyRent: number | null;
  grossYieldPercent: number | null;
  /** When the value was last refreshed. */
  valuedAt: string | null;
  movement: ValueMovement | null;
  /** The interest rate the user saved for their mortgage, percent a year; never the market rate. */
  loanRatePercent?: number | null;
  /** Typed in by the user; never estimated. */
  purchasePrice: number | null;
  /** For an "own" record: figures equal to the model's starting ones that the user did type. */
  confirmed?: ConfirmedFigures;
  /** Where the lookup placed the home. Absent for one that was not placed. */
  latitude?: number | null;
  longitude?: number | null;
}

export interface PropertyRecordInput {
  properties: readonly Property[];
  portfolio: PortfolioSummary | null;
  activePropertyId: string | null;
  history: ValuationHistory;
  notifications: readonly Notification[];
  factsOf: (propertyId: string) => EnteredFacts;
}

const timeOf = (iso: string): number => {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

/**
 * How the value moved since the valuation before this one. The recorded
 * history is used when it holds an earlier, different figure; otherwise the
 * latest value-change notification, but only while it still describes the
 * value on screen.
 */
export function valueMovement(propertyId: string, value: number | null, history: ValuationHistory, notifications: readonly Notification[]): ValueMovement | null {
  if (value === null) return null;
  const earlier = history.filter((entry) => entry.propertyId === propertyId && entry.value !== value).sort((a, b) => timeOf(b.asOf) - timeOf(a.asOf))[0];
  const recorded = earlier ? compareValuations({ value, asOf: null }, { value: earlier.value, asOf: earlier.asOf }) : null;
  // The first record of the present run of equal values.
  const changedAt = history.filter((entry) => entry.propertyId === propertyId && entry.value === value && earlier !== undefined && timeOf(entry.asOf) > timeOf(earlier.asOf)).map((entry) => entry.asOf).sort((a, b) => timeOf(a) - timeOf(b))[0] ?? null;
  if (recorded) return { changeAmount: recorded.changeAmount, changePercent: recorded.changePercent, since: earlier.asOf, ...(changedAt !== null && { changedAt }) };

  const notice = notifications
    .filter((item) => item.kind === "price_change" && item.property_id === propertyId && item.current_value === value)
    .sort((a, b) => timeOf(b.created_at) - timeOf(a.created_at))[0];
  const noticed = notice ? compareValuations({ value, asOf: null }, { value: notice.previous_value, asOf: null }) : null;
  return noticed ? { changeAmount: noticed.changeAmount, changePercent: noticed.changePercent, since: null } : null;
}

export function buildPropertyRecords(input: PropertyRecordInput): PropertyRecord[] {
  const rows = buildPropertyList({ properties: input.properties, portfolio: input.portfolio, activePropertyId: input.activePropertyId, includeSample: false });
  return rows
    .flatMap((row) => (row.id === null || row.status === "sample" ? [] : [{ ...row, id: row.id, status: row.status }]))
    .map((row) => {
      const property = input.properties.find((entry) => entry.id === row.id);
      const figures = input.portfolio?.properties.find((entry) => entry.property_id === row.id);
      const facts = input.factsOf(row.id);
      const dates = input.history.filter((entry) => entry.propertyId === row.id && entry.value === row.value).map((entry) => entry.asOf);
      return {
        id: row.id,
        title: row.title,
        locality: row.locality,
        status: row.status,
        statusLabel: PROPERTY_STATUS_LABELS[row.status],
        value: row.value,
        monthlyCashFlow: row.monthlyCashFlow,
        isActive: row.isActive,
        client: figures?.portfolio_group?.trim() || null,
        propertyType: property?.property_type ?? facts.propertyType ?? null,
        bedrooms: property?.bedrooms ?? facts.bedrooms ?? null,
        bathrooms: property?.bathrooms ?? facts.bathrooms ?? null,
        livingAreaSqft: property?.living_area_sqft ?? null,
        equity: figures?.estimated_equity ?? null,
        monthlyRent: figures?.monthly_rent ?? null,
        grossYieldPercent: figures?.gross_rental_yield_pct ?? null,
        valuedAt: row.value === null ? null : property?.last_synced_at ?? dates.sort((a, b) => timeOf(b) - timeOf(a))[0] ?? null,
        movement: valueMovement(row.id, row.value, input.history, input.notifications),
        loanRatePercent: property?.estimated_mortgage_rate ?? null,
        purchasePrice: facts.purchasePrice ?? null,
        latitude: property?.latitude ?? null,
        longitude: property?.longitude ?? null,
      };
    });
}

/**
 * The properties kept in this browser, as records. Their value is the price
 * the user entered, so it has no valuation date or movement. `factsOf` adds
 * the details the user typed in for each; without it they are missing.
 */
export function ownRecords(rows: readonly LocalPortfolioRow[], activeId: string | null, factsOf?: (propertyId: string) => EnteredFacts, confirmedOf?: (propertyId: string) => ConfirmedFigures): PropertyRecord[] {
  return rows.map((row) => ({ row, facts: factsOf?.(row.id) ?? {}, confirmed: confirmedOf?.(row.id) ?? [] })).map(({ row, facts, confirmed }) => ({
    id: row.id,
    title: row.address,
    locality: row.location,
    status: "own",
    statusLabel: "Your figures",
    value: row.value,
    monthlyCashFlow: row.monthlyCashFlow,
    isActive: row.id === activeId,
    client: null,
    propertyType: facts.propertyType ?? null,
    bedrooms: facts.bedrooms ?? null,
    bathrooms: facts.bathrooms ?? null,
    // The model's starting size is not something the user said about this home.
    livingAreaSqft: isFigureEntered("livingAreaSqft", row.sqft, confirmed) ? row.sqft : null,
    equity: row.equity,
    monthlyRent: row.monthlyRent,
    grossYieldPercent: row.grossYieldPercent,
    valuedAt: null,
    movement: null,
    purchasePrice: facts.purchasePrice ?? null,
    ...(confirmed.length > 0 && { confirmed }),
  }));
}

/**
 * The history with every synced property's current value added, so a later
 * visit can say how it moved. A value equal to the last one recorded is not
 * a new valuation, whatever its date.
 */
export function recordPortfolioValues(history: ValuationHistory, records: readonly PropertyRecord[]): ValuationHistory {
  return records.reduce<ValuationHistory>((known, record) => {
    if (record.status !== "synced" || record.value === null || record.valuedAt === null) return known;
    const latest = known.filter((entry) => entry.propertyId === record.id).sort((a, b) => timeOf(b.asOf) - timeOf(a.asOf))[0];
    if (latest && latest.value === record.value) return known;
    return recordValuation(known, { propertyId: record.id, value: record.value, asOf: record.valuedAt });
  }, history);
}

export interface ClientSummary {
  /** Null for properties not filed under a client. */
  name: string | null;
  records: PropertyRecord[];
  /** Sum of the known values; null when none is known. */
  totalValue: number | null;
  valuedCount: number;
  waitingCount: number;
  failedCount: number;
}

/** Properties by client, alphabetical, with the unfiled ones last. */
export function groupByClient(records: readonly PropertyRecord[]): ClientSummary[] {
  const names = Array.from(new Set(records.map((record) => record.client)));
  return names
    .sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b, "en", { sensitivity: "base" })))
    .map((name) => {
      const own = records.filter((record) => record.client === name);
      const valued = own.filter((record) => record.value !== null);
      return {
        name,
        records: own,
        totalValue: valued.length > 0 ? valued.reduce((sum, record) => sum + (record.value as number), 0) : null,
        valuedCount: valued.length,
        waitingCount: own.filter((record) => record.status === "pending").length,
        failedCount: own.filter((record) => record.status === "failed").length,
      };
    });
}

/** "128" from "128 Alder St": what a house-number plate shows. Null when the address does not start with a number. */
export function houseNumber(address: string): string | null {
  const match = /^\s*(\d+[A-Za-z]?(?:-\d+)?)\b/.exec(address);
  return match ? match[1].toUpperCase() : null;
}
