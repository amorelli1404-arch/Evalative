/**
 * lib/agency/setupSteps.ts
 *
 * The first things an owner does in a new agency workspace. Each step is
 * worked out from what the agency has, so nothing is ticked by hand.
 */

import type { AgencyState } from "../api/agency";

export type SetupStepKey = "logo" | "invite" | "valuation";

export interface SetupStep {
  key: SetupStepKey;
  label: string;
  /** Why it is worth doing, in one sentence. */
  detail: string;
  /** What its button says. */
  action: string;
  isDone: boolean;
}

/** Empty for everybody but an owner: an agent cannot do the first two. */
export function setupSteps(state: AgencyState | null, valuationCount: number): SetupStep[] {
  if (!state?.agency || state.role !== "owner") return [];
  return [
    { key: "logo", label: "Add your logo", detail: "It is printed on every report.", action: "Add the logo", isDone: Boolean(state.agency.logo) },
    { key: "invite", label: "Invite an agent", detail: "They share your clients, listings and valuations.", action: "Invite an agent", isDone: state.team.length > 1 || state.invitations.length > 0 },
    { key: "valuation", label: "Create your first valuation", detail: "From comparable sales to a list price for your client.", action: "New valuation", isDone: valuationCount > 0 },
  ];
}
