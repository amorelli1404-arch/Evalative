import { whenServiceIsOn } from "../../lib/api/config";
import type { LegalSection } from "../marketing/page/LegalDocument";

/**
 * components/legal/termsSections.ts
 *
 * The text of the Terms of Service. Where it depends on whether homes can be
 * looked up by address, both wordings stand here, the one for a site with the
 * account service first (lib/api/config.ts). Payments are not live, so
 * billing, cancellation and refund terms are not stated yet: they will be
 * published here before anyone is charged. It is legal text: it changes only
 * when the owner approves new wording, so the price is written out here.
 */

/** The day the terms last changed. */
export const TERMS_UPDATED = "December 28, 2026";

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: "1. Acceptance of terms",
    body: [
      "By creating an account or using Evalative, you agree to these Terms of Service. If you don't agree, please don't use the service.",
    ],
  },
  {
    heading: "2. What Evalative is, and isn't",
    body: [
      whenServiceIsOn(
        "Evalative provides automated property evaluations, worked out with formulas. They cover renovating, selling or renting out a home, renting or buying one, and refinancing. An evaluation is not an appraisal performed by a licensed appraiser and does not comply with USPAP, the national appraisal standards. It is not personalized financial, investment, tax, or legal advice, and Evalative is not a registered investment advisor, licensed appraiser, real estate broker or lender.",
        "Evalative provides automated property evaluations, worked out with formulas. They cover renovating, selling or renting out a home, and renting or buying one. Refinancing can be tried in the sample dashboard only. An evaluation is not an appraisal performed by a licensed appraiser and does not comply with USPAP, the national appraisal standards. It is not personalized financial, investment, tax, or legal advice, and Evalative is not a registered investment advisor, licensed appraiser, real estate broker or lender.",
      ),
      whenServiceIsOn(
        "For a home you add by its address, figures come from RentCast, a US property data company, and from public sources. They are modeled estimates, they may be incomplete or out of date, and they may differ from actual market value or actual outcomes. In the sample dashboard, figures are sample data or numbers you type in yourself. Always confirm significant decisions with a licensed real estate professional, appraiser, lender, or financial advisor before acting.",
        "Evalative is a working prototype. Today every result comes from a sample home, sample market data or numbers you type in yourself. None of it is an estimate of what your property is worth. Once live data is connected, figures will be modeled estimates that may differ from actual market value or actual outcomes. Always confirm significant decisions with a licensed real estate professional, appraiser, lender, or financial advisor before acting.",
      ),
    ],
  },
  {
    heading: "3. Accounts",
    body: [
      "You're responsible for the accuracy of the information you provide and for keeping your account credentials secure. Notify us promptly if you suspect unauthorized use of your account.",
    ],
  },
  {
    heading: "4. Subscriptions & billing",
    body: [
      "Evalative for Agencies, our one paid plan, is $499 a month per agency, for up to 10 agents. For a bigger agency, we agree a price with you. The plan can't be bought on this site: we arrange it with you after a demo. Nothing is charged today. Renewal, cancellation and refund terms will be published here before anyone is charged.",
    ],
  },
  {
    heading: "5. Cancellation & refunds",
    body: [
      "Because nothing is charged today, there is nothing to cancel or refund. Cancellation and refund terms will be published here before anyone is charged.",
    ],
  },
  {
    heading: "6. Acceptable use",
    body: [
      "Don't use Evalative to scrape, resell, or redistribute our data or reports at scale, attempt to reverse-engineer our evaluation methodology for a competing product, or interfere with the normal operation of the service.",
    ],
  },
  {
    heading: "7. Disclaimer of warranties",
    body: [
      "The service is provided \"as is\" without warranties of any kind, express or implied, including accuracy, merchantability, or fitness for a particular purpose. We work to keep our formulas sound, but we don't guarantee any particular evaluation, verdict, or outcome.",
    ],
  },
  {
    heading: "8. Limitation of liability",
    body: [
      "To the maximum extent permitted by law, Evalative and its team aren't liable for indirect, incidental, or consequential damages arising from your use of the service, including decisions made based on an evaluation. Our total liability for any claim is limited to the amount you paid us in the twelve months before the claim arose.",
    ],
  },
  {
    heading: "9. Changes to the service or these terms",
    body: [
      "We may update features, plans, or these terms over time. We'll post material changes here with an updated date, and continued use of the service after a change constitutes acceptance of the updated terms.",
    ],
  },
  {
    heading: "10. Governing law",
    body: ["The governing law for these terms will be named here before anyone is charged. Until then, nothing in these terms limits rights you have under the laws where you live."],
  },
  {
    heading: "11. Contact",
    body: ["Questions about these terms can be sent to support@evalative.com."],
  },
];
