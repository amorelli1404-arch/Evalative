/**
 * lib/agency/setupSteps.ts
 *
 * The short way into an empty workspace: sales, a listing, a valuation. Each
 * step is worked out from what the agency has, so nothing is ticked by hand.
 */

export type SetupStepKey = "sales" | "listing" | "valuation";

export interface SetupStep {
  key: SetupStepKey;
  label: string;
  /** Why it is worth doing, in one sentence. */
  detail: string;
  /** What its button says. */
  action: string;
  isDone: boolean;
}

export interface SetupCounts {
  marketRecords: number;
  listings: number;
  valuations: number;
}

export function setupSteps({ marketRecords, listings, valuations }: SetupCounts): SetupStep[] {
  return [
    { key: "sales", label: "Import sales", detail: "A file of sold homes from your MLS shows your local prices and selling times.", action: "Import sales", isDone: marketRecords > 0 },
    { key: "listing", label: "Add a listing", detail: "From first contact to closing, with its next task.", action: "Add a listing", isDone: listings > 0 },
    { key: "valuation", label: "Start a valuation", detail: "From comparable sales to a list price for your client.", action: "Start a valuation", isDone: valuations > 0 },
  ];
}
