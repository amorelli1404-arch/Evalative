import BillingQuestions from "../../components/marketing/page/pricing/BillingQuestions";
import FoundingList from "../../components/marketing/page/pricing/FoundingList";
import JumpLink from "../../components/marketing/page/pricing/JumpLink";
import PlanLedger from "../../components/marketing/page/pricing/PlanLedger";
import PriceReasons from "../../components/marketing/page/pricing/PriceReasons";
import LineReveal from "../../components/marketing/motion/LineReveal";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import PlanHighlights from "../../components/marketing/PlanHighlights";
import PricingSection from "../../components/marketing/PricingSection";
import { buttonProps } from "../../components/marketing/ui";
import "../../components/marketing/page/pricing-page.css";

/**
 * app/pricing/page.tsx
 *
 * The plans at their own address, with room for the comparison, the reasoning
 * and billing questions; the homepage has a chapter about them for visitors
 * who are reading through. Metadata: ./layout.tsx.
 *
 *   the lake house   the promise, then the three plans (#pricing)
 *   dark ground      every feature in one table (#compare)
 *   a house at dusk  what the paid plans add, line by line
 *   dark ground      the reasons, billing questions, the waitlist (#founding-list)
 *   the city         the last invitation
 *
 * Honesty rules for this page: payments are not live, so nothing here can be
 * bought. Whatever is not built yet says "Planned", and the page makes no
 * promises about money back, stopping a plan or future prices: billing terms
 * will be published before anyone is charged.
 */

const REASSURANCES = [
  "Nothing is charged today",
  "No account needed to look around",
  "Terms published before anyone pays",
  "No commissions or referral fees",
];

export default function PricingPage() {
  const seePlans = buttonProps("gold");
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="lakeHouse" labelledBy="page-title" className="pricing-open">
        <PageOpener
          title="Three plans, and free to look around today"
          lede={
            <p>
              Try the quick demo and both sample dashboards first. Pro and Max will go on sale once real market data is connected and we can
              take payments.
            </p>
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
                Free shows you a clear answer on a sample home. Pro shows the numbers behind a home in detail. Max adds more decisions and
                tools for bigger projects.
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
        <div className="wrap pricing-list">
          <FoundingList />
        </div>
      </div>

      <EveningSection hour="late" photo="city" labelledBy="closing-title" className="pricing-end">
        <div className="wrap pricing-end__in">
          <h2 id="closing-title" className="title">
            <LineReveal text="Start free, no card needed" />
          </h2>
          <p className="lede">
            You can look around without an account too. Pro and Max aren&apos;t on sale yet, but a sample of each is open to everyone.
          </p>
          <JumpLink to="pricing" focus="pricing-title" className={seePlans.className} style={seePlans.style}>
            <span>See the plans</span>
          </JumpLink>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
