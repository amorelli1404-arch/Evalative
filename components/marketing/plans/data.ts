// components/marketing/plans/data.ts
//
// What the three plans cost and hold (PricingSection.tsx). `planned`: needs
// live data or isn't built yet, and is always shown as such.

export interface PlanFeature {
  label: string;
  planned?: boolean;
}

export interface Plan {
  id: "free" | "pro" | "max";
  name: string;
  price: string;
  /** One line: who it is for. */
  blurb: string;
  features: PlanFeature[];
  /** The sample dashboard of a paid plan, on its analysis: the workspace opens on a home screen that is empty for a visitor. */
  demo?: string;
}

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "See how Evalative thinks before you pay anything.",
    features: [
      { label: "The public sample demo" },
      { label: "The four-part verdict" },
      { label: "Confidence score on every answer" },
      { label: "3 evaluations a month once real market data launches", planned: true },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    blurb: "The full financial picture behind each decision.",
    features: [
      { label: "Financial and ROI modeling" },
      { label: "Comparative market analysis" },
      { label: "What-if scenario builder" },
      { label: "Neighborhood analytics" },
      { label: "PDF report export", planned: true },
    ],
    demo: "/demo-dashboard-pro?view=overview",
  },
  {
    id: "max",
    name: "Max",
    price: "$19.99",
    blurb: "For owners weighing bigger projects and capital moves.",
    features: [
      { label: "Everything in Pro" },
      { label: "Capital decision engine" },
      { label: "Dynamic renovation ROI with material and labor costs", planned: true },
      { label: "Micro-market sensitivity and rate tracking", planned: true },
      { label: "Nearby Match", planned: true },
    ],
    demo: "/demo-dashboard-max?view=overview",
  },
];
