/**
 * lib/plan.ts
 *
 * The one plan, and the two things a visitor can do about it. Every page that
 * names the price, the number of agents or a button reads it from here.
 * Nothing can be bought on the site: a visitor books a demo.
 */

export const PLAN_NAME = "Evalative for Agencies";
export const PLAN_PRICE = "$499";
export const PLAN_PRICE_USD = 499;
export const PLAN_PERIOD = "per month, per agency";
export const PLAN_MAX_AGENTS = 10;
/** The whole plan in one line. */
export const PLAN_LINE = `${PLAN_PRICE} a month per agency, up to ${PLAN_MAX_AGENTS} agents`;

/** What the plan holds. Only what the dashboard does today. */
export const PLAN_FEATURES: readonly string[] = [
  "Comparative market analyses with a value range and three list prices",
  "Listing presentations with your agency's name and logo",
  "Seller net sheets: what your client keeps at each price",
  "Every client and listing in one shared pipeline",
  "Opportunities to act on, each with its evidence",
  "Market medians from the sales your agency imports",
  "Deal Analyzer and investor reports for rental buyers",
];

export interface SiteAction {
  label: string;
  href: string;
}

/** The main button on every page. */
export const BOOK_DEMO: SiteAction = { label: "Book a demo", href: "/book-a-demo" };
/** The second button on every page. */
export const SEE_SAMPLE: SiteAction = { label: "See the sample dashboard", href: "/sample-dashboard" };
