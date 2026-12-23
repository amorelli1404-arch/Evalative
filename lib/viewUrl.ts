/**
 * lib/viewUrl.ts
 *
 * The open workspace view as a `?view=<key>` query parameter, so a view can
 * be linked to and the browser's back and forward buttons move between
 * views. Pure string work: the shell reads window.location and calls the
 * History API itself.
 */

import type { DecisionId } from "./decisions";
import { HOME_VIEW_KEY, resolveView, type ResolvedView } from "./workspaceNav";

export const VIEW_PARAM = "view";

const HOME: ResolvedView = { view: HOME_VIEW_KEY, anchor: null };

/**
 * The view a query string asks for, following old keys to the view that now
 * holds them. A missing, empty or unknown value opens the dashboard home.
 */
export function viewFromSearch(search: string): ResolvedView {
  const value = new URLSearchParams(search).get(VIEW_PARAM);
  if (value === null) return HOME;
  return resolveView(value.trim()) ?? HOME;
}

/** Which of the four decisions the Capital decisions view opens on: `&decision=refinance`. */
export const DECISION_PARAM = "decision";
const DECISION_IDS: readonly DecisionId[] = ["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"];

/** The decision a query string asks for, or null for a missing or unknown one. */
export function decisionFromSearch(search: string): DecisionId | null {
  const value = new URLSearchParams(search).get(DECISION_PARAM);
  return DECISION_IDS.find((id) => id === value) ?? null;
}

/** Whether the query string names a view at all, known or not. */
export function hasViewParam(search: string): boolean {
  return new URLSearchParams(search).has(VIEW_PARAM);
}

/**
 * The query string that opens `view`, keeping every other parameter as it
 * was. Home is the default, so it is written as no parameter at all. Returns
 * "" or a string starting with "?".
 */
export function buildViewSearch(search: string, view: string): string {
  const params = new URLSearchParams(search);
  const resolved = resolveView(view);
  if (!resolved || resolved.view === HOME_VIEW_KEY) params.delete(VIEW_PARAM);
  else params.set(VIEW_PARAM, resolved.view);
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

export interface UrlParts {
  pathname: string;
  search: string;
  hash: string;
}

/** The address (path, query, fragment) that opens `view` from the current one. */
export function buildViewHref(current: UrlParts, view: string): string {
  return `${current.pathname}${buildViewSearch(current.search, view)}${current.hash}`;
}
