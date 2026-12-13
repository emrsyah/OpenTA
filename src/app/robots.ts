import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Public sections are crawlable; APIs, personal pages and dev tools are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/akun", "/koleksi", "/dev/", "/literatur-review/"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
