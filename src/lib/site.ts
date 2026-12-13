/**
 * What OpenTA says about itself to browsers, search engines and link previews.
 * Read by the root layout, manifest, robots, sitemap and the share image.
 */
export const SITE = {
  name: "OpenTA",
  url: (process.env.NEXT_PUBLIC_APP_URL || "https://openta.vercel.app").replace(
    /\/$/,
    "",
  ),
  /** Under 160 characters: search results cut longer text. */
  description:
    "Tanya katalog TA alumni Telkom University dan dapatkan jawaban bersitasi, literatur review, dosen pembimbing yang cocok, dan celah riset.",
  tagline: "Cari referensi TA Telkom University",
  /** The home page and link-preview title. */
  title: "OpenTA: cari referensi TA Telkom University",
  /** The app's grounds (globals.css --ota-ground), for the browser chrome. */
  ground: { light: "#f4f4f5", dark: "#09090b" },
  /** The owl logo's own background, for installed-app splash screens. */
  iconBackground: "#1a1d16",
} as const;

/** Public sections, in menu order (src/lib/nav.ts), for the sitemap. */
export const PUBLIC_SECTIONS = [
  { path: "/", title: "Beranda" },
  { path: "/literatur-review", title: "Literatur review" },
  { path: "/jelajah", title: "Jelajah katalog" },
  { path: "/dosen", title: "Dosen pembimbing" },
  { path: "/integrasi-mcp", title: "Integrasi MCP" },
] as const;
