// components/marketing/dashboard/views.ts
//
// The three pages of the sample dashboard that the homepage shows (links.ts has
// the addresses that open them). The pictures are photographs of those very pages
// (scripts/build-dashboard-pictures.mjs). The figures beside them come from the
// same formulas as the dashboard's own, and are never typed in.

import { SAMPLES, SAMPLE_HOME } from "../../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs } from "../../../lib/premiumTypes";
import type { DashboardViewId } from "./links";


export interface DashboardView {
  id: DashboardViewId;
  /** The tab: one word, so the three stand side by side on a phone. */
  tab: string;
  /** The question this page answers. */
  title: string;
  text: string;
}

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

const COSTS = calculateFinancing(toFinancingInputs(DEFAULT_ASSUMPTIONS));

/** What the sample home costs its owner a month: the loan, taxes, insurance and upkeep. */
export const MONTHLY_COST = usd(COSTS.totalMonthlyCost);

/** The same, line by line. Lines that are zero for the sample home (HOA fees) are left out. */
export const MONTHLY_BILL: readonly (readonly [label: string, value: string])[] = (
  [
    ["Loan payment", COSTS.monthlyMortgagePayment],
    ["Property tax", COSTS.monthlyPropertyTax],
    ["Upkeep", COSTS.monthlyMaintenance],
    ["Insurance", COSTS.monthlyInsurance],
    ["HOA fees", COSTS.monthlyHoa],
  ] as const
)
  .filter(([, value]) => value > 0)
  .map(([label, value]) => [label, usd(value)] as const);

/** The page's largest figure is what is left when the home is rented out: the caption has to explain it. */
const LEFT_OVER = Math.round(DEFAULT_ASSUMPTIONS.monthlyRent) - Math.round(COSTS.totalMonthlyCost);
const AS_A_RENTAL = `Rent it out for ${usd(DEFAULT_ASSUMPTIONS.monthlyRent)} and you\u2019d ${LEFT_OVER < 0 ? `be ${usd(-LEFT_OVER)} short` : `have ${usd(LEFT_OVER)} left`} each month.`;

const { number, verdict } = SAMPLES.rent_vs_buy;
const [ahead, behind] = verdict.startsWith("Buying") ? ["buying", "renting"] : ["renting", "buying"];

export const DASHBOARD_VIEWS: readonly DashboardView[] = [
  {
    id: "capital_decision",
    tab: "Answer",
    title: "Which choice leaves you better off?",
    text: `Four big decisions, side by side. For this sample home, ${ahead} comes out ${number.replace("+", "")} ahead of ${behind} over ${SAMPLE_HOME.years} years.`,
  },
  {
    id: "financial",
    tab: "Costs",
    title: "What does the home cost each month?",
    text: `The loan, taxes, insurance and upkeep: ${MONTHLY_COST} a month here. ${AS_A_RENTAL} Move a slider and the results update.`,
  },
  {
    id: "renovation",
    tab: "Renovation",
    title: "How much of a renovation comes back when you sell?",
    text: "Kitchens, bathrooms, additions and yards, at US average costs. Got a quote? Type it in and see what changes.",
  },
];

/** The sizes the pictures are made in: CSS pixels, and the window each is for. */
export const PICTURE_SIZES = [
  { name: "wide", width: 1156, height: 528, media: "(min-width: 1024px)" },
  { name: "middle", width: 820, height: 680, media: "(min-width: 600px)" },
  { name: "phone", width: 390, height: 560, media: null },
] as const;

export const pictureSrc = (view: DashboardViewId, size: (typeof PICTURE_SIZES)[number]["name"]) => `/dashboard/${view}-${size}.webp`;
