// Site-wide identity used by page metadata, link previews and structured data.
// NEXT_PUBLIC_SITE_URL overrides the address for previews and local runs.
//
// Wording rule: say what a visitor can do today. No live data source is
// connected, so no "data-driven" claim.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.evalative.com";

export const SITE_NAME = "Evalative";
export const SITE_TITLE = "Evalative | Independent Property Evaluations";
export const SITE_DESCRIPTION =
  "Should you renovate, sell, rent or buy? Evalative gives you a clear answer and shows you the math. Free to try with a sample home or your own numbers. No commissions or referral fees.";
export const SITE_SOCIAL_DESCRIPTION =
  "Should you renovate, sell, rent or buy? Evalative gives you a clear answer and shows you the math. Free to try with a sample home or your own numbers.";
// For JSON-LD and other structured descriptions of the product.
export const SITE_STRUCTURED_DESCRIPTION = SITE_DESCRIPTION;
