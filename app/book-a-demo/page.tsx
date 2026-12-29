import type { Metadata } from "next";
import DashboardLink from "../../components/marketing/DashboardLink";
import InquiryPage, { InquiryLines } from "../../components/marketing/inquiry/InquiryPage";
import { BOOK_DEMO, PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_MAX_AGENTS, PLAN_PERIOD, PLAN_PRICE, SEE_SAMPLE } from "../../lib/plan";
import { pageMetadata } from "../../lib/site";

/**
 * app/book-a-demo/page.tsx
 *
 * The site's main button leads here: a form, and beside it what the demo
 * shows. Only what the dashboard does today. The words have to be true both
 * with a form service and without one (lib/inquiry.ts).
 */

export const metadata: Metadata = pageMetadata({
  title: BOOK_DEMO.label,
  description: `See how your agency can price a listing and present it to your client. Tell us about your agency and we reply by email. ${PLAN_LINE}. ${PLAN_CUSTOM_LINE}.`,
  path: BOOK_DEMO.href,
});

const THE_DEMO_SHOWS = [
  "How to price a listing, from the sales behind it to three list prices",
  "The listing presentation your client gets, with your agency's name and logo",
  "One pipeline of clients and listings that all your agents share",
  "What is due today, and what you could act on next",
];

export default function BookADemoPage() {
  return (
    <InquiryPage
      photo="city"
      title={BOOK_DEMO.label}
      price={PLAN_PRICE}
      priceNote={`${PLAN_PERIOD}, up to ${PLAN_MAX_AGENTS} agents. ${PLAN_CUSTOM_LINE}.`}
      lede="See how Evalative helps you win a listing with a price you can defend. Tell us about your agency, and we reply by email."
      formTitle="About your agency"
    >
      <InquiryLines title="What the demo shows" lines={THE_DEMO_SHOWS}>
        <DashboardLink href={SEE_SAMPLE.href} className="text-link">
          {SEE_SAMPLE.label}
        </DashboardLink>
      </InquiryLines>
      <p className="ask__fine">
        You can&apos;t pay on this site, and asking for a demo costs nothing. A valuation in Evalative is a comparative market analysis that you prepare. It
        isn&apos;t an appraisal.
      </p>
    </InquiryPage>
  );
}
