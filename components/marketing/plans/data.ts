// components/marketing/plans/data.ts
//
// What the plans cost and hold (PricingSection.tsx, PlanLedger.tsx). Only what a
// visitor can open today: Free on the homepage, Evalative Max in the sample
// dashboard. A line about figures that are examples says so itself.
//
// Beside the two plans stand two offers without a subscription: a one-time
// report and Real Estate Professionals. Neither can be bought on the site, so
// each leads to a page with an inquiry form.

import { whenServiceIsOn } from "../../../lib/api/config";
import { REPORT_PRICE } from "../../../lib/offers";
import { SAMPLE_DASHBOARD } from "../dashboard/links";

export interface Plan {
  id: "free" | "max";
  name: string;
  price: string;
  /** One line: who it is for. */
  blurb: string;
  features: string[];
  /** The sample dashboard of the paid plan. */
  demo?: string;
}

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "For a first look: one clear answer.",
    features: ["Renovate, sell, rent or buy", whenServiceIsOn("One home looked up by its address", "A clear answer for our sample home"), "The reason, and the math behind it", "No credit card"],
  },
  {
    id: "max",
    name: "Evalative Max",
    price: "$19.99",
    blurb: "For owners and buyers who want all the numbers behind a home, and the big decisions compared.",
    features: [
      "Everything in Free",
      "Monthly costs and rental income",
      whenServiceIsOn("Similar homes nearby", "Similar homes (example prices)"),
      whenServiceIsOn("Neighborhood facts", "Neighborhood facts (example figures)"),
      "Try out different numbers",
      "Four big decisions, side by side",
      "Get a new loan or keep yours",
      "Renovation costs, brought up to date",
      "What if mortgage rates change?",
      "A report to print or save as a PDF",
    ],
    demo: SAMPLE_DASHBOARD,
  },
];

export interface Offer {
  id: "report" | "professionals";
  name: string;
  price: string;
  priceNote: string;
  blurb: string;
  features: string[];
  action: { label: string; href: string };
  /** What to know before pressing the button. */
  note: string;
}

export const REPORT_OFFER: Offer = {
  id: "report",
  name: "One-Time Report",
  price: REPORT_PRICE,
  priceNote: "per report",
  blurb: "For homeowners with one decision to make.",
  features: ["One home, with your own numbers", "The choices compared in dollars", "Every assumption and the math", "A PDF to keep, print or share"],
  action: { label: "Ask for a report", href: "/property-report" },
  note: "No subscription. We reply by email.",
};

export const PROFESSIONAL_OFFER: Offer = {
  id: "professionals",
  name: "Real Estate Professionals",
  price: "Custom",
  priceNote: "pricing",
  blurb: "For agents, brokers, investors and teams who analyze homes often.",
  features: [
    "Everything in Evalative Max, for one property after another",
    "Reports with your company name and contact details",
    "Saved properties and what-if tests, side by side",
    "Team access or more properties: ask us",
  ],
  action: { label: "Contact Sales", href: "/contact-sales" },
  note: "Tell us about your team. We reply by email.",
};

export const OFFERS: readonly Offer[] = [REPORT_OFFER, PROFESSIONAL_OFFER];
