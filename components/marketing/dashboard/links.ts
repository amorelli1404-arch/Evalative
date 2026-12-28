// components/marketing/dashboard/links.ts
//
// Where the sample dashboard opens. On its own, without the texts of
// views.ts, so that the menu and the footer of every page stay light.

import { SEE_SAMPLE } from "../../../lib/plan";

/** The one sample dashboard. The older addresses lead here (next.config.js). */
export const SAMPLE_DASHBOARD = SEE_SAMPLE.href;

/** The pages of it that the homepage shows a picture of. */
export type DashboardViewId = "home" | "valuations" | "opportunities" | "listings" | "presentation";

/** One page of the sample dashboard; without a view, its home page. */
export const dashboardHref = (view?: DashboardViewId | "market_records" | "overview"): string => (view === undefined ? SAMPLE_DASHBOARD : `${SAMPLE_DASHBOARD}?view=${view}`);
