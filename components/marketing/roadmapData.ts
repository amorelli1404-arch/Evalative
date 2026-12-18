/**
 * components/marketing/roadmapData.ts
 *
 * The one place that says what works today and what comes next. The
 * roadmap section, the stage strip under the tours and the FAQ all read
 * from here, so a milestone is never typed twice. Nothing moves to
 * WORKS_TODAY until a visitor can actually use it.
 */

export const ROADMAP_UPDATED = "Dec 2026";

/**
 * Year shown in the footer copyright. A constant, not new Date(): the
 * footer renders inside client trees that are prerendered at build time,
 * so a computed year would mismatch on hydration after New Year. Update it
 * together with ROADMAP_UPDATED.
 */
export const COPYRIGHT_YEAR = 2026;

export interface RoadmapItem {
  title: string;
  body: string;
  /** Where a visitor can see it working (WORKS_TODAY only). Plain <a> for /tours. */
  href?: string;
  linkLabel?: string;
}

export const WORKS_TODAY: RoadmapItem[] = [
  { title: "The verdict format", body: "The four-part card with a confidence score, on sample data.", href: "#verdict", linkLabel: "See the sample verdicts" },
  { title: "Interactive sample demo", body: "Pick a decision, answer a few questions, get a sample verdict.", href: "#demo", linkLabel: "Try the demo" },
  { title: "Pro and Max dashboards", body: "Analysis workspaces you can explore with sample data.", href: "/demo-dashboard-pro", linkLabel: "Open the Pro sample" },
  { title: "Free accounts", body: "Sign-up and login. Evaluations still run on the sample home." },
  { title: "Drone tours demo", body: "3D scans by independent creators (CC BY 4.0), with demo listings and prices.", href: "/tours", linkLabel: "Open the tours demo" },
];

export const COMING_NEXT: RoadmapItem[] = [
  { title: "Live public US data", body: "FRED, Zillow Research, Redfin, BLS and Census data feeding the formulas." },
  { title: "Published accuracy test", body: "Predicted vs. actual on about 50 real sales, with the method described before the test." },
  { title: "AI-written card on live numbers", body: "The writing layer on the live engine, with the number validator." },
  { title: "Plan limits and payments", body: "Server-side checks first, then Pro and Max on sale." },
  { title: "Reports and imports", body: "PDF report export, listing import and document upload." },
  { title: "Refinance", body: "The fourth decision." },
];

export const NEXT_MILESTONE = COMING_NEXT[0].title;

export const STAGE_FACTS: { k: string; v: string }[] = [
  { k: "Stage", v: "Working prototype" },
  { k: "Market", v: "United States" },
  { k: "Model", v: "Subscriptions: Free, Pro $9.99, Max $19.99" },
  { k: "Payments", v: "Not live yet" },
  { k: "Next milestone", v: NEXT_MILESTONE },
  { k: "Updated", v: ROADMAP_UPDATED },
];
