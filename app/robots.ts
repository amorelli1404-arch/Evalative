import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/site";

/** /robots.txt: every public page may be read; the signed-in dashboard is left out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/dashboard" },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
