import DashboardLink from "./DashboardLink";
import ChapterBackdrop from "./chapters/ChapterBackdrop";
import LineReveal from "./motion/LineReveal";
import { StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PlanHighlights.tsx
 *
 * What the two paid plans are designed to include, on /pricing below the
 * comparison (page/pricing-page.css). Prices are not repeated here;
 * PricingSection shows them. Payments are not live, so nothing here can be
 * bought.
 *
 * The heading stands on one photo; then each plan is a list of large lines
 * with its name beside them. Every line says at its end where it stands: "In
 * sample dashboard" (/demo-dashboard-pro, /demo-dashboard-max) or "Planned",
 * and what is planned is written in the future tense.
 */

type Status = "sample" | "planned";

interface Feature {
  title: string;
  body: string;
  status: Status;
}

const PRO_FEATURES: Feature[] = [
  {
    title: "Financial and ROI modeling",
    body: "Return by project type, plus a financing calculator for the monthly cost.",
    status: "sample",
  },
  {
    title: "Market analysis and what-if builder",
    body: "Choose which comparable listings count, then test rate changes, holding periods and vacancy.",
    status: "sample",
  },
  {
    title: "Neighborhood analytics",
    body: "Local drivers and market momentum around the home.",
    status: "sample",
  },
  {
    title: "Unlimited evaluations",
    body: "Designed to let you run as many scenarios as you like on one property: renovate, sell, rent or buy.",
    status: "planned",
  },
  {
    title: "Monthly refreshes",
    body: "Will update prices, rents and mortgage rates each month, so the verdict can move with the market.",
    status: "planned",
  },
  {
    title: "Full Decision Journal",
    body: "Will log every verdict month by month, so you can see whether it still holds before you act.",
    status: "planned",
  },
  {
    title: "PDF report export",
    body: "Will produce a formal report you can share with co-buyers or lenders.",
    status: "planned",
  },
];

const MAX_FEATURES: Feature[] = [
  {
    title: "Capital decision engine",
    body: "Rent-vs-buy and sell-vs-rent recommendations, with the dollar gap between them, from one set of assumptions.",
    status: "sample",
  },
  {
    title: "Up to five properties",
    body: "Will add a portfolio view to compare decisions across all of them side by side.",
    status: "planned",
  },
  {
    title: "Dynamic renovation ROI engine",
    body: "Will adjust recoup rates for current material and labor cost movement, not a static average.",
    status: "planned",
  },
  {
    title: "Rate sensitivity tracking",
    body: "Will show how much your local market moves for every 1% change in mortgage rates.",
    status: "planned",
  },
  {
    title: "Nearby Match",
    body: "Will set your verdict next to comparable homes around you, once a listings source is connected.",
    status: "planned",
  },
  {
    title: "Quarterly deep-dive report and early access",
    body: "Designed to add a fuller written report each quarter, and new features before general release.",
    status: "planned",
  },
];

const STATUS_LABEL: Record<Status, string> = {
  sample: "In sample dashboard",
  planned: "Planned",
};

const PAID = [
  {
    id: "pro",
    name: "Pro",
    title: "Everything you need for one property",
    body: "The full deep-dive dashboard, designed to refresh every month. You can explore a sample of it today.",
    features: PRO_FEATURES,
  },
  {
    id: "max",
    name: "Max",
    title: "For bigger projects and capital moves",
    body: "Everything in Pro, plus extra decision engines and room for more than one property.",
    features: MAX_FEATURES,
  },
] as const;

export default function PlanHighlights() {
  const cta = buttonProps("outlineDark");
  return (
    <section data-hour="late" data-theme="ink" aria-labelledby="plan-highlights-title" className="chapter mk-focus-dark pricing-detail">
      <div className="pricing-detail__open">
        <ChapterBackdrop photo="facade" />
        <div className="wrap pricing-head">
          <div>
            <h2 id="plan-highlights-title" className="title">
              <LineReveal text="The paid plans, in detail" start="top 98%" />
            </h2>
            <p>What the paid plans are designed to include.</p>
          </div>
          <p className="lede">
            Free gives you an account today; evaluations run on the sample demo, and a limit of 3 a month is planned for when real market
            data launches. Pro and Max are designed to turn a one-time answer into something that keeps working as the market moves. Neither
            is on sale yet.
          </p>
        </div>
      </div>

      <div className="pricing-detail__plans">
        {PAID.map((plan) => (
          <article key={plan.id} aria-labelledby={`detail-${plan.id}`} className="wrap paid-plan">
            <div className="paid-plan__side">
              <h3 id={`detail-${plan.id}`}>
                <span className="title">{plan.name}</span> <span className="title title--sm">{plan.title}</span>
              </h3>
              <p className="lede">{plan.body}</p>
              <StatusTag tone="soon" onDark>
                Not on sale yet
              </StatusTag>
              <DashboardLink href={`/demo-dashboard-${plan.id}?view=overview`} className={cta.className} style={cta.style}>
                <span>Explore the sample {plan.name} dashboard</span>
              </DashboardLink>
              <p className="paid-plan__terms">Nothing is charged today. Terms will be published before anyone is charged.</p>
            </div>
            <ul role="list" className="paid-plan__lines">
              {plan.features.map((f) => (
                <li key={f.title} data-status={f.status}>
                  <b className="title title--sm">{f.title}</b>
                  <span className="paid-plan__state">{STATUS_LABEL[f.status]}</span>
                  <p>{f.body}</p>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
