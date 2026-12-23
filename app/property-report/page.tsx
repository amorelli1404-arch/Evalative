import type { Metadata } from "next";
import DashboardLink from "../../components/marketing/DashboardLink";
import { dashboardHref } from "../../components/marketing/dashboard/links";
import InquiryPage, { InquiryLines } from "../../components/marketing/inquiry/InquiryPage";
import { REPORT_OFFER } from "../../components/marketing/plans/data";

/**
 * app/property-report/page.tsx
 *
 * The one-time report, by inquiry: there is no checkout on the site, and the
 * page says so. The price comes from lib/offers.ts. What it lists is what the
 * report in the dashboard holds, and the example link opens that very report.
 */

export const metadata: Metadata = {
  title: "One-time property report",
  description: `One property, one clear report, ${REPORT_OFFER.price}. See what it includes and ask for yours. No subscription.`,
  alternates: { canonical: "/property-report" },
};

const INCLUDED = [
  "One property, worked out from your own numbers",
  "The choices that fit your decision, compared in dollars: buy or rent, sell or rent out, renovate or sell as is, refinance or not",
  "Every assumption, and the math line by line",
  "A PDF to keep, print or share",
];

const NOT_INCLUDED = ["An appraisal, or financial, legal or tax advice", "A visit to the home", "A subscription. You pay for one report, once"];

export default function PropertyReportPage() {
  return (
    <InquiryPage
      kind="report"
      photo="farmhouse"
      title="One home. One clear report."
      price={REPORT_OFFER.price}
      priceNote={REPORT_OFFER.priceNote}
      lede="For homeowners with one decision to make and no need for a monthly plan."
      formTitle="Ask for your report"
    >
      <InquiryLines title="What's included" lines={INCLUDED}>
        <DashboardLink href={dashboardHref("export")} className="text-link">
          See an example report for our sample home
        </DashboardLink>
      </InquiryLines>
      <InquiryLines title="What it isn't" lines={NOT_INCLUDED} />
      <p className="ask__fine">
        You can&apos;t pay for a report on this site, and asking for one costs nothing. We&apos;ll reply by email and agree on everything before you
        pay.
      </p>
    </InquiryPage>
  );
}
