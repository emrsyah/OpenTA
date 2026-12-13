import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Installed-app details (Add to Home Screen). Replaces public/favicon/site.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.title,
    short_name: SITE.name,
    description: SITE.description,
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: SITE.iconBackground,
    theme_color: SITE.ground.light,
    icons: [
      {
        src: "/favicon/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/favicon/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/favicon/maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
