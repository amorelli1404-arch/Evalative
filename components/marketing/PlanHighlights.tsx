import { whenServiceIsOn } from "../../lib/api/config";
import DashboardLink from "./DashboardLink";
import ChapterBackdrop from "./chapters/ChapterBackdrop";
import LineReveal from "./motion/LineReveal";
import { SAMPLE_DASHBOARD } from "./dashboard/links";
import { StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PlanHighlights.tsx
 *
 * What the paid plan holds, on /pricing below the comparison
 * (page/pricing-page.css). Prices are not repeated here; PricingSection shows
 * them. Payments are not live, so nothing here can be bought.
 *
 * The heading stands on one photo; then the plan is a list of large lines with
 * its name beside them. Every line can be tried today in the sample dashboard
 * (/demo-dashboard-max).
 */

interface Feature {
  title: string;
  body: string;
}

const FEATURES: Feature[] = [
  { title: "Monthly costs and rental income", body: "Your loan payment, taxes, insurance and upkeep, and what the home could earn as a rental." },
  { title: "Similar homes, and trying new numbers", body: `Choose which similar homes count${whenServiceIsOn("", " (example prices)")}. Then try a different mortgage rate, rent or number of years.` },
  { title: "Neighborhood facts", body: `Flood zone, typical incomes and rents, and how fast homes sell.${whenServiceIsOn("", " Example figures.")}` },
  { title: "What you can afford", body: "Enter your income, debts and savings to see whether a home fits your budget." },
  { title: "Kitchen cost planner", body: "Enter your kitchen's size and choices to get a cost range, and a summary to give to contractors." },
  { title: "Four big decisions, side by side", body: "Buy or rent, sell or rent out, renovate or sell as is, get a new loan or keep yours. See the dollar difference each time." },
  { title: "Renovation costs, brought up to date", body: `Takes the 2024 national average cost, adds the rise in building costs since then, and shows how much might come back when you sell.${whenServiceIsOn("", " Uses saved figures, not live ones.")}` },
  { title: "What if mortgage rates change?", body: `See what the last four weeks' change in mortgage rates could mean for your home's price. You choose how strong the effect is.${whenServiceIsOn("", " Uses saved rates, not live ones.")}` },
  { title: "A report to print or save", body: "Choose what goes in, then print it or save it as a PDF. It is not an appraisal." },
];

export default function PlanHighlights() {
  const cta = buttonProps("outlineDark");
  return (
    <section data-hour="late" data-theme="ink" aria-labelledby="plan-highlights-title" className="chapter mk-focus-dark pricing-detail">
      <div className="pricing-detail__open">
        <ChapterBackdrop photo="facade" />
        <div className="wrap pricing-head">
          <div>
            <h2 id="plan-highlights-title" className="title">
              <LineReveal text="Everything in Evalative Max" start="top 98%" />
            </h2>
          </div>
          <p className="lede">
            One plan, with every tool we have.
          </p>
        </div>
      </div>

      <div className="pricing-detail__plans">
        <article aria-labelledby="detail-max" className="wrap paid-plan">
          <div className="paid-plan__side">
            <h3 id="detail-max">
              <span className="title">Evalative Max</span> <span className="title title--sm">All the numbers behind a home</span>
            </h3>
            <p className="lede">What it costs, what it could earn as a rental, and the four biggest decisions compared.</p>
            <StatusTag tone="live" onDark>
              Free to try
            </StatusTag>
            <DashboardLink href={SAMPLE_DASHBOARD} className={cta.className} style={cta.style}>
              <span>Open the sample dashboard</span>
            </DashboardLink>
          </div>
          <ul role="list" className="paid-plan__lines">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <b className="title title--sm">{f.title}</b>
                <p>{f.body}</p>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
