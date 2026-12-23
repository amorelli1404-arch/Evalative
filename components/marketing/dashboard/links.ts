// components/marketing/dashboard/links.ts
//
// Where the sample dashboards open. On its own, without the figures of
// views.ts, so that the menu and the footer of every page stay light.

import type { DecisionId } from "../../../lib/decisions";

export type DashboardViewId = "capital_decision" | "financial" | "renovation";

/** One page of the sample dashboard. It has everything Pro has too, so every link opens Max. */
export const dashboardHref = (view: DashboardViewId | "export" = "capital_decision") => `/demo-dashboard-max?view=${view}`;

/** The page with the four decisions, open on this one. */
export const decisionHref = (decision: DecisionId) => `${dashboardHref("capital_decision")}&decision=${decision}`;

/** Where each paid plan's sample dashboard opens: on a page its lines speak of. */
export const SAMPLE_DASHBOARD = { pro: "/demo-dashboard-pro?view=financial", max: dashboardHref() } as const;
