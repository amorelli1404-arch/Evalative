/**
 * components/dashboard/viewAnchors.ts
 *
 * Element ids of the parts inside the merged views (see CombinedViews), so
 * the old view keys can still deep-link to their part. Kept apart from the
 * views themselves so the workspace shell can name an anchor without
 * pulling the views into the first-load bundle.
 */

export const VIEW_ANCHORS = {
  metrics: "view-real-metrics",
  costAdjusted: "view-cost-adjusted",
  whatIf: "view-what-if",
} as const;

export type ViewAnchor = (typeof VIEW_ANCHORS)[keyof typeof VIEW_ANCHORS];
