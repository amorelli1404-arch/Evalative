import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/site";

/** The public pages worth finding in a search. Add a new public page here. */
const PUBLIC_PATHS = [
  "/",
  "/pricing",
  "/about",
  "/faq",
  "/flight",
  "/demo-dashboard-pro",
  "/demo-dashboard-max",
  "/property-report",
  "/contact-sales",
  "/privacy",
  "/terms",
] as const;

/** /sitemap.xml */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
