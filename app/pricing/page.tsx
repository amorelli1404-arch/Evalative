import BillingQuestions from "../../components/marketing/page/pricing/BillingQuestions";
import FoldedLetter from "../../components/marketing/page/pricing/FoldedLetter";
import JumpLink from "../../components/marketing/page/pricing/JumpLink";
import PlanLedger from "../../components/marketing/page/pricing/PlanLedger";
import PriceTags from "../../components/marketing/page/pricing/PriceTags";
import WaitlistEnvelope from "../../components/marketing/page/pricing/WaitlistEnvelope";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import PlanHighlights from "../../components/marketing/PlanHighlights";
import PricingSection from "../../components/marketing/PricingSection";
import { buttonProps } from "../../components/marketing/ui";
import HouseSlot from "../../components/marketing/voxels/HouseSlot";
import "../../components/marketing/page/pricing-page.css";

/**
 * app/pricing/page.tsx
 *
 * The plans at their own address, with room for the comparison, the reasoning
 * and billing questions; the homepage has a chapter about them for visitors
 * who are reading through. Metadata: ./layout.tsx.
 *
 * The page buys no house, it shows three: their lots with the deeds, the
 * schedule that compares them line by line on the same three stocks of paper,
 * and the paid ones cut open, lit where one can already walk in and a bare
 * timber frame where nothing is built yet.
 *
 *   dusk   opener, the deeds (#pricing)
 *   late   the schedule, the two houses, the envelope (#founding-list)
 *   dawn   the letter with the reasons, billing questions, the last invitation
 *
 * Honesty rules for this page: payments are not live, so nothing here can be
 * bought. Whatever is not built yet says "Planned", and the page makes no
 * promises about money back, stopping a plan or future prices: billing terms
 * will be published before anyone is charged.
 */
export default function PricingPage() {
  const key = buttonProps("gold", "invite__key");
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
          <PriceTags />
        </PageOpener>

        {/* street-wrap: not a layer of its own, so the lots can lie under the storm (pricing.css). */}
        <section id="pricing" aria-labelledby="pricing-title" className="photo-body deeds">
          <div className="page-wrap street-wrap">
            <div className="sheet-head" data-quiet="">
              <h2 id="pricing-title" tabIndex={-1} className="solid page-h2">
                Simple plans. <span className="inline-block">Nothing is charged today.</span>
              </h2>
              <p className="page-lede">
                Payments aren&apos;t live yet. Free accounts work now on sample data; Pro and Max open after real market data and payments are
                in place.
              </p>
            </div>
            <PricingSection />
          </div>
        </section>
      </EveningSection>

      <EveningSection hour="late" photo="kitchen" labelledBy="compare-title" street>
        <div className="photo-body late-body">
          <PlanLedger />
          <PlanHighlights />
          <div className="page-wrap">
            <WaitlistEnvelope />
          </div>
        </div>
      </EveningSection>

      <EveningSection hour="dawn" photo="dawn" labelledBy="thinking-title" className="pricing-dawn">
        <div className="daybreak" aria-hidden="true" />
        <div className="photo-open photo-open--top dawn-body">
          <FoldedLetter />
          <BillingQuestions />
          <section aria-labelledby="closing-title" className="page-wrap invite" data-slide="">
            <div className="invite__text" data-quiet="">
              <h2 id="closing-title" className="solid page-h2">
                Start free, no card needed
              </h2>
              <p className="page-lede">
                Free accounts work today; evaluations run on the sample demo during the prototype. Paid plans aren&apos;t on sale yet, and
                their terms will be published before anyone is charged.
              </p>
              <JumpLink to="pricing" focus="pricing-title" className={key.className} style={key.style}>
                See the plans
              </JumpLink>
            </div>
            {/* The house on the Free lot. */}
            <HouseSlot house="cottage" hour="dawn" yaw={0.12} className="invite__house" />
          </section>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
