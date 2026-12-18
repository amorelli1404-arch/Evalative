import type { Metadata } from "next";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../../components/marketing/tokens";
import { Eyebrow, SectionTitle } from "../../components/marketing/ui";

/**
 * app/terms/page.tsx
 *
 * Terms of Service. Payments are not live, so billing, cancellation and
 * refund terms are not stated yet: they will be published here before
 * anyone is charged. Refinance is planned, not a working scenario.
 */

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Evalative, a working prototype that runs on sample data.",
  alternates: { canonical: "/terms" },
};

interface Section {
  heading: string;
  body: string[];
}

const SECTIONS: Section[] = [
  {
    heading: "1. Acceptance of terms",
    body: [
      "By creating an account or using Evalative, you agree to these Terms of Service. If you don't agree, please don't use the service.",
    ],
  },
  {
    heading: "2. What Evalative is, and isn't",
    body: [
      "Evalative provides automated, formula-built property evaluations covering renovation, sell-vs-rent and rent-vs-buy scenarios (refinance is planned). It is not an appraisal performed by a licensed appraiser and does not comply with USPAP. It is not personalized financial, investment, tax, or legal advice, and Evalative is not a registered investment advisor, licensed appraiser, real estate broker or lender.",
      "Evalative is a working prototype. All figures today are sample data on a fixed sample home, not estimates for your property. Once live data is connected, figures will be modeled estimates that may differ from actual market value or actual outcomes. Always confirm significant decisions with a licensed real estate professional, appraiser, lender, or financial advisor before acting.",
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
      "The Free tier needs no credit card. During the prototype, evaluations use sample data. We may adjust the scope of the Free tier going forward, and we'll post changes here.",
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
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="w-full" style={{ backgroundColor: C.white }}>
        <div className="w-full" style={{ backgroundColor: C.ivory }}>
          <div className="mx-auto w-full max-w-[760px] px-5 py-16 sm:px-8 md:py-20">
            <Eyebrow>Legal</Eyebrow>
            <SectionTitle as="h1" className="mt-5">
              Terms of Service
            </SectionTitle>
            <p className="mt-4" style={{ fontFamily: F.mono, fontSize: "13px", color: C.inkMuted }}>
              Last updated: December 18, 2026
            </p>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-10 px-5 py-14 sm:px-8 md:py-20">
          {SECTIONS.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-3" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, lineHeight: 1.25, color: C.ink }}>
                {section.heading}
              </h2>
              <div className="flex max-w-[68ch] flex-col gap-3">
                {section.body.map((para, i) => (
                  <p key={i} style={{ fontFamily: F.sans, fontSize: "16px", lineHeight: 1.7, color: C.inkMuted }}>
                    {para}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
