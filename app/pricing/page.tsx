import Link from "next/link";
import PlanCards from "../../components/marketing/PlanCards";
import PlanTable from "../../components/marketing/PlanTable";
import SitePage, { PageHead, Section } from "../../components/marketing/SitePage";
import WaitlistForm from "../../components/marketing/WaitlistForm";
import Question from "../../components/marketing/faq/Question";
import { WAITLIST_OPEN } from "../../components/marketing/roadmapData";
import { REPORT_PRICE } from "../../lib/offers";

/**
 * app/pricing/page.tsx
 *
 * The plans, every feature in one table, what the paid plans add and the
 * billing questions. Payments are not live, so nothing here can be bought, and
 * the page says so. It promises nothing about refunds, cancellation or future
 * prices. Metadata: ./layout.tsx.
 */

const DETAILS = [
  {
    name: "Pro",
    title: "Pro: all the numbers behind a home",
    features: [
      { title: "Monthly costs and rental return", text: "Your loan payment, taxes, insurance and upkeep, and what the home could earn as a rental." },
      { title: "Similar homes and what-if tests", text: "Choose which similar homes count (example prices). Then try a different mortgage rate, rent or number of years." },
      { title: "Neighborhood facts", text: "Flood zone, typical incomes and rents, and how fast homes sell. Example figures." },
      { title: "What you can afford", text: "Enter your income, debts and savings to see whether a home fits your budget." },
      { title: "Kitchen cost planner", text: "Enter your kitchen's size and choices to get a cost range, and a summary to give to contractors." },
      { title: "A report to print or save", text: "Choose what goes in, then print it or save it as a PDF. It is not an appraisal." },
    ],
  },
  {
    name: "Max",
    title: "Max: everything in Pro, plus the bigger decisions",
    features: [
      { title: "Four big decisions, side by side", text: "Buy or rent, sell or rent out, renovate or sell as is, refinance or not. See the dollar difference each time." },
      { title: "Renovation costs, brought up to date", text: "Takes the 2024 national average cost, adds the rise in building costs since then, and shows how much might come back when you sell. Uses saved figures, not live ones." },
      { title: "What if mortgage rates change?", text: "See what the last four weeks' change in mortgage rates could mean for your home's price. You choose how strong the effect is. Uses saved rates, not live ones." },
    ],
  },
] as const;

const BILLING = [
  { question: "Will I be charged today?", answer: "No. You can't buy Pro or Max yet. You can open both dashboards for free, without a credit card or an account." },
  { question: "Is there anything to cancel?", answer: "No. Nothing is charged, so there's nothing to cancel or refund. You'll see the full terms before you ever pay." },
  {
    question: "How do I get a one-time report?",
    answer: `Ask for one on its page and tell us what you are deciding. A report is ${REPORT_PRICE}. You can't pay for it on this site: we reply by email and agree on everything first.`,
  },
  {
    question: "Can I compare more than one home?",
    answer: "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes in your browser, with your own numbers, and see them side by side in one table.",
  },
  {
    question: "Why are the plans monthly?",
    answer: "Prices, rents and mortgage rates change, and so can the right answer. With a monthly plan you can change a number and check again before you act.",
  },
] as const;

export default function PricingPage() {
  return (
    <SitePage>
      <PageHead title="Plans and pricing">
        <p className="lede">Free answers a question for our sample home. Pro shows all the numbers behind a home. Max adds the bigger decisions.</p>
        <p className="notice">
          Nothing is charged today, and Pro and Max can&apos;t be bought yet. You can open both sample dashboards for free, without an account or a credit card.
        </p>
      </PageHead>

      <section id="pricing" aria-label="Plans" className="section section--tight">
        <div className="wrap">
          <PlanCards heading="h2" />
        </div>
      </section>

      <Section
        id="compare"
        title="Compare every feature"
        isRaised
        lede={
          <>
            Need just one answer? Ask for a <Link href="/property-report">one-time report</Link>. Work with clients? See{" "}
            <Link href="/contact-sales">Real Estate Professionals</Link>.
          </>
        }
      >
        <PlanTable />
      </Section>

      <Section id="details" title="The paid plans in detail">
        {DETAILS.map(({ name, title, features }) => (
          <div key={name} className="plan-detail">
            <h3>{title}</h3>
            <dl className="trust__points">
              {features.map((feature) => (
                <div key={feature.title}>
                  <dt>{feature.title}</dt>
                  <dd>{feature.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Section>

      <Section id="billing" title="Billing questions" isRaised>
        <div className="questions">
          {BILLING.map(({ question, answer }) => (
            <Question key={question} question={question}>
              <p>{answer}</p>
            </Question>
          ))}
        </div>
        <p className="after">
          <Link href="/faq" className="link">
            Read all questions
          </Link>
        </p>
      </Section>

      {WAITLIST_OPEN ? (
        <Section id="founding-list" title="Hear when Pro and Max open" lede="Leave your email address. We'll write to you once, on the day they go on sale.">
          <WaitlistForm plan="general" />
        </Section>
      ) : null}
    </SitePage>
  );
}
