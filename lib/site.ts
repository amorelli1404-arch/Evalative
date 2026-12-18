// Site-wide identity used by page metadata, link previews and structured data.
// NEXT_PUBLIC_SITE_URL overrides the address for previews and local runs.
//
// Wording rule: the product is a working prototype on sample data, so no
// "data-driven" claim (no live data source is connected yet).
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.evalative.com";

export const SITE_NAME = "Evalative";
export const SITE_TITLE = "Evalative | Independent Property Evaluations";
export const SITE_DESCRIPTION =
  "Independent, formula-built verdicts on renovating, selling, renting or buying a home. Working prototype on sample data. No commissions or referral fees.";
export const SITE_SOCIAL_DESCRIPTION =
  "Independent, formula-built verdicts on renovating, selling, renting or buying a home. Working prototype on sample data.";
// For JSON-LD and other structured descriptions of the product.
export const SITE_STRUCTURED_DESCRIPTION = SITE_DESCRIPTION;
