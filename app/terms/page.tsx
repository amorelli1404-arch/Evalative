import type { Metadata } from "next";
import LegalDocument, { type LegalSection } from "../../components/marketing/page/LegalDocument";

/**
 * app/terms/page.tsx
 *
 * Terms of Service. Payments are not live, so billing, cancellation and
 * refund terms are not stated yet: they will be published here before
 * anyone is charged. Refinancing is in the sample Max dashboard only.
 */

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that apply when you use Evalative, a working prototype.",
  alternates: { canonical: "/terms" },
};

const SECTIONS: LegalSection[] = [
  {
    heading: "1. Acceptance of terms",
    body: [
      "By creating an account or using Evalative, you agree to these Terms of Service. If you don't agree, please don't use the service.",
    ],
  },
  {
    heading: "2. What Evalative is, and isn't",
    body: [
      "Evalative provides automated property evaluations, worked out with formulas. They cover renovating, selling or renting out a home, and renting or buying one. Refinancing can be tried in the sample Max dashboard only. An evaluation is not an appraisal performed by a licensed appraiser and does not comply with USPAP, the national appraisal standards. It is not personalized financial, investment, tax, or legal advice, and Evalative is not a registered investment advisor, licensed appraiser, real estate broker or lender.",
      "Evalative is a working prototype. Today every result comes from a sample home, sample market data or numbers you type in yourself. None of it is an estimate of what your property is worth. Once live data is connected, figures will be modeled estimates that may differ from actual market value or actual outcomes. Always confirm significant decisions with a licensed real estate professional, appraiser, lender, or financial advisor before acting.",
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
      "Paid plans are not on sale yet, and nothing is charged today. When paid plans open, Pro and Max will be monthly subscriptions. Pricing, renewal, cancellation and refund terms will be published here before anyone is charged.",
    ],
  },
  {
    heading: "5. Free tier",
    body: [
      "The Free tier needs no credit card. While Evalative is a prototype, results use sample data or numbers you type in. We may adjust the scope of the Free tier going forward, and we'll post changes here.",
    ],
  },
  {
    heading: "6. Cancellation & refunds",
    body: [
      "Because nothing is charged today, there is nothing to cancel or refund. Cancellation and refund terms will be published here before paid plans open.",
    ],
  },
  {
    heading: "7. Acceptable use",
    body: [
      "Don't use Evalative to scrape, resell, or redistribute our data or reports at scale, attempt to reverse-engineer our evaluation methodology for a competing product, or interfere with the normal operation of the service.",
    ],
  },
  {
    heading: "8. Disclaimer of warranties",
    body: [
      "The service is provided \"as is\" without warranties of any kind, express or implied, including accuracy, merchantability, or fitness for a particular purpose. We work to keep our formulas sound, but we don't guarantee any particular evaluation, verdict, or outcome.",
    ],
  },
  {
    heading: "9. Limitation of liability",
    body: [
      "To the maximum extent permitted by law, Evalative and its team aren't liable for indirect, incidental, or consequential damages arising from your use of the service, including decisions made based on an evaluation. Our total liability for any claim is limited to the amount you paid us in the twelve months before the claim arose.",
    ],
  },
  {
    heading: "10. Changes to the service or these terms",
    body: [
      "We may update features, plans, or these terms over time. We'll post material changes here with an updated date, and continued use of the service after a change constitutes acceptance of the updated terms.",
    ],
  },
  {
    heading: "11. Governing law",
    body: ["The governing law for these terms will be named here before paid plans open. Until then, nothing in these terms limits rights you have under the laws where you live."],
  },
  {
    heading: "12. Contact",
    body: ["Questions about these terms can be sent to support@evalative.com."],
  },
];

export default function TermsPage() {
  return <LegalDocument title="Terms of Service" updated="December 23, 2026" sections={SECTIONS} />;
}
