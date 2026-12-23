/**
 * components/marketing/roadmapData.ts
 *
 * The one place that says what works today and what comes next. The
 * cover's status ledger, the footer status line and the FAQ item "What
 * works today, and what's next?" (#works-today) all read from here, so a
 * milestone is never typed twice. Nothing moves to WORKS_TODAY until a
 * visitor can actually use it.
 */

export const ROADMAP_UPDATED = "Dec 2026";

/**
 * True once NEXT_PUBLIC_WAITLIST_ENDPOINT is set (inlined at build time).
 * Until then the waitlist's form is closed, so no call to action may
 * invite a join that can't be stored: the prices and the last page say "About
 * the waitlist" instead of "Join the waitlist" (build-spec §1).
 * WaitlistForm reads the same variable.
 */
export const WAITLIST_OPEN = Boolean(process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT);

/** Label for the links to the waitlist. */
export const FOUNDING_LIST_CTA = WAITLIST_OPEN ? "Join the waitlist" : "About the waitlist";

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
  { title: "The quick demo", body: "Pick a decision, answer one or two questions, and get a verdict for our sample home.", href: "#demo", linkLabel: "Try the demo" },
  { title: "Sample verdicts", body: "Three finished examples, each with the number, the reason and the next step.", href: "#verdict", linkLabel: "See the sample verdicts" },
  {
    title: "Sample Pro and Max dashboards",
    body: "Open to everyone, no account needed. Start from a sample home, or type in your own price, loan and rent. Market figures are samples. The dashboards judge the home as a rental, so their answer can differ from the demo's.",
    href: "/demo-dashboard-pro?view=overview",
    linkLabel: "Open the Pro sample",
  },
  { title: "Free accounts", body: "You can sign up and log in, no card needed. An account doesn't add anything extra yet." },
  {
    title: "Drone tours demo",
    body: "Virtual drone tours through 3D scenes by independent creators (CC BY 4.0), one of them computer-generated. The listings and prices are made up for the demo.",
    href: "/tours",
    linkLabel: "Open the tours demo",
  },
];

export const COMING_NEXT: RoadmapItem[] = [
  { title: "Real data for your address", body: "Enter a US address to see its estimated value, likely rent, similar homes listed nearby and the latest weekly mortgage rate." },
  { title: "A public accuracy test", body: "We plan to compare our results with real home sales and publish what we find, whatever it shows." },
  { title: "Pro and Max on sale", body: "First we'll set up payments and publish clear terms. Then you'll be able to subscribe." },
  { title: "Monthly updates and alerts", body: "We plan to update your home's figures about once a month and tell you when something you're watching changes." },
  { title: "Saved reports and imports", body: "Save reports to your account, share them by link, and add a home from a listing or a document. Today you can print a report or save it as a PDF from a sample dashboard." },
  { title: "Refinancing in the quick demo", body: "The fourth decision. You can already try it in the sample Max dashboard, with a loan and rates you type in." },
];

export const NEXT_MILESTONE = COMING_NEXT[0].title;

export const STAGE_FACTS: { k: string; v: string }[] = [
  { k: "Stage", v: "Working prototype" },
  { k: "Market", v: "United States" },
  { k: "Plans", v: "Free, Pro $9.99 a month, Max $19.99 a month" },
  { k: "Payments", v: "Not open yet" },
  { k: "Next milestone", v: NEXT_MILESTONE },
  { k: "Updated", v: ROADMAP_UPDATED },
];
