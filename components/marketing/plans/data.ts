// components/marketing/plans/data.ts
//
// What the three plans cost and hold (PricingSection.tsx). `planned`: nobody
// can use it yet, and it is always shown as such. The rest of Pro and Max can be
// tried in their sample dashboards, and is shown as "In the sample".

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
    blurb: "See how it works before you pay anything.",
    features: [
      { label: "The quick demo on a sample home" },
      { label: "A clear verdict and the reason for it" },
      { label: "The math behind the number" },
      { label: "3 verdicts a month once real market data is connected", planned: true },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    blurb: "The numbers behind one home, in detail.",
    features: [
      { label: "Monthly costs and rental return" },
      { label: "Prices of similar homes nearby" },
      { label: "What-if calculator" },
      { label: "Neighborhood facts" },
      { label: "A report to print or save as a PDF" },
    ],
    demo: "/demo-dashboard-pro?view=overview",
  },
  {
    id: "max",
    name: "Max",
    price: "$19.99",
    blurb: "For bigger projects and bigger money decisions.",
    features: [
      { label: "Everything in Pro" },
      { label: "Four big decisions, including refinancing" },
      { label: "What a renovation costs at today's prices" },
      { label: "What if mortgage rates change?" },
      { label: "Nearby Match", planned: true },
    ],
    demo: "/demo-dashboard-max?view=overview",
  },
];
