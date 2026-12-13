import type { MetadataRoute } from "next";
import { PUBLIC_SECTIONS, SITE } from "@/lib/site";

/** The public sections of the menu. Personal pages (Koleksi, Akun, chats, projects) stay out. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_SECTIONS.map((s) => ({
    url: `${SITE.url}${s.path === "/" ? "" : s.path}`,
    changeFrequency: s.path === "/integrasi-mcp" ? "monthly" : "weekly",
    priority: s.path === "/" ? 1 : 0.8,
  }));
}
