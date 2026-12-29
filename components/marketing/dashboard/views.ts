// components/marketing/dashboard/views.ts
//
// The five pages of the sample dashboard that the homepage shows (links.ts has the
// addresses that open them). In this order the tabs fit in two rows on the smallest
// phones. The pictures are photographs of those very pages
// (scripts/build-dashboard-pictures.mjs). The figures beside them are the sample
// valuation's own (lib/marketingValuation.ts), and are never typed in.

import { SAMPLE_VALUATION } from "../../../lib/marketingValuation";
import type { DashboardViewId } from "./links";

export interface DashboardView {
  id: DashboardViewId;
  /** The tab: one word, so that five fit in two rows on a phone. */
  tab: string;
  /** The question this page answers. */
  title: string;
  text: string;
}

const { address, saleCount, range, midpoint } = SAMPLE_VALUATION;

export const DASHBOARD_VIEWS: readonly DashboardView[] = [
  {
    id: "home",
    tab: "Today",
    title: "What needs you today?",
    text: "Next steps with clients, tasks for your listings and your own follow-ups, on the day they are due. They stand on the first page you open, with your market\u2019s figures and your latest valuations.",
  },
  {
    id: "valuations",
    tab: "Valuation",
    title: "What is the home worth, and why?",
    text: `${saleCount} adjusted sales put ${address} at ${range}, with a midpoint of ${midpoint}. You see each sale behind the range and how strong the evidence is.`,
  },
  {
    id: "listings",
    tab: "Pipeline",
    title: "Where does every listing stand?",
    text: "Stage, next task, list price and days on market, from the first contact to closing. Your whole agency works from the same list.",
  },
  {
    id: "opportunities",
    tab: "Opportunities",
    title: "What could you act on next?",
    text: "A listing that has been on the market too long, a lead without a valuation, a listing nearby that ended without a sale. Each one shows its evidence and a next step, and you can assign it to an agent.",
  },
  {
    id: "presentation",
    tab: "Presentation",
    title: "What do you hand your client?",
    text: "A listing presentation with your agency\u2019s name: the value range, the list price you recommend, every sale behind it and, once you enter the costs, what your client keeps at each price. Print it, save it as a PDF or send it as a private link.",
  },
];

/** The sizes the pictures are made in: CSS pixels, and the window each is for. */
export const PICTURE_SIZES = [
  { name: "wide", width: 1156, height: 528, media: "(min-width: 1024px)" },
  { name: "middle", width: 820, height: 670, media: "(min-width: 600px)" },
  { name: "phone", width: 340, height: 560, media: null },
] as const;

export const pictureSrc = (view: DashboardViewId, size: (typeof PICTURE_SIZES)[number]["name"]) => `/pictures/${view}-${size}.webp`;
