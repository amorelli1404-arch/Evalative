import type { Metadata } from "next";
import HomePageContent from "../components/marketing/HomePageContent";
import { PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_NAME, PLAN_PRICE_USD } from "../lib/plan";
import { SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_STRUCTURED_DESCRIPTION, SITE_TITLE, SITE_URL } from "../lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_SOCIAL_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    url: "/",
  },
};

/** Nothing is sold on the site: the offer names the plan's price and leads to the plan. */
const PLAN_OFFER = {
  "@type": "Offer",
  name: PLAN_NAME,
  description: `${PLAN_LINE}. ${PLAN_CUSTOM_LINE}.`,
  url: `${SITE_URL}/pricing`,
  price: String(PLAN_PRICE_USD),
  priceCurrency: "USD",
  priceSpecification: {
    "@type": "UnitPriceSpecification",
    price: String(PLAN_PRICE_USD),
    priceCurrency: "USD",
    unitText: "month",
    billingDuration: "P1M",
  },
};

// Structured data so search engines can describe the product. A "<" is written as its code, so no text in it can end the script early.
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "All",
  audience: { "@type": "BusinessAudience", audienceType: "Real estate agencies" },
  offers: PLAN_OFFER,
  description: SITE_STRUCTURED_DESCRIPTION,
};

const STRUCTURED_DATA_TEXT = JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c");

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: STRUCTURED_DATA_TEXT }} />
      <HomePageContent />
    </>
  );
}
