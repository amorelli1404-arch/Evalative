import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "../../components/marketing/DashboardLink";
import LineReveal from "../../components/marketing/motion/LineReveal";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import { GROUPS } from "../../components/marketing/page/faq/questions";
import PlanQuestions from "../../components/marketing/page/pricing/PlanQuestions";
import PlanHighlights from "../../components/marketing/PlanHighlights";
import PricingSection from "../../components/marketing/PricingSection";
import { buttonProps } from "../../components/marketing/ui";
import { BOOK_DEMO, PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_NAME, SEE_SAMPLE } from "../../lib/plan";
import { pageMetadata } from "../../lib/site";
import "../../components/marketing/page/pricing-page.css";

/**
 * app/pricing/page.tsx
 *
 * The one plan at its own address, with room for everything it holds.
 *
 *   the lake house   the promise and the price, then the plan (#pricing)
 *   a house at dusk  what the plan holds, in groups, and what it does not do
 *   dark ground      questions about the plan
 *   the city         the last invitation
 *
 * Nothing can be bought on the site, and the page says so. It makes no
 * promises about money back, cancellation or future prices.
 */

export const metadata: Metadata = pageMetadata({
  title: "Pricing",
  description: `One plan for your whole agency. ${PLAN_NAME} is ${PLAN_LINE}, with everything included. ${PLAN_CUSTOM_LINE}. Book a demo or open the sample dashboard.`,
  path: "/pricing",
});

const FACTS = ["Everything is included", "Each agent has their own login", "No share of your commission"];

/** Asked here as well as on /faq, in this order. */
const QUESTION_IDS = ["how-do-we-start", "how-many-agents", "what-about-cancellation-and-refunds", "how-does-evalative-make-money"];
const ALL_QUESTIONS = GROUPS.flatMap((group) => group.questions);
const PLAN_QUESTIONS = QUESTION_IDS.flatMap((id) => ALL_QUESTIONS.filter((question) => question.id === id));

export default function PricingPage() {
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="lakeHouse" labelledBy="page-title" className="pricing-open">
        <PageOpener title="One plan for your whole agency." lede={<p>Your clients, listings and valuations in one dashboard. {PLAN_LINE}. {PLAN_CUSTOM_LINE}.</p>}>
          {/* Below 1280px the header has no button of its own (nav.css). */}
          <Link href={BOOK_DEMO.href} {...buttonProps("main", "pricing-open__ask")}>
            <span>{BOOK_DEMO.label}</span>
          </Link>
          <ul role="list" className="pricing-facts">
            {FACTS.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </PageOpener>

        <section id="pricing" aria-labelledby="pricing-title" className="pricing-plans">
          <div className="wrap">
            <div className="pricing-head">
              <h2 id="pricing-title" tabIndex={-1} className="title">
                What it costs
              </h2>
              <p className="lede">The price is for the agency, not for each agent.</p>
            </div>
            <PricingSection />
          </div>
        </section>
      </EveningSection>

      <PlanHighlights />

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark pricing-ground">
        <PlanQuestions questions={PLAN_QUESTIONS} />
      </div>

      <EveningSection hour="late" photo="city" labelledBy="closing-title" className="pricing-end">
        <div className="wrap pricing-end__in">
          <h2 id="closing-title" className="title">
            <LineReveal text="See it before you decide" />
          </h2>
          <p className="lede">Tell us about your agency and we reply by email. Or look around the sample dashboard now, without an account.</p>
          <div className="pricing-end__ways">
            <Link href={BOOK_DEMO.href} {...buttonProps("main")}>
              <span>{BOOK_DEMO.label}</span>
            </Link>
            <DashboardLink href={SEE_SAMPLE.href} className="text-link">
              {SEE_SAMPLE.label}
            </DashboardLink>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
