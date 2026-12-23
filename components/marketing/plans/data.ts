// components/marketing/plans/data.ts
//
// What the three plans cost and hold (PricingSection.tsx, PlanLedger.tsx). Only
// what a visitor can open today: Free on the homepage, Pro and Max in their
// sample dashboards. A line about figures that are examples says so itself.

import { SAMPLE_DASHBOARD } from "../dashboard/links";

export interface Plan {
  id: "free" | "pro" | "max";
  name: string;
  price: string;
  /** One line: who it is for. */
  blurb: string;
  features: string[];
  /** The sample dashboard of a paid plan. */
  demo?: string;
}

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "One clear answer, to see how it works.",
    features: ["Renovate, sell, rent or buy", "A clear answer for our sample home", "The reason, and the math behind it", "No credit card"],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    blurb: "All the numbers behind a home.",
    features: ["Monthly costs and rental return", "Similar homes (example prices)", "What-if calculator", "Neighborhood facts (example figures)", "A report to print or save as a PDF"],
    demo: SAMPLE_DASHBOARD.pro,
  },
  {
    id: "max",
    name: "Max",
    price: "$19.99",
    blurb: "For bigger projects and bigger decisions.",
    features: ["Everything in Pro", "Four big decisions, side by side", "Refinance or keep your rate", "Renovation costs, brought up to date", "What if mortgage rates change?"],
    demo: SAMPLE_DASHBOARD.max,
  },
];
