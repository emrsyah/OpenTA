import {
  BookmarkSimpleIcon,
  CompassIcon,
  FilesIcon,
  GraduationCapIcon,
  HouseIcon,
  type IconComponent,
  PlugsConnectedIcon,
} from "@/components/icons";

export type NavItem = {
  label: string;
  href: string;
  icon: IconComponent;
  /** False until the feature ships: hidden from the sidebar so it never links to a dead page. */
  ready: boolean;
  /** Extra path prefixes that keep this item active (e.g. chat threads under Beranda). */
  match?: (pathname: string) => boolean;
};

const ROOT_SEGMENTS = new Set([
  "jelajah",
  "dosen",
  "koleksi",
  "literatur-review",
  "integrasi-mcp",
  "akun",
  "dev",
]);

/** Information architecture from DESIGN.md. Old routes redirect in next.config.ts. */
export const primaryNav: NavItem[] = [
  {
    label: "Beranda",
    href: "/",
    icon: HouseIcon,
    ready: true,
    // `/` and chat threads (`/[id]`) both belong to Beranda.
    match: (p) => p === "/" || !ROOT_SEGMENTS.has(p.split("/")[1] ?? ""),
  },
  {
    label: "Literatur review",
    href: "/literatur-review",
    icon: FilesIcon,
    ready: true,
  },
  {
    label: "Jelajah katalog",
    href: "/jelajah",
    icon: CompassIcon,
    ready: true,
  },
  {
    label: "Dosen pembimbing",
    href: "/dosen",
    icon: GraduationCapIcon,
    ready: true,
  },
  { label: "Koleksi", href: "/koleksi", icon: BookmarkSimpleIcon, ready: true },
];

export const secondaryNav: NavItem[] = [
  {
    label: "Integrasi MCP",
    href: "/integrasi-mcp",
    icon: PlugsConnectedIcon,
    ready: false,
  },
];

export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.match) return item.match(pathname);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
