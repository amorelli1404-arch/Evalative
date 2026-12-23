/**
 * lib/decisionGuide.ts
 *
 * The first question the dashboard asks a new user, "What are you trying to
 * decide?", its answers, and the view each one opens. Max compares both sides
 * of every decision in one place. Pro has the figures behind three of them,
 * so its answers open those views; none of them promises a comparison Pro
 * does not have.
 */

import type { DecisionChoice } from "./viewUrl";
import type { WorkspaceViewKey } from "./workspaceNav";

export const GUIDE_QUESTION = "What are you trying to decide?";

export interface GuideOption {
  choice: DecisionChoice;
  label: string;
  /** What the reader gets, on each plan. */
  detail: { max: string; pro: string };
  /** The view that helps with it on Pro. The Max decisions view on Max. */
  proView: WorkspaceViewKey;
}

export const GUIDE_OPTIONS: readonly GuideOption[] = [
  {
    choice: "rent_vs_buy",
    label: "Buy or keep renting",
    detail: { max: "Which one leaves you with more, and from which year.", pro: "What the home would cost you a month, next to the rent." },
    proView: "financial",
  },
  {
    choice: "sell_vs_rent",
    label: "Sell or rent out",
    detail: { max: "The sale money today, against years of rent.", pro: "What the home would earn as a rental." },
    proView: "rental",
  },
  {
    choice: "renovate_vs_sell",
    label: "Renovate or sell as-is",
    detail: { max: "What the work costs, against what it adds to the price.", pro: "How much of the cost comes back when you sell." },
    proView: "renovation",
  },
  {
    choice: "refinance",
    label: "Refinance or keep my current mortgage",
    detail: { max: "What a new rate saves, after the fees.", pro: "Compared side by side in the Max plan." },
    proView: "capital_decision",
  },
  {
    choice: "all",
    label: "Explore all decisions",
    detail: { max: "All four, side by side, on one set of numbers.", pro: "The full analysis of the home, from the start." },
    proView: "overview",
  },
];

export interface GuideTarget {
  view: WorkspaceViewKey;
  /** Which decision the decisions view opens on. Null for every other view. */
  decision: DecisionChoice | null;
}

export function guideTarget({ choice, proView }: GuideOption, tier: "pro" | "max"): GuideTarget {
  if (tier === "max") return { view: "capital_decision", decision: choice };
  return { view: proView, decision: proView === "capital_decision" ? choice : null };
}

/** Kept in this browser once the reader has answered, or chosen to look around first. */
export const GUIDE_SEEN_KEY = "evalative.dashboard.guidedStart.v1";

type Store = Pick<Storage, "getItem" | "setItem">;

export function hasSeenGuide(store: Pick<Store, "getItem">): boolean {
  try {
    return store.getItem(GUIDE_SEEN_KEY) !== null;
  } catch {
    // Storage is blocked. Asking again is better than never asking.
    return false;
  }
}

export function markGuideSeen(store: Pick<Store, "setItem">): void {
  try {
    store.setItem(GUIDE_SEEN_KEY, "1");
  } catch {
    // Storage is blocked: the question is asked again next time.
  }
}
