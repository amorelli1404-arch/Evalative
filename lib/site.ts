import type { Metadata } from "next";

// Site-wide identity used by page metadata, link previews and structured data.
// NEXT_PUBLIC_SITE_URL overrides the address for previews and local runs.
//
// Wording rule: speak to real estate agents and brokers, and say only what the
// dashboard does today. Results are comparative market analyses or estimates,
// never appraisals.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.evalative.com";

export const SITE_NAME = "Evalative";
export const SITE_TITLE = "Evalative | Advanced Real Estate Software for Agencies";
export const SITE_DESCRIPTION =
  "Advanced real estate software, made only for agencies. Evalative turns comparable sales into a value range, three list prices and a listing presentation your client can follow. $499 a month per agency, up to 10 agents, and custom pricing for bigger agencies.";
export const SITE_SOCIAL_DESCRIPTION =
  "Advanced real estate software, made only for agencies: price a listing with proof, present it to the client and keep every lead, client and listing in one place.";
// For JSON-LD and other structured descriptions of the product.
export const SITE_STRUCTURED_DESCRIPTION = SITE_DESCRIPTION;

/** The picture shown when a page is shared. It is served by app/opengraph-image.tsx. */
export const LINK_PREVIEW = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Evalative, in large navy letters in the morning sky over Los Angeles. Advanced real estate software for agencies.",
  type: "image/jpeg",
} as const;

/** A public page's title and description, for search results and for the preview when the page is shared. */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // A page with its own openGraph gets nothing from the layout's, so the picture is named again.
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: path, siteName: SITE_NAME, type: "website", images: [LINK_PREVIEW] },
  };
}
