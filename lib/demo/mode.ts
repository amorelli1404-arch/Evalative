/**
 * lib/demo/mode.ts
 *
 * The one rule that decides whether a section shows sample data, live data
 * or nothing. Pure, no React and no fetch, so the rule is unit-tested.
 *
 *   - "demo": no property is connected. Sections show the labelled demo
 *     data built under lib/demo for the sample property.
 *   - "live": a property is connected and its first sync has finished.
 *     Only that property's own data is shown.
 *   - "none": a property is connected but is still syncing, or its sync
 *     failed. Nothing is shown -- never sample data under a real address.
 *
 * Demo is reachable ONLY while there is no property id, so connecting a
 * property replaces demo with real data without anything to invalidate.
 */

export type DataSource = "demo" | "live" | "none";

/** Short label for tags and badges next to any demo figure. */
export const DEMO_LABEL = "Sample data";

/** One sentence the UI can show wherever sample data appears. */
export const DEMO_EXPLANATION =
  "Example figures for the sample property, not real market data. Connect an address to replace them with real data.";

/** Every attribution or source string in demo output starts with this. */
export const DEMO_ATTRIBUTION_PREFIX = DEMO_LABEL;

/** Every identifier inside demo output starts with this, so it can never be mistaken for a backend id. */
export const DEMO_ID_PREFIX = "demo-";

const SYNCED_STATUS = "synced";

function hasPropertyId(propertyId: string | null | undefined): propertyId is string {
  return typeof propertyId === "string" && propertyId.length > 0;
}

/**
 * Source for the per-property sections (market data, market intelligence,
 * valuation report, investment metrics).
 */
export function resolveDataSource(propertyId: string | null | undefined, syncStatus: string | null | undefined): DataSource {
  if (!hasPropertyId(propertyId)) return "demo";
  return syncStatus === SYNCED_STATUS ? "live" : "none";
}

export interface AccountListState {
  /** The property the workspace is analyzing, or null for the sample property. */
  propertyId: string | null | undefined;
  /** True when the real request returned data -- an empty list counts as data. */
  hasRealData: boolean;
  /** True while the real request's first load is still in flight. */
  isLoading: boolean;
  /**
   * True when a list this one is joined to (portfolio <-> saved properties)
   * has real data. Demo rows are then withheld, so a demo list is never
   * joined to a real one.
   */
  relatedListHasRealData?: boolean;
  /**
   * True when a request for the reader's own list was made and failed. Example
   * rows never stand in for it: the section shows the error and "Try again".
   * A service that is not switched on makes no request, so it is not a failure.
   */
  hasFailed?: boolean;
}

/**
 * Source for the account-level lists (portfolio, saved properties, alerts,
 * decision journal). Real data always wins, including a real empty list:
 * a signed-in user with nothing saved yet sees their own empty state and
 * can still create things. Demo appears only when no property is connected
 * and no request was made for a list of the reader's own (the public sample
 * dashboard). While the request is loading, or once it has failed, nothing
 * is shown, so demo rows never pass for real ones.
 */
export function resolveAccountListSource(state: AccountListState): DataSource {
  if (state.hasRealData) return "live";
  if (hasPropertyId(state.propertyId) || state.relatedListHasRealData || state.hasFailed) return "none";
  return state.isLoading ? "none" : "demo";
}

/** True for identifiers created by lib/demo. Guard every write path with this. */
export function isDemoId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.indexOf(DEMO_ID_PREFIX) === 0;
}

/** Returns the id only when it is safe to send to the backend. */
export function toRealPropertyId(id: string | null | undefined): string | undefined {
  return hasPropertyId(id) && !isDemoId(id) ? id : undefined;
}

/** True when a string is labelled as demo output (attribution, source, address). */
export function isDemoAttribution(text: string): boolean {
  return text.indexOf(DEMO_ATTRIBUTION_PREFIX) === 0;
}

/** The assumptions a connected property overwrites when it first syncs. */
export const SEEDED_ASSUMPTION_KEYS = ["homeValue", "livingAreaSqft", "interestRatePercent"] as const;
export type SeededAssumptionKey = (typeof SEEDED_ASSUMPTION_KEYS)[number];
export type SeededAssumptionSnapshot = Readonly<Record<SeededAssumptionKey, number>>;

/** Copies the three seeded fields out of the current assumptions, before a real property overwrites them. */
export function snapshotSeededAssumptions<T extends SeededAssumptionSnapshot>(current: T): SeededAssumptionSnapshot {
  return {
    homeValue: current.homeValue,
    livingAreaSqft: current.livingAreaSqft,
    interestRatePercent: current.interestRatePercent,
  };
}

/**
 * Puts the three seeded fields back after a disconnect, so a real home's
 * value and size are not left inside the sample property. Every other
 * assumption the user edited is kept. A missing snapshot changes nothing.
 */
export function restoreSeededAssumptions<T extends SeededAssumptionSnapshot>(
  current: T,
  snapshot: SeededAssumptionSnapshot | null | undefined,
): T {
  if (!snapshot) return current;
  return {
    ...current,
    homeValue: snapshot.homeValue,
    livingAreaSqft: snapshot.livingAreaSqft,
    interestRatePercent: snapshot.interestRatePercent,
  };
}
