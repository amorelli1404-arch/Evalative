import DashboardLink from "../../components/marketing/DashboardLink";
import BillingQuestions from "../../components/marketing/page/pricing/BillingQuestions";
import FoundingList from "../../components/marketing/page/pricing/FoundingList";
import { SAMPLE_DASHBOARD } from "../../components/marketing/dashboard/links";
import PlanLedger from "../../components/marketing/page/pricing/PlanLedger";
import PriceReasons from "../../components/marketing/page/pricing/PriceReasons";
import LineReveal from "../../components/marketing/motion/LineReveal";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import PlanHighlights from "../../components/marketing/PlanHighlights";
import PricingSection from "../../components/marketing/PricingSection";
import { WAITLIST_OPEN } from "../../components/marketing/roadmapData";
import { buttonProps } from "../../components/marketing/ui";
import { whenServiceIsOn } from "../../lib/api/config";
import "../../components/marketing/page/pricing-page.css";

/**
 * app/pricing/page.tsx
 *
 * The plans at their own address, with room for the comparison, the reasoning
 * and billing questions; the homepage has a chapter about them for visitors
 * who are reading through. Metadata: ./layout.tsx.
 *
 *   the lake house   the promise, then the plans and the two offers without a subscription (#pricing)
 *   dark ground      every feature in one table (#compare)
 *   a house at dusk  what the paid plans add, line by line
 *   dark ground      the reasons, billing questions, and the waitlist once it is open
 *   the city         the last invitation
 *
 * Honesty rules for this page: payments are not live, so nothing here can be
 * bought, and it says so. Only what one can open today is listed. The page
 * makes no promises about money back, stopping a plan or future prices:
 * billing terms will be published before anyone is charged.
 */

const REASSURANCES = [
  "Nothing is charged today",
  "No account or credit card needed",
  "No commissions or referral fees",
];

export default function PricingPage() {
  const gold = buttonProps("gold");
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="lakeHouse" labelledBy="page-title" className="pricing-open">
        <PageOpener
          title="Simple prices. Free to try."
          lede={
            <p>{whenServiceIsOn("Free answers one question at a time and looks up one home by its address.", "Free answers a question for our sample home.")} In the Pro and Max dashboards you can type in your own numbers.</p>
          }
        >
          <ul role="list" className="pricing-facts">
            {REASSURANCES.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </PageOpener>

        <section id="pricing" aria-labelledby="pricing-title" className="pricing-plans">
          <div className="wrap">
            <div className="pricing-head">
              <h2 id="pricing-title" tabIndex={-1} className="title">
                Compare the plans. <span>Start with Free.</span>
              </h2>
              <p className="lede">
                Free gives you one clear answer. Pro shows all the numbers behind a home. Max adds the bigger decisions.
              </p>
            </div>
            <PricingSection />
          </div>
        </section>
      </EveningSection>

      <PlanLedger />
      <PlanHighlights />

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark pricing-ground">
        <PriceReasons />
        <BillingQuestions />
        {WAITLIST_OPEN ? (
          <div className="wrap pricing-list">
            <FoundingList />
          </div>
        ) : null}
      </div>

      <EveningSection hour="late" photo="city" labelledBy="closing-title" className="pricing-end">
        <div className="wrap pricing-end__in">
          <h2 id="closing-title" className="title">
            <LineReveal text="Start free, no card needed" />
          </h2>
          <p className="lede">
            Open the dashboard, look around the sample home, then type in your own numbers.
          </p>
          <DashboardLink href={SAMPLE_DASHBOARD.max} {...gold}>
            <span>Open the sample dashboard</span>
          </DashboardLink>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
