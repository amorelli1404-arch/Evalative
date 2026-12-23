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
 * sample dashboard" (/demo-dashboard-pro, /demo-dashboard-max: anyone can try
 * it today) or "Planned" (nobody can use it yet, written in the future tense).
 */

type Status = "sample" | "planned";

interface Feature {
  title: string;
  body: string;
  status: Status;
}

const PRO_FEATURES: Feature[] = [
  {
    title: "Monthly costs and rental return",
    body: "See the loan payment, taxes, insurance and upkeep, and what the home could earn as a rental.",
    status: "sample",
  },
  {
    title: "Similar homes and what-if tests",
    body: "Choose which similar homes count. Then see what changes with a different mortgage rate, rent or number of years.",
    status: "sample",
  },
  {
    title: "Neighborhood facts",
    body: "Flood zone, typical incomes and rents, how fast homes sell and how prices have moved. Example figures today.",
    status: "sample",
  },
  {
    title: "Can you afford it?",
    body: "Enter your income, debts and savings to see whether a home fits your budget.",
    status: "sample",
  },
  {
    title: "Kitchen cost planner",
    body: "Enter your kitchen's size and choices to get a cost range, line by line, and a brief to hand to contractors.",
    status: "sample",
  },
  {
    title: "A report to print or save",
    body: "Choose what goes in, then print it or save it as a PDF. It is not an appraisal.",
    status: "sample",
  },
  {
    title: "As many verdicts as you like",
    body: "Will let you check your own address again whenever something changes.",
    status: "planned",
  },
  {
    title: "Monthly updates",
    body: "Will update prices, rents and mortgage rates about once a month, so you can see whether a verdict still holds.",
    status: "planned",
  },
  {
    title: "Decision journal",
    body: "Will keep a dated record of each verdict on your home and what has changed since the last one.",
    status: "planned",
  },
];

const MAX_FEATURES: Feature[] = [
  {
    title: "Four big decisions, side by side",
    body: "Buy or rent, sell or rent out, renovate or sell as is, refinance or not. See the dollar difference each time.",
    status: "sample",
  },
  {
    title: "What a renovation costs today",
    body: "Brings a 2024 project price up to today's, and shows how much might come back when you sell. Uses national averages and sample cost figures.",
    status: "sample",
  },
  {
    title: "What if mortgage rates change?",
    body: "See what a change in mortgage rates could mean for your home's price. You choose how strong the effect is. Uses saved rates today, not live ones.",
    status: "sample",
  },
  {
    title: "Up to five real homes",
    body: "Will let you look up as many as five homes by address, keep them in your account and compare them.",
    status: "planned",
  },
  {
    title: "Nearby Match",
    body: "Will show your verdict next to similar homes in your area, once we have live listings.",
    status: "planned",
  },
  {
    title: "A longer report and early access",
    body: "Will add a longer written report every quarter, and new features before everyone else gets them.",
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
    title: "The numbers behind one home, in detail",
    body: "What it costs, what it could earn as a rental, and a report to keep. You can open a sample today.",
    features: PRO_FEATURES,
  },
  {
    id: "max",
    name: "Max",
    title: "For bigger projects and bigger decisions",
    body: "Everything in Pro, plus more decisions compared and, later, up to five real homes.",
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
            <p>What you can try today, and what is planned.</p>
          </div>
          <p className="lede">
            Lines marked &ldquo;In sample dashboard&rdquo; are open to everyone today. Lines marked &ldquo;Planned&rdquo; aren&apos;t ready to use yet. The
            sample dashboards judge the home as a rental investment, so their answer can differ from the quick demo&apos;s.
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
              <p className="paid-plan__terms">We&apos;ll publish the terms before anyone is charged.</p>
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
