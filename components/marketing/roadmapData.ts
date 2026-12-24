/**
 * components/marketing/roadmapData.ts
 *
 * The one place that says what a visitor can do here today. The homepage's
 * question "What can I do here today?" (#works-today) reads
 * from here, so nothing is typed twice. An entry goes in only when a visitor
 * can really use it, and nothing on the site promises what is still to come.
 */

/**
 * True once NEXT_PUBLIC_WAITLIST_ENDPOINT is set (inlined at build time).
 * Until then there is no waitlist on the site at all: no call to action may
 * invite a join that can't be stored. WaitlistForm reads the
 * same variable.
 */
export const WAITLIST_OPEN = Boolean(process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT);

/**
 * Year shown in the footer copyright. A constant, not new Date(): the
 * footer renders inside client trees that are prerendered at build time,
 * so a computed year would mismatch on hydration after New Year. Update it
 * each January.
 */
export const COPYRIGHT_YEAR = 2026;

export interface TodayItem {
  title: string;
  body: string;
  /** Where a visitor can do it. */
  href: string;
  linkLabel: string;
}

export const WORKS_TODAY: TodayItem[] = [
  {
    title: "Open a full dashboard",
    body: "Start with our sample home, or type in your own price, loan and rent. Your costs and answers update as you go.",
    href: "/demo-dashboard-max?view=capital_decision",
    linkLabel: "Open the sample dashboard",
  },
  {
    title: "See a sample answer",
    body: "Pick a question and see the answer for the sample home, with the reason and the math.",
    href: "/#demo",
    linkLabel: "Pick a question",
  },
  {
    title: "Print a report",
    body: "Choose what goes in, then print it or save it as a PDF.",
    href: "/demo-dashboard-max?view=export",
    linkLabel: "See the report",
  },
  {
    title: "Fly through a home in 3D",
    body: "Watch the prices add up, one piece at a time. A demo home with demo prices.",
    href: "/flight",
    linkLabel: "Start the 3D flight",
  },
];
