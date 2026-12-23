import LegalDocument, { type LegalSection } from "../../components/marketing/page/LegalDocument";

/**
 * app/privacy/page.tsx
 *
 * Privacy Policy. Payments, refreshes and the decision journal are not
 * live, so everything about them is written as future ("once paid plans
 * open", "when refreshes launch"). The data-sources paragraph was already
 * future tense and is kept as is. Page metadata lives in ./layout.tsx.
 */

const SECTIONS: LegalSection[] = [
  {
    heading: "Overview",
    body: [
      "Evalative (\"we\", \"us\") provides automated property evaluations. It is a working prototype: today every figure is sample data on a fixed sample home. This policy explains what information we collect when you use our site and service, how we use it, and the choices you have. It applies to evalative.com and the app itself.",
    ],
  },
  {
    heading: "Information we collect",
    body: [
      "Account information: your email address and the sign-in details handled by our sign-in provider. Once paid plans open, billing details will be handled by a payment processor, and we won't store full card numbers ourselves.",
      "Property information you submit: details you enter about a property, such as an address or condition survey answers, where a feature asks for them.",
      "Technical data: our hosting provider handles your IP address and browser details to deliver the site. We don't track which pages you view or which features you use.",
    ],
  },
  {
    heading: "How we use your information",
    body: [
      "To generate your property evaluations. When refreshes and the decision journal launch, also to refresh your evaluations and keep your journal.",
      "To answer support requests and, once paid plans open, to run your subscription, including billing and renewals.",
      "To send you service updates. Any marketing email would be opt-in, with an unsubscribe link in every message.",
    ],
  },
  {
    heading: "How Evalative makes money",
    body: [
      "Evalative plans to earn money from subscriptions once paid plans open. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
    ],
  },
  {
    heading: "Data sources & third parties",
    body: [
      "Evaluations are planned to use public US datasets (such as FRED, Zillow Research, the Redfin Data Center, BLS and the U.S. Census Bureau) and a geocoding service that places your address on a map. We also use standard infrastructure providers for hosting and sign-in, and will use a payment processor once paid plans open. These providers process data on our behalf under their own security and confidentiality obligations, and none of them receive your information for their own marketing use.",
      "The 3D drone tours load their scenes and viewer from outside hosts (Amazon CloudFront for SuperSplat, jsDelivr, and Google for fonts and a detection model), which see your IP address when you open a tour. The sample dashboards load a photo from Unsplash and map tiles from OpenStreetMap, which see your IP address when you open those views.",
    ],
  },
  {
    heading: "Data retention",
    body: [
      "We retain your account and evaluation history for as long as your account is active. If you delete your account, we remove your personal information and submitted property data within a reasonable period, except, once paid plans open, limited billing records we're required to keep for legal or tax purposes.",
    ],
  },
  {
    heading: "Your rights & choices",
    body: [
      "You can access, correct, or delete your account information at any time from your account settings, or by contacting us. Depending on where you live, you may have additional rights over your personal data under applicable privacy law. Reach out and we'll help.",
    ],
  },
  {
    heading: "EU/UK/EEA users: GDPR rights",
    body: [
      "If you're in the EU, UK, or EEA, you have the right to access, rectify, erase, or restrict our processing of your personal data, to object to processing, and to receive your data in a portable format. Where we rely on your consent (for example, marketing email), you can withdraw it at any time without affecting processing done before the withdrawal.",
      "Our legal basis for processing is: performance of our contract with you (generating evaluations and, once paid plans open, running your subscription), our legitimate interest in operating and improving the product, and your consent where noted above (marketing email).",
      "If you believe we haven't handled your data properly, you have the right to lodge a complaint with your local data protection authority.",
      "Where your data is transferred outside the EU/UK/EEA (for example, to infrastructure providers, or to a payment processor once paid plans open), we rely on appropriate safeguards such as Standard Contractual Clauses.",
    ],
  },
  {
    heading: "Cookies & analytics",
    body: [
      "We use essential cookies to keep you logged in. What you enter in a dashboard (homes, names, figures, income, contact details, notes and photos) is saved in your own browser, not on our servers. Anyone who uses the same browser can see it, and it stays until you remove it or clear this site's data, even if you delete your account. We don't run analytics or a newsletter today, and we don't use third-party ad-tracking cookies. If we add analytics, we'll update this policy first.",
    ],
  },
  {
    heading: "Security",
    body: [
      "Connections to Evalative are encrypted with HTTPS, and we follow standard practices to protect stored data. No system is perfectly secure, but we treat your property and account data as sensitive by default.",
    ],
  },
  {
    heading: "Children's privacy",
    body: ["Evalative is not directed to children under 16, and we don't knowingly collect information from them."],
  },
  {
    heading: "Changes to this policy",
    body: ["If we make material changes to this policy, we'll post the update here and adjust the date above."],
  },
  {
    heading: "Contact us",
    body: ["Questions about this policy or your data can be sent to privacy@evalative.com."],
  },
];

export default function PrivacyPage() {
  return <LegalDocument title="Privacy Policy" updated="December 22, 2026" sections={SECTIONS} />;
}
