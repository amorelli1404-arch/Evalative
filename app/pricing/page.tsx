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
  "Paid plans aren't on sale yet",
  "Terms will be published before anyone is charged",
  "No commissions or referral fees",
];

export default function PricingPage() {
  const seePlans = buttonProps("gold");
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="lakeHouse" labelledBy="page-title" className="pricing-open">
        <PageOpener
          title="Priced so the answer is worth more than what you paid for it"
          lede={
            <p>
              Start free: sign-up works today and the sample demo is open to everyone. Pro and Max are designed to keep watching the market
              for you; they will open once real market data and payments are in place.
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
                Simple plans. <span>Nothing is charged today.</span>
              </h2>
              <p className="lede">
                Payments aren&apos;t live yet. Free accounts work now on sample data; Pro and Max open after real market data and payments are
                in place.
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
            Free accounts work today; evaluations run on the sample demo during the prototype. Paid plans aren&apos;t on sale yet, and their
            terms will be published before anyone is charged.
          </p>
          <JumpLink to="pricing" focus="pricing-title" className={seePlans.className} style={seePlans.style}>
            <span>See the plans</span>
          </JumpLink>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
