/**
 * lib/propertyList.ts
 *
 * Shapes the My Properties list: one row per saved property (GET /properties)
 * joined with its portfolio figures (GET /portfolio), plus the sample
 * property as a first row. It says which row is being analysed, what state
 * each is in, and whether a row can be opened.
 *
 * One call takes ONE source. Pass either the real list or the demo list,
 * never a merge of the two: every saved row of a demo list is marked
 * `isDemo` and cannot be opened, so a demo id never reaches an API call.
 * A missing figure stays null -- it is never read as zero.
 */

import type { PortfolioSummary, Property } from "./api/client";

export type PropertyListStatus = "sample" | Property["data_sync_status"];

/** Short state shown beside each row; the wording matches the workspace's own status line. */
export const PROPERTY_STATUS_LABELS: Record<PropertyListStatus, string> = {
  sample: "Illustrative figures",
  pending: "Syncing",
  synced: "Live data",
  failed: "Sync failed",
};

export const SAMPLE_PROPERTY_LABEL = "Sample property";

export interface PropertyListRow {
  /** The saved property's id; null for the sample property. */
  id: string | null;
  kind: "sample" | "saved";
  /** First address line, or the sample property's name. */
  title: string;
  /** "City, ST 12345"; empty for the sample property. */
  locality: string;
  status: PropertyListStatus;
  statusLabel: string;
  /** Current value from the portfolio; null when it is unknown (or for the sample row, which has no synced value). */
  value: number | null;
  /** Monthly net cash flow from the portfolio; null when it is unknown. */
  monthlyCashFlow: number | null;
  /** The property the workspace is analysing now. */
  isActive: boolean;
  /** A saved row from the demo list: for display only. */
  isDemo: boolean;
  /**
   * Whether the row's action is available. For a saved row the action is
   * connectedProperty.open(id); for the sample row it is disconnect().
   * False for the active row and for demo rows.
   */
  canOpen: boolean;
}

export interface PropertyListInput {
  properties: readonly Property[];
  /** Portfolio figures for the same source as `properties`; rows without a match keep null figures. */
  portfolio?: Pick<PortfolioSummary, "properties"> | null;
  /** connectedProperty.propertyId: null while the sample property is being analysed. */
  activePropertyId: string | null;
  /** True when `properties` and `portfolio` are the demo list. Defaults to false. */
  isDemo?: boolean;
  /** Whether to lead with the sample property row. Defaults to true. */
  includeSample?: boolean;
}

interface PortfolioFigures {
  current_value: number | null;
  monthly_net_cash_flow: number | null;
}

function indexFigures(portfolio: PropertyListInput["portfolio"]): Record<string, PortfolioFigures> {
  const index: Record<string, PortfolioFigures> = Object.create(null);
  (portfolio ? portfolio.properties : []).forEach((entry) => {
    index[entry.property_id] = entry;
  });
  return index;
}

function sampleRow(activePropertyId: string | null): PropertyListRow {
  const isActive = activePropertyId === null;
  return {
    id: null,
    kind: "sample",
    title: SAMPLE_PROPERTY_LABEL,
    locality: "",
    status: "sample",
    statusLabel: PROPERTY_STATUS_LABELS.sample,
    value: null,
    monthlyCashFlow: null,
    isActive,
    isDemo: false,
    canOpen: !isActive,
  };
}

function savedRow(property: Property, figures: PortfolioFigures | undefined, activePropertyId: string | null, isDemo: boolean): PropertyListRow {
  // A demo row is never the active property, even if an id happens to match.
  const isActive = !isDemo && property.id === activePropertyId;
  return {
    id: property.id,
    kind: "saved",
    title: property.address_line1,
    locality: `${property.city}, ${property.state} ${property.zip_code}`.trim(),
    status: property.data_sync_status,
    statusLabel: PROPERTY_STATUS_LABELS[property.data_sync_status],
    value: figures ? figures.current_value : null,
    monthlyCashFlow: figures ? figures.monthly_net_cash_flow : null,
    isActive,
    isDemo,
    canOpen: !isDemo && !isActive,
  };
}

function byAddress(a: PropertyListRow, b: PropertyListRow): number {
  return a.title.localeCompare(b.title, "en", { numeric: true, sensitivity: "base" }) || a.locality.localeCompare(b.locality, "en");
}

/**
 * The list rows in display order: the sample property first (unless left
 * out), then saved properties by address. The order does not depend on which
 * row is active, so rows do not jump when the user switches property.
 * A property listed twice is kept once (first occurrence).
 */
export function buildPropertyList(input: PropertyListInput): PropertyListRow[] {
  const isDemo = input.isDemo === true;
  const figures = indexFigures(input.portfolio);
  const seen: Record<string, true> = Object.create(null);
  const unique = input.properties.filter((property) => {
    if (seen[property.id]) return false;
    seen[property.id] = true;
    return true;
  });
  const saved = unique.map((property) => savedRow(property, figures[property.id], input.activePropertyId, isDemo)).sort(byAddress);
  return input.includeSample === false ? saved : [sampleRow(input.activePropertyId), ...saved];
}

/** The row being analysed now; null when the active property is not in the list (still loading, or deleted elsewhere). */
export function activeRow(rows: readonly PropertyListRow[]): PropertyListRow | null {
  const found = rows.filter((row) => row.isActive);
  return found.length > 0 ? found[0] : null;
}

export type AddPropertyBlock = "connecting" | "limit";

export const ADD_PROPERTY_BLOCK_COPY: Record<AddPropertyBlock, string> = {
  connecting: "A property is being connected. Wait for it to finish before adding another.",
  limit: "You have reached the number of properties your plan allows.",
};

export interface AddPropertyState {
  allowed: boolean;
  /** Why not, when it is not allowed. */
  blockedBy: AddPropertyBlock | null;
  /** Plain-language reason to show beside the form; null when adding is allowed. */
  reason: string | null;
}

export interface AddPropertyInput {
  rows: readonly PropertyListRow[];
  /** connectedProperty.isConnecting: a POST /properties is in flight. */
  isConnecting?: boolean;
  /** Most saved properties allowed, when the plan sets one. Null or omitted means no known limit. */
  maxProperties?: number | null;
}

/** Real saved properties in the list (demo rows and the sample row do not count). */
export function savedPropertyCount(rows: readonly PropertyListRow[]): number {
  return rows.filter((row) => row.kind === "saved" && !row.isDemo).length;
}

/**
 * Whether another property can be added. Adding never requires leaving the
 * current property first; it is held back only while a connection is in
 * flight or when a known limit has been reached.
 */
export function canAddProperty(input: AddPropertyInput): AddPropertyState {
  const blocked = (blockedBy: AddPropertyBlock): AddPropertyState => ({ allowed: false, blockedBy, reason: ADD_PROPERTY_BLOCK_COPY[blockedBy] });
  if (input.isConnecting) return blocked("connecting");
  const limit = input.maxProperties;
  if (typeof limit === "number" && Number.isFinite(limit) && savedPropertyCount(input.rows) >= limit) return blocked("limit");
  return { allowed: true, blockedBy: null, reason: null };
}
