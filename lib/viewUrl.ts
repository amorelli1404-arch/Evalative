/**
 * lib/viewUrl.ts
 *
 * The open workspace view as a `?view=<key>` query parameter, so a view can
 * be linked to and the browser's back and forward buttons move between
 * views. Pure string work: the shell reads window.location and calls the
 * History API itself.
 */

import type { DecisionId } from "./decisions";
import { HOME_VIEW_KEY, resolveView, type ResolvedView, type WorkspaceViewKey } from "./workspaceNav";

export const VIEW_PARAM = "view";

/**
 * The view a query string asks for, following old keys to the view that now
 * holds them. A missing, empty or unknown value opens `opening`: the dashboard
 * home, unless the page opens on another view.
 */
export function viewFromSearch(search: string, opening: WorkspaceViewKey = HOME_VIEW_KEY): ResolvedView {
  const value = new URLSearchParams(search).get(VIEW_PARAM);
  const resolved = resolveView(value?.trim() ?? "") ?? { view: opening, anchor: null };
  return resolved;
}

/** Which decision the seller advice opens on: `&decision=sell_vs_rent`. Buying and refinancing are gone from it; their old links open both answers. */
export const DECISION_PARAM = "decision";
const DECISION_IDS: readonly DecisionId[] = ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"];

/** The decision a query string asks for, or null for a missing or unknown one. */
export function decisionFromSearch(search: string): DecisionId | null {
  const value = new URLSearchParams(search).get(DECISION_PARAM);
  return DECISION_IDS.find((id) => id === value) ?? null;
}

/** One decision on its own, or both of a seller's answers side by side (`&decision=all`). */
export type DecisionChoice = DecisionId | "all";

/** What the seller advice can open on. */
export type SellerChoice = "sell_vs_rent" | "renovate_vs_sell" | "all";

/** What an address opens the seller advice on: both answers, unless it names one of them. */
export function sellerChoiceFromSearch(search: string): SellerChoice {
  const choice = decisionChoiceFromSearch(search);
  return choice === "sell_vs_rent" || choice === "renovate_vs_sell" ? choice : "all";
}

/** What a query string asks the decisions view to open on, or null when it leaves that to the reader. */
export function decisionChoiceFromSearch(search: string): DecisionChoice | null {
  return new URLSearchParams(search).get(DECISION_PARAM) === "all" ? "all" : decisionFromSearch(search);
}

/** `search` with the decision to open on set, or taken out with null. The rest of it stays. */
export function buildDecisionSearch(search: string, choice: DecisionChoice | null): string {
  const params = new URLSearchParams(search);
  if (choice === null) params.delete(DECISION_PARAM);
  else params.set(DECISION_PARAM, choice);
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

/** The address that opens the decisions view on `choice`; null asks the reader again. */
export function buildDecisionHref(current: UrlParts, choice: DecisionChoice | null): string {
  return `${current.pathname}${buildDecisionSearch(current.search, choice)}${current.hash}`;
}

/** Whether the query string names a view at all, known or not. */
export function hasViewParam(search: string): boolean {
  return new URLSearchParams(search).has(VIEW_PARAM);
}

/**
 * The query string that opens `view`, keeping every other parameter as it
 * was. The view the page opens on (`opening`) is written as no parameter at
 * all. Returns "" or a string starting with "?".
 */
export function buildViewSearch(search: string, view: string, opening: WorkspaceViewKey = HOME_VIEW_KEY): string {
  const params = new URLSearchParams(search);
  const resolved = resolveView(view);
  if (!resolved || resolved.view === opening) params.delete(VIEW_PARAM);
  else params.set(VIEW_PARAM, resolved.view);
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

export interface UrlParts {
  pathname: string;
  search: string;
  hash: string;
}

/**
 * The address (path, query, fragment) that opens `view` from the current one,
 * on `decision` if one is given. Null takes the decision out, for a reader who
 * goes somewhere else; left out, it stays, for an address that is only tidied.
 */
export function buildViewHref(current: UrlParts, view: string, opening?: WorkspaceViewKey, decision?: DecisionChoice | null): string {
  const search = buildViewSearch(current.search, view, opening);
  return `${current.pathname}${decision === undefined ? search : buildDecisionSearch(search, decision)}${current.hash}`;
}

/** Sent to the window when the shell has written an address: the History API itself tells nobody, not even the view that is open. */
export const ADDRESS_WRITTEN_EVENT = "evalative:address-written";
