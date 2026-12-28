/**
 * lib/plan.ts
 *
 * The one plan, what a bigger agency gets, and the two things a visitor can do about it. Every page that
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
/** Said after it. What a bigger agency pays is agreed with it, so no figure stands here. */
export const PLAN_CUSTOM_LINE = "Bigger agencies get custom pricing";

/** What the plan holds. Only what the dashboard does today. */
export const PLAN_FEATURES: readonly string[] = [
  "Comparative market analyses with a value range and three list prices",
  "Listing presentations with your agency's name and logo, on paper or as a private link",
  "Seller net sheets: what your client keeps at each price",
  "Every client and listing in one shared pipeline",
  "Website leads that go to the next agent if nobody answers in time",
  "Market medians from the sales your agency imports",
  "Deal Analyzer and investor reports for rental buyers",
  "Profit by agent, for owners only",
  `Accounts for up to ${PLAN_MAX_AGENTS} agents, or more with custom pricing`,
];

export interface SiteAction {
  label: string;
  href: string;
}

/** The main button on every page. */
export const BOOK_DEMO: SiteAction = { label: "Book a demo", href: "/book-a-demo" };
/** The second button on every page. */
export const SEE_SAMPLE: SiteAction = { label: "See the sample dashboard", href: "/sample-dashboard" };
