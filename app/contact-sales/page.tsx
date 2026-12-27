import type { Metadata } from "next";
import DashboardLink from "../../components/marketing/DashboardLink";
import { dashboardHref } from "../../components/marketing/dashboard/links";
import InquiryPage, { InquiryLines } from "../../components/marketing/inquiry/InquiryPage";
import { PROFESSIONAL_OFFER } from "../../components/marketing/plans/data";

/**
 * app/contact-sales/page.tsx
 *
 * Real Estate Professionals: custom pricing, by inquiry. The first list is what
 * the dashboard does today. The second is what sales has to be asked about, and
 * says so: none of it may move to the first list before it exists.
 */

export const metadata: Metadata = {
  title: "For real estate professionals",
  description: "Evalative for agents, brokers, investors and real estate teams. Compare properties, print reports with your name on them, and ask about custom pricing.",
  alternates: { canonical: "/contact-sales" },
};

const TODAY = [
  "Every analysis in Evalative Max, for one property after another",
  "Up to 12 properties saved on your own device, side by side in one table",
  "Reports with your company, name, contact details and license number",
  "Your own notes and photos in each report, ready to print or save as a PDF",
  "Saved scenarios, to show a client what changes when a number does",
];

const TO_DISCUSS = ["Shared access for your team", "A higher number of properties", "Pricing that fits how many analyses you run"];

export default function ContactSalesPage() {
  return (
    <InquiryPage
      kind="professionals"
      photo="city"
      title="For real estate professionals"
      price={PROFESSIONAL_OFFER.price}
      priceNote={PROFESSIONAL_OFFER.priceNote}
      lede="For agents, brokers, property investors and real estate teams who analyze homes again and again, and show the results to clients."
      formTitle="Contact Sales"
    >
      <InquiryLines title="In the dashboard today" lines={TODAY}>
        <DashboardLink href={dashboardHref("export")} className="text-link">
          See an example report
        </DashboardLink>
      </InquiryLines>
      <InquiryLines title="Let's talk about" lines={TO_DISCUSS} />
      <p className="ask__fine">
        Every result is an estimate from the numbers you enter. It isn&apos;t an appraisal or a broker price opinion. We take no commissions or
        referral fees.
      </p>
    </InquiryPage>
  );
}
