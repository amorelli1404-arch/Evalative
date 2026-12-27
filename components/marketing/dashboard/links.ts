// components/marketing/dashboard/links.ts
//
// Where the sample dashboard opens. On its own, without the figures of
// views.ts, so that the menu and the footer of every page stay light.

import type { DecisionChoice } from "../../../lib/viewUrl";

export type DashboardViewId = "capital_decision" | "financial" | "renovation";

/** One page of the sample dashboard. Without a view it asks what one wants to decide. */
export const dashboardHref = (view: DashboardViewId | "export" = "capital_decision") => `/demo-dashboard-max?view=${view}`;

/** The page of one decision, or of all four side by side. */
export const decisionHref = (decision: DecisionChoice) => `${dashboardHref("capital_decision")}&decision=${decision}`;

/** The very page a picture on the homepage shows. */
export const pictureHref = (view: DashboardViewId) => (view === "capital_decision" ? decisionHref("all") : dashboardHref(view));

/** Where the paid plan's sample dashboard opens. */
export const SAMPLE_DASHBOARD = dashboardHref();
